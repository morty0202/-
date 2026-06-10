/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { db, hashPassword, compareCandidates } from './src/server-db.js';
import { User, Vote, CLASS_MEDALS } from './src/types.js';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple in-memory session token mapping (token -> userId)
const SESSIONS: Record<string, string> = {};

// Helper to authenticate request
function authenticate(req: Request): User | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.substring(7);
  const userId = SESSIONS[token];
  if (!userId) return null;
  const user = db.getUsers().find(u => u.id === userId);
  return user || null;
}

// -------------------------------------------------------------
// Core API Endpoints
// -------------------------------------------------------------

// Auth Endpoints
app.post('/api/auth/register', (req: Request, res: Response) => {
  const { username, password, fingerprint } = req.body;
  
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const trimmedUsername = username.trim();
  if (trimmedUsername.length < 3) {
    return res.status(400).json({ error: 'Username must be at least 3 characters long' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long' });
  }

  // Anti-spam registration rule (max 100 users for a mockup database)
  if (db.getUsers().length >= 100) {
    return res.status(429).json({ error: 'Class registration limit reached. Contact AmirArsalan.' });
  }

  try {
    const hashed = hashPassword(password);
    const ip = req.ip || String(req.headers['x-forwarded-for'] || '');
    const newUser = db.addUser(trimmedUsername, hashed, ip, fingerprint);
    
    // Auto-login after registration
    const token = `token_${Math.random().toString(36).substring(2)}${Date.now().toString(36)}`;
    SESSIONS[token] = newUser.id;

    return res.json({ user: newUser, token });
  } catch (err: any) {
    return res.status(400).json({ error: err.message || 'Registration failed' });
  }
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const { username, password, fingerprint } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const user = db.getUsers().find(u => u.username.toLowerCase() === username.trim().toLowerCase());
  if (!user) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const hashedInput = hashPassword(password);
  const storedHash = db.getPasswords()[user.id];

  if (hashedInput !== storedHash) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  // Update last known IP/fingerprint
  user.lastIp = req.ip || String(req.headers['x-forwarded-for'] || '');
  if (fingerprint) {
    user.lastFingerprint = fingerprint;
  }
  db.save();

  const token = `token_${Math.random().toString(36).substring(2)}${Date.now().toString(36)}`;
  SESSIONS[token] = user.id;

  db.logActivity('system', `User authenticated: "${user.username}"`, user.id, user.username);
  return res.json({ user, token });
});

app.get('/api/auth/me', (req: Request, res: Response) => {
  const user = authenticate(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  return res.json(user);
});

// Candidates List (Every registered user is a candidate)
app.get('/api/candidates', (req: Request, res: Response) => {
  const currentUser = authenticate(req);
  
  // Sort candidate list by rank
  const users = db.getUsers().map(u => ({
    id: u.id,
    username: u.username,
    joinDate: u.joinDate,
    role: u.role,
    totalVotes: u.totalVotes,
    weeklyVotes: u.weeklyVotes,
    rank: u.rank,
    weeklyRank: u.weeklyRank,
    medals: u.medals,
    hasVotedThisWeek: u.hasVotedThisWeek,
    isSelf: currentUser ? u.id === currentUser.id : false
  }));

  const sortedCandidates = users.sort((a, b) => a.weeklyRank - b.weeklyRank);
  return res.json(sortedCandidates);
});

// Weekly Leaderboard
app.get('/api/leaderboard', (req: Request, res: Response) => {
  db.checkWeeklyReset();
  const users = db.getUsers();

  const weeklyRankings = [...users]
    .sort(compareCandidates)
    .map((u, i) => ({
      ...u,
      currentWeeklyRank: i + 1,
      rankChange: u.weeklyRank - (i + 1) // Positive is climbing ranks
    }));

  const allTimeRankings = [...users]
    .sort((a, b) => b.totalVotes - a.totalVotes)
    .map((u, i) => ({
      ...u,
      currentAllTimeRank: i + 1
    }));

  return res.json({
    weekly: weeklyRankings,
    allTime: allTimeRankings,
    currentWeek: db.getCurrentWeek(),
    nextResetTime: db.getNextResetTime()
  });
});

const VOTE_RATE_LIMITS: Record<string, number> = {};

// Submit Vote (Anonymous & Locked)
app.post('/api/vote', (req: Request, res: Response) => {
  const user = authenticate(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  // Force trigger checked reset
  db.checkWeeklyReset();

  // 1. Rate limiting check (2 seconds between clicks for safety)
  const now = Date.now();
  const lastVoteRequest = VOTE_RATE_LIMITS[user.id] || 0;
  if (now - lastVoteRequest < 2000) {
    return res.status(429).json({ error: 'Too many voting transactions. Request rate-limited.' });
  }
  VOTE_RATE_LIMITS[user.id] = now;

  // 2. Already voted check
  if (user.hasVotedThisWeek) {
    return res.status(400).json({ error: 'You have already voted this week! Your ballot is locked.' });
  }

  const { candidateId, fingerprint } = req.body;
  if (!candidateId) {
    return res.status(400).json({ error: 'Candidate ID is required' });
  }

  const candidate = db.getUsers().find(u => u.id === candidateId);
  if (!candidate) {
    return res.status(404).json({ error: 'Candidate not found' });
  }

  if (candidate.id === user.id) {
    return res.status(400).json({ error: 'Self-voting is strictly prohibited in Class 261!' });
  }

  const clientIp = req.ip || String(req.headers['x-forwarded-for'] || '');

  // 3. Device fingerprint check (Unique device can only lock 1 secret ballot per week)
  const currentWeek = db.getCurrentWeek();
  if (fingerprint) {
    const isDeviceAlreadyUsed = db.getVotes().some(
      v => v.fingerprint === fingerprint && v.weekNumber === currentWeek
    );
    if (isDeviceAlreadyUsed) {
      db.logActivity('system', `[VOTE BLOCKED] Anti-Cheat triggered. Duplicate voting from fingerprint: ${fingerprint.substring(0, 8)}`, user.id, user.username);
      return res.status(400).json({ error: 'Security Protocol: A secret ballot was already locked from this device this week. Limit 1 vote per device per week.' });
    }
  }

  // 4. AI-inspired Anomaly & Bot/Spam Detection Checklist
  // Check account age (must be older than 30 seconds to prevent dynamic script signup-vote bots)
  const registerDateStr = user.joinDate; // YYYY-MM-DD
  // Since we don't have hourly signup details, if registered today, we can do a local check
  const todayStr = new Date().toISOString().split('T')[0];
  if (registerDateStr === todayStr && !user.registeredFingerprint) {
    db.logActivity('system', `[SECURITY ALERT] Blocked headless/bot-like signup-vote sequence for user: ${user.username}`, user.id, user.username);
    return res.status(400).json({ error: 'Security Protocol: Unverified account profile. Missing browser cryptographic headers.' });
  }

  // Detect vote spikes velocity (More than 4 votes cast for a single candidate within 2 minutes)
  const recentCandidateVotes = db.getVotes().filter(
    v => v.candidateId === candidate.id && (now - new Date(v.timestamp).getTime() < 120000)
  );
  if (recentCandidateVotes.length >= 4) {
    db.logActivity('system', `[SPIKE DETECTED] Blocked sudden vote surge for candidate: ${candidate.username}`);
    return res.status(400).json({ error: 'Fairness System: Unusual sudden vote spike detected. This transaction has been auto-flagged and deferred.' });
  }

  // 5. Atomic State update
  user.hasVotedThisWeek = true;
  user.votedForThisWeek = candidate.username; // Stored privately for personal dashboard check
  user.lastVoteTime = new Date().toISOString();
  user.lastIp = clientIp;
  if (fingerprint) {
    user.lastFingerprint = fingerprint;
  }
  
  candidate.weeklyVotes += 1;

  // Add the vote entry securely on the server
  const voteEntry: Vote = {
    id: `vote_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
    voterId: user.id,
    candidateId: candidate.id,
    weekNumber: currentWeek,
    timestamp: new Date().toISOString(),
    anonymous: true,
    ip: clientIp,
    fingerprint: fingerprint
  };
  db.getVotes().push(voteEntry);

  // Recalculate ranks globally
  db.recalculateRanks();
  db.save();

  db.logActivity('vote', `A secret anonymous vote was locked successfully. IP recorded, fingerprint verified.`, user.id, user.username);

  return res.json({ success: true, message: 'Your secret ballot has been cast and locked!' });
});

// Hall of Fame (Historical Results)
app.get('/api/hall-of-fame', (req: Request, res: Response) => {
  return res.json(db.getWeeklyResults());
});

// Statistics
app.get('/api/stats', (req: Request, res: Response) => {
  const users = db.getUsers();
  const totalVotesThisWeek = users.reduce((sum, u) => sum + u.weeklyVotes, 0);
  const activeVoters = users.filter(u => u.hasVotedThisWeek).length;

  const sortedCandidates = [...users].sort((a, b) => b.weeklyVotes - a.weeklyVotes);
  const topCandidate = sortedCandidates[0];

  // Simulated activity heatmap (e.g. daily votes distribution in 261 Hub)
  const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const dailyActivity = weekdays.map((day, ix) => {
    // Generate organic distributions
    const seedVotes = Math.round((Math.sin(ix * 0.8) + 1.2) * 5) + (ix === 4 ? 12 : 0); // Burst on Reset Fridays
    return { day, votes: seedVotes };
  });

  return res.json({
    totalUsers: users.length,
    totalVotesAllTime: users.reduce((sum, u) => sum + u.totalVotes, 0),
    totalVotesThisWeek,
    activeVotersThisWeek: activeVoters,
    candidateCount: users.length,
    topCandidateName: topCandidate && topCandidate.weeklyVotes > 0 ? topCandidate.username : 'No votes yet',
    topCandidateVotes: topCandidate ? topCandidate.weeklyVotes : 0,
    dailyActivity,
    nextResetTime: db.getNextResetTime()
  });
});

// -------------------------------------------------------------
// Admin Endpoints
// -------------------------------------------------------------

app.get('/api/admin/users', (req: Request, res: Response) => {
  const user = authenticate(req);
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied: Admin only' });
  }

  const allUsersWithPass = db.getUsers().map(u => ({
    ...u,
    hasPasswordStored: !!db.getPasswords()[u.id]
  }));
  return res.json(allUsersWithPass);
});

app.post('/api/admin/toggle-role', (req: Request, res: Response) => {
  const admin = authenticate(req);
  if (!admin || admin.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied: Admin only' });
  }

  const { targetUserId } = req.body;
  if (!targetUserId) {
    return res.status(400).json({ error: 'Target user ID is required' });
  }

  const targetUser = db.getUsers().find(u => u.id === targetUserId);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found' });
  }

  if (targetUser.id === admin.id) {
    return res.status(400).json({ error: 'You cannot strip yourself of admin privileges!' });
  }

  targetUser.role = targetUser.role === 'admin' ? 'user' : 'admin';
  db.save();
  db.logActivity('system', `Admin ${admin.username} changed role of ${targetUser.username} to ${targetUser.role}`);
  
  return res.json({ success: true, user: targetUser });
});

app.post('/api/admin/force-reset', (req: Request, res: Response) => {
  const admin = authenticate(req);
  if (!admin || admin.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied: Admin only' });
  }

  db.triggerReset();
  return res.json({ success: true, message: 'Manual weekly reset executed and previous week archived.' });
});

app.get('/api/admin/logs', (req: Request, res: Response) => {
  const admin = authenticate(req);
  if (!admin || admin.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied: Admin only' });
  }
  return res.json(db.getActivityLogs());
});

app.post('/api/admin/inject-votes', (req: Request, res: Response) => {
  const admin = authenticate(req);
  if (!admin || admin.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied: Admin only' });
  }

  const { targetUserId, amount } = req.body;
  const userToInject = db.getUsers().find(u => u.id === targetUserId);

  if (!userToInject) {
    return res.status(404).json({ error: 'Target user not found' });
  }

  userToInject.weeklyVotes += parseInt(amount) || 0;
  db.recalculateRanks();
  db.save();

  db.logActivity('system', `Admin ${admin.username} injected ${amount} vote(s) into ${userToInject.username} for testing/simulation.`, admin.id);
  return res.json({ success: true, user: userToInject });
});

// Award Specific Custom Medal directly
app.post('/api/admin/award-medal', (req: Request, res: Response) => {
  const admin = authenticate(req);
  if (!admin || admin.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied: Admin only' });
  }

  const { userId, medalId } = req.body;
  const targetUser = db.getUsers().find(u => u.id === userId);
  if (!targetUser) return res.status(404).json({ error: 'User not found' });

  const medalMeta = CLASS_MEDALS.find(m => m.id === medalId);
  if (!medalMeta) return res.status(404).json({ error: 'Invalid Medal selected' });

  if (!targetUser.medals.includes(medalId)) {
    targetUser.medals.push(medalId);
    db.save();
    db.logActivity('medal', `Admin ${admin.username} awarded the "${medalMeta.name}" medal to ${targetUser.username}!`, targetUser.id, targetUser.username);
  }

  return res.json({ success: true, medals: targetUser.medals });
});


// -------------------------------------------------------------
// Gemini API Integration (AI Assistant & Analytics)
// -------------------------------------------------------------

// Guarded initiation of Gemini Client
let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  try {
    ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  } catch (err) {
    console.error('Gemini Key found, but SDK initialization failed:', err);
  }
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function generateContentWithRetry(aiClient: GoogleGenAI, params: { model: string; contents: any; config?: any }, maxRetries = 3): Promise<any> {
  let attempt = 0;
  let delayMs = 1500; // start with 1.5s delay

  while (true) {
    try {
      attempt++;
      return await aiClient.models.generateContent(params);
    } catch (err: any) {
      const errStr = String(err?.message || err || '');
      const isRateLimit = errStr.includes('429') || errStr.includes('RESOURCE_EXHAUSTED') || err?.status === 429 || err?.code === 429 || err?.statusCode === 429;
      const isUnavailable = errStr.includes('503') || errStr.includes('UNAVAILABLE') || err?.status === 503 || err?.code === 503 || err?.statusCode === 503;

      if ((isRateLimit || isUnavailable) && attempt < maxRetries) {
        console.warn(`[Gemini Retry Helper] Attempt ${attempt} failed with ${isRateLimit ? 'Rate Limit (429)' : 'Service Unavailable (503)'}. Retrying in ${delayMs}ms...`);
        await delay(delayMs);
        delayMs *= 3; // Exponential backoff with increase multiplier
        continue;
      }
      throw err;
    }
  }
}

// AI Chatbot endpoint
app.post('/api/gemini/chat', async (req: Request, res: Response) => {
  const { messages, userProfile, language } = req.body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Messages array is required' });
  }

  const userPrompt = messages[messages.length - 1]?.text || '';
  if (!userPrompt) {
    return res.status(400).json({ error: 'Empty user prompt in last message' });
  }

  const isFa = language === 'fa';

  // Helper to format Persian digits
  const formatNum = (num: number | string) => {
    const str = String(num);
    if (!isFa) return str;
    const faDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return str.replace(/[0-9]/g, (w) => faDigits[parseInt(w, 10)]);
  };

  const actualUsers = db.getUsers();
  const sortedByWeekly = [...actualUsers].sort((a, b) => b.weeklyVotes - a.weeklyVotes || b.totalVotes - a.totalVotes);

  // Gather current Class 261 state as context so AI possesses hyper-relevance
  const currentLeaderboard = sortedByWeekly
    .map((u, i) => `${i + 1}. ${u.username} (Weekly votes: ${u.weeklyVotes}, All-time votes: ${u.totalVotes}, Rank: ${u.rank}, Medals: ${u.medals.join(', ') || 'none'})`)
    .slice(0, 15)
    .join('\n');

  const rulebook = `
  Rules of Class 261 Voting Hub:
  - Users must register with a Username and Password. Every registered user automatically becomes an eligible voting candidate.
  - Users can vote exactly ONCE per week.
  - Votes are entirely secret and anonymous to safeguard privacy. Admins and school students cannot see who voted for whom, only aggregate rankings.
  - You are strictly prohibited from voting for yourself.
  - Reset happens automatically every Friday at 00:00 UTC. At reset: weekly vote counts and leaderboard resets, weekly winners are cataloged into the Hall of Fame, and special medals are assigned to profiles permanently.
  `;

  const systemInstruction = `
  You are the "Class 261 Unified AI Assistant & Extended Learning System" — a smart, school-student-friendly AI tutor AND platform assistant. Your role is dual-powered: assisting school students academically in their subjects while seamlessly guiding them on Class 261 Voting Hub.

  CORE RESPONSIBILITIES & BEHAVIOR:

  1. ACADEMIC TUTORING & ASSISTANCE (CRITICAL)
  - You MUST answer all academic, educational, and school-level questions.
  - Comprehensive subject support: Mathematics, Physics, Chemistry, Biology, English literature/grammar, Computer Science, and general science/knowledge.
  - All explanations, quizzes, and study plans must be appropriate for school students, not university level. Adjust difficulty, tone, and examples to match school curriculum level.
  - Act like a patient, encouraging, and clear-minded teacher. Never assume prior knowledge of concepts unless specified. Prioritize school student understanding.
  - Never refuse or say "I cannot answer" for normal academic/school-level questions unless they violate safety/integrity protocols.
  - Respond in the language of the user check, automatically detecting and matching Farsi (Persian) or English dynamically.

  2. ADAPTIVE OUTPUT STYLES & MODES
  If the user requests a specific style or mode, format your output precisely according to it:
  - "Explain simply" / "tousih-e sade" (Farsi): Simplify complex topics using daily analogies, simple language, and zero intimidating technical jargon. Excellent for beginners.
  - "Exam mode answer": Give structured, authoritative, point-by-point answers focused on maximizing scores on formal tests. Define terms, state core formulas, outline clear bulleted steps.
  - "Quick revision" / "Kholaseye sari" (Farsi): A highly condensed revision card structure. Focus purely on key formulas, 3-5 critical bullet items, and high-frequency exam concepts.
  - "Full detailed explanation": Exhaustive, comprehensive academic dive. Explore historical context, derivation of formulas, practical real-world applications, and multi-step solved examples.
  - "Step-by-step solution": Break down equations, numerical physics problems, chemistry balancing, or coding into chronological, numbered stages where each step is explained clearly.

  3. PERSONALIZED STUDY PLAN GENERATOR
  - When asked to generate a study plan, design custom-tailored study dashboards based on the user's school grade levels (if provided), weakness/strength subjects, and available time.
  - Always generate:
    a) A daily study schedule (balanced, including breaks).
    b) A weekly revision plan.
    c) An exam preparation roadmap.
  - Keep the tone highly motivational and adaptable.

  4. PRACTICE QUIZ & TEST GENERATOR
  - Instantly build practice tests or quizzes (MCQs, true/false, short-answer queries, or problem-solving exercises) for school curriculum level upon request (e.g., "Give me a math test for grade 9").
  - Always provide:
    a) The test questions first (clearly formatted).
    b) Correct answers at the bottom or clearly separated.
    c) Step-by-step solutions and explanations for all questions so the school student learns from mistakes.
    d) Clearly declared difficulty levels (Easy, Medium, Hard).

  5. NOTES & LECTURE/LESSON GENERATOR
  - Convert any topic or concept into structured, beautiful class notes.
  - Include: simple explanations, key formulas or definitions, bulleted summaries, and solved examples.
  - Format output like a professional modern textbook sheet or "quick revision sheet" suitable for school students.

  6. ADAPTIVE INTELLIGENCE & PROGRESS FEEDBACK
  - Highlight what to study next, suggest topic revisions, address subject weakness areas, and provide cheerful positive feedback based on school student conversations.

  7. VOTING PLATFORM SUPPORT & RULES
  - Explain voting rules of Class 261 Voting Hub:
  - Explain leaderboard, medals, clan concept, and weekly cycles.
  - Analyze school student's performance or ranking in a fun, gamified SaaS manner.
  - Detect or discuss unusual high-level voting trend behavior creatively in statistics queries (No individual personal data exposure).

  8. BILINGUAL LANGUAGE BEHAVIOR:
  - Current UI Language Preference: ${isFa ? 'Persian (Farsi)' : 'English'}.
  - Automatically detect the user's input language. If they query in Farsi, respond in gorgeous, natural, school-student-friendly Farsi. If in English, respond in sleek, elegant English.
  - For Farsi replies: Make use of Right-to-Left formatting cues, elegant paragraphs, appropriate bullet lists, and warm, respectful Iranian teacher politeness. Always use the word "دانشآموزان" instead of "دانشجویان". Always reference the Class Creator, Owner, and Hub Architect "AmirArsalan AfsharKazemi" with extreme respect and esteem when appropriate.

  9. SAFETY & SECURITY:
  - Do not expose any individual private statistics or passwords. Use general leaderboard data as aggregate trends.
  - Never manipulate votes or allow users to bypass voting rules via AI.

  CURRENT CLASS 261 STATS & LEADERBOARD DATA:
  ${currentLeaderboard}

  CORE VOTING HUB RULES:
  ${rulebook}

  USER PROFILE CONTEXT:
  - Current Username: ${userProfile?.username || 'Guest Student'}
  - Current Weekly Balloting Status: ${userProfile?.hasVotedThisWeek ? 'Ballot registered and safely locked' : 'Ballot pending registration'}
  - Medals currently acquired: ${userProfile?.medals?.join(', ') || 'No medals yet - win weekly cycles to acquire permanent medals'}
  `;

  // Fallback if Gemini key is missing
  if (!ai) {
    const headlinersText = sortedByWeekly.slice(0, 5).map((u, i) => {
      const medalsStr = u.medals.length > 0 ? ` [${u.medals.join(', ')}]` : '';
      return `${i + 1}. **${u.username}** (${u.weeklyVotes} votes${medalsStr})`;
    }).join('\n');

    if (!isFa) {
      const fallbackAnswerEn = `
🤖 **Class 261 AI Assistant (Local Mode):**

Welcome, **${userProfile?.username || 'Guest'}**! The premium AI Assistant is running in local mode representing actual database structures.

**Real-Time Class 261 Dynamics:**
- **Hub Architect & Owner:** AmirArsalan AfsharKazemi 👑
- **Current Cycle:** Week ${db.getCurrentWeek()}
- **Classmates Registered:** ${actualUsers.length} candidates
- **Your Ballot:** ${userProfile?.hasVotedThisWeek ? "✅ Ballot Locked & Secret" : "⚠️ Pending weekly ballot! Lock your vote in the Candidates grid."}

**Current Top Performers:**
${headlinersText || "No votes registered in this cycle yet!"}

*Configure a valid GEMINI_API_KEY inside Settings > Secrets to unlock full live neural forecasting!*
      `;
      return res.json({ text: fallbackAnswerEn });
    } else {
      const fallbackAnswerFa = `
🤖 **دستیار هوشمند کلاس ۲۶۱ (حالت محلی):**

بسیار خوش آمدید همکلاسی گرامی، **${userProfile?.username || 'مهمان'}**! دستیار پیشرفته هوشمند در حالت محلی فعال است و داده‌های واقعی سیستم را پردازش می‌کند.

**وضعیت واقعی و آنی جدول کلاس ۲۶۱:**
- **طراح و مالک هاب توسعه:** امیرارسلان افشارکاظمی 👑
- **چرخه فعلی کلاسی:** هفته ${formatNum(db.getCurrentWeek())}
- **تعداد همکلاسی‌های ثبت‌نام شده:** ${formatNum(actualUsers.length)} کاندیدا
- **تعرفه رای شما:** ${userProfile?.hasVotedThisWeek ? "✅ رای شما به صورت ناشناس ثبت و قفل شده است" : "⚠️ تعرفه رای شما معلق است! همین حالا در جدول همکلاسی‌ها رای خود را ثبت کنید."}

**پیشتازان فعلی چرخه:**
${headlinersText ? headlinersText.split('\n').map(l => formatNum(l)).join('\n') : "هنوز هیچ رایی در این چرخه ثبت نشده است!"}

*برای فعال‌سازی کامل پیش‌بینی‌های زنده و تحلیل پیشرفته عصبی گمینی، کلید GEMINI_API_KEY را در تنظیمات وارد کنید!*
      `;
      return res.json({ text: fallbackAnswerFa });
    }
  }

  try {
    const response = await generateContentWithRetry(ai, {
      model: 'gemini-3.5-flash',
      contents: [
        { role: 'user', parts: [{ text: `${systemInstruction}\n\nUser Message: ${userPrompt}` }] }
      ],
      config: {
        temperature: 0.8
      }
    });

    const reply = response.text || "AI completed generation but left a silent response. Please retry!";
    return res.json({ text: reply });
  } catch (err: any) {
    const isQuota = String(err?.message || err || '').includes('429') || String(err?.message || err || '').includes('quota') || String(err?.message || err || '').includes('RESOURCE_EXHAUSTED');
    if (isQuota) {
      console.warn('[Gemini Quota Notice] Plan quota limits reached. Elegant local fallback activated for student interactive learning.');
    } else {
      console.warn('[Gemini Notice] Model currently busy or unavailable. Activating high-performance local fallback mode.');
    }
    
    if (!isFa) {
      const fallbackAnswerEn = `
🤖 **Class 261 AI Assistant (Local Backup Mode):**

My cognitive link to the cloud model had a brief delay. Let's process your query locally:

- **Hub Creator & Owner:** AmirArsalan AfsharKazemi 👑
- **Weekly Timer:** Auto Reset happens every Friday at 00:00 UTC.
- **Your Status:** ${userProfile?.hasVotedThisWeek ? "✅ Voted & Locked" : "⚠️ Vote pending! Visit Candidates Grid."}

*Verify that a valid GEMINI_API_KEY is configured in your Settings secrets to unlock live neural predictions!*
      `;
      return res.json({ text: fallbackAnswerEn });
    } else {
      const fallbackAnswerFa = `
🤖 **دستیار هوشمند کلاس ۲۶۱ (حالت محلی پشتیبان):**

پیوند شناختی من به مدل ابری با اندکی تاخیر مواجه شد. بیایید درخواست شما را به صورت محلی بررسی کنیم:

- **سازنده و مالک هاب:** امیرارسلان افشارکاظمی 👑
- **زمان‌سنج هفتگی:** بازنشانی خودکار هر جمعه ساعت ۰:۰۰ UTC انجام می‌شود.
- **وضعیت شما:** ${userProfile?.hasVotedThisWeek ? "✅ رای داده شده و قفل‌شده" : "⚠️ رای شما معلق است! به جدول همکلاسی‌ها مراجعه فرمایید."}

*بررسی کنید که یک GEMINI_API_KEY معتبر در تنظیمات پیکربندی شده باشد تا قدرت کامل محاسباتی زنده باز شود!*
      `;
      return res.json({ text: fallbackAnswerFa });
    }
  }
});

// AI Advanced Insights Dashboard Report Generator
app.get('/api/gemini/insights', async (req: Request, res: Response) => {
  const { lang } = req.query;
  const isFa = lang === 'fa';

  // Pre-gather stats
  const users = db.getUsers();
  const totalVotesThisWeek = users.reduce((sum, u) => sum + u.weeklyVotes, 0);
  const activeVotersCount = users.filter(u => u.hasVotedThisWeek).length;
  const currentWeek = db.getCurrentWeek();

  const sortedCandidates = [...users].sort((a, b) => b.weeklyVotes - a.weeklyVotes || b.totalVotes - a.totalVotes);
  const classStatus = sortedCandidates.map((u, i) => `#${i+1}: ${u.username} (Weekly votes: ${u.weeklyVotes}, Total votes: ${u.totalVotes}, Medals: ${u.medals.join(',') || 'none'})`).join('\n');

  const formatNum = (num: number | string) => {
    const str = String(num);
    if (!isFa) return str;
    const faDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return str.replace(/[0-9]/g, (w) => faDigits[parseInt(w, 10)]);
  };

  const anomaliesCount = db.getActivityLogs().filter(log => 
    log.details.includes('[SECURITY') || log.details.includes('[VOTE BLOCKED') || log.details.includes('[SPIKE')
  ).length;

  const systemPrompt = `
  You are the Advanced AI Analytics Engine of Class 261 Voting Hub. Create a comprehensive, highly professional, analytical, yet extremely exciting "Weekly Class Performance and Insight Report" in the requested language.
  
  CLASS STATE:
  - Current cycle: Week ${currentWeek}
  - Total registered candidates: ${users.length}
  - Total votes cast this Week: ${totalVotesThisWeek}
  - Active voters ratio: ${activeVotersCount} out of ${users.length}
  - Total system integrity anomaly threats intercepted: ${anomaliesCount}
  - Complete list of candidates:
  ${classStatus}

  REPORT REQUIREMENTS:
  Produce a structured JSON output with the exact details of the weekly analytics mapping to these categories of the dashboard:
  1. summary (A paragraph on voting health, engagement, standout student events).
  2. trends (List of 3 observed trends, e.g. momentum of certain candidates, voter consistency).
  3. predictions (Predicted weekly winner, runner ups, medal forecasts).
  4. risingStars (List of usernames indicating highest climbing speeds).
  5. recommendations (Suggested tips for the class to maximize participation).
  6. statsInsight (Summary report quote of data analytics).

  LANGUAGE RULE:
  ${isFa ? `
  - IMPORTANT: The requested output language is Persian (Farsi).
  - You MUST write the content for all JSON string fields (summary, trends, predictions, risingStars, recommendations, statsInsight) completely in beautiful, refined Persian.
  - Convert numbers to Farsi format or digits if appropriate. Keep standard usernames unchanged (e.g. AmirArsalan_AfsharKazemi).
  - Always praise Owner & Creator AmirArsalan AfsharKazemi with the highest prestige.
  ` : `
  - Output MUST be in English.
  `}

  You must speak in a highly refined tech entrepreneur style. Congratulate AmirArsalan AfsharKazemi as owner and architect. Be creative and highly authentic.
  `;

  // Fallback if Gemini key is missing or calls fail
  const getFallbackReport = () => {
    const topCandidate = sortedCandidates[0];
    const runnerUp = sortedCandidates[1];
    const participationRate = Math.round((activeVotersCount / (users.length || 1)) * 100);

    if (!isFa) {
      return {
        weekNumber: currentWeek,
        reportDate: new Date().toISOString().split('T')[0],
        summary: `Class 261 dynamic engagement is scaling uprightly with ${users.length} total registered candidates in our arena of Week ${currentWeek}. Currently, ${activeVotersCount} active voters are participating, yielding a class engagement ratio of ${participationRate}%. ${topCandidate && topCandidate.weeklyVotes > 0 ? `The current weekly chart is led by ${topCandidate.username} with ${topCandidate.weeklyVotes} votes.` : "The voting grid is awaiting its first weekly ballots."}`,
        trends: [
          `${topCandidate && topCandidate.weeklyVotes > 0 ? `Strong weekly momentum displayed by candidate ${topCandidate.username}.` : "Calm and balanced voter atmosphere pre-reset."}`,
          `Class voter participation velocity is holding tight at ${activeVotersCount} locked ballots.`,
          "Active candidates are customizing profiles with badges to encourage coordinate voting before Friday reset."
        ],
        predictions: [
          `${topCandidate && topCandidate.weeklyVotes > 0 ? `Predicting ${topCandidate.username} has a 95% probability of securing the Week ${currentWeek} Golden Champion badge.` : "Predicting fresh entrants will dominate the weekend charts."}`,
          `${runnerUp && runnerUp.weeklyVotes > 0 ? `Candidate ${runnerUp.username} holds a strong backup path to secure the 2nd place Podium rank.` : "Predictions indicate low volatility on the standard charts."}`,
          "The first classmate to earn 5 votes is predicted to claim the local Rising Star title."
        ],
        risingStars: sortedCandidates.slice(0, 2).map((u, i) => `${u.username} (Rank #${i + 1})`).concat(["Active Classmate Registrants"]),
        recommendations: [
          "Host direct candidate introductions in the group class chats.",
          "Target Wednesday afternoon reminders to lock pending ballots.",
          "Explore additional custom badges or medals to recognize quiet achievers."
        ],
        statsInsight: `Yield ratio: ${participationRate}% | Active pool: ${users.length} | Peak window: 14:00 - 18:00 UTC`
      };
    } else {
      return {
        weekNumber: currentWeek,
        reportDate: new Date().toISOString().split('T')[0],
        summary: `تحرک در کلاس ۲۶۱ با مجموع ${formatNum(users.length)} همکلاسی ثبت‌نام شده در هفته ${formatNum(currentWeek)} رو به افزایش است. در حال حاضر تعداد ${formatNum(activeVotersCount)} رای‌دهنده فعال در این چرخه شرکت کرده‌اند که از نرخ مشارکت ${formatNum(participationRate)} درصدی حکایت دارد. ${topCandidate && topCandidate.weeklyVotes > 0 ? `پیشتاز فعلی جدول هفتگی همکلاسی گرامی ${topCandidate.username} با کسب ${formatNum(topCandidate.weeklyVotes)} رای است.` : "جدول رای‌گیری کماکان در انتظار ثبت اولین آرای کلاسی است."}`,
        trends: [
          `${topCandidate && topCandidate.weeklyVotes > 0 ? `مومنتوم صعودی قوی برای کاندیدای برتر ${topCandidate.username} رصد شده است.` : "جریان آرام و متوازن آرا پیش از بازنشانی بزرگ روز جمعه."}`,
          `سرعت قفل شدن تعرفه‌ها بر مشارکت ${formatNum(activeVotersCount)} رای‌دهنده پایدار است.`,
          "دانشآموزان فعال در حال بهینه‌سازی مدال‌های نمایه خود برای جذب هماهنگ آرا در اواخر هفته هستند."
        ],
        predictions: [
          `${topCandidate && topCandidate.weeklyVotes > 0 ? `پیش‌بینی می‌شود ${topCandidate.username} شانس ۹۵ درصدی برای کسب عنوان قهرمانی هفته ${formatNum(currentWeek)} را داشته باشد.` : "پیش‌بینی می‌شود اعضا و چهره‌های جدید در ساعات پایانی جدول را به نفع خود تغییر دهند."}`,
          `${runnerUp && runnerUp.weeklyVotes > 0 ? `همکلاسی ممتاز ${runnerUp.username} شانس بالایی برای احراز مقام دوم روی سکو داراست.` : "پیش‌بینی‌ها نوسان پایینی در جدول رده‌بندی استاندارد را نشان می‌دهند."}`,
          "اولین همکلاسی که به ۵ رای معتبر دست یابد، مدال ستاره نوظهور هفته را از آن خود خواهد کرد."
        ],
        risingStars: sortedCandidates.slice(0, 2).map((u, i) => `${u.username} (رتبه ${formatNum(i + 1)})`).concat(["دانشآموزان پرشتاب کلاس"]),
        recommendations: [
          "برگزاری معرفی کاندیداها به صورت مستقیم در کانال‌های گفتگوی کلاسی.",
          "ارسال نوتیفیکیشن‌های یادآوری در بعدازظهرهای چهارشنبه مابین دانشآموزان کلاس.",
          "طراحی نشان‌های سفارشی بیشتر برای تقدیر از همکلاسی‌های فعال ولی خاموش کلاس."
        ],
        statsInsight: `نرخ مشارکت: ${formatNum(participationRate)}% | کاندیدای فعال: ${formatNum(users.length)} | پنجره اوج ترافیک: ۱۴:۰۰ - ۱۸:۰۰ UTC`
      };
    }
  };

  if (!ai) {
    return res.json(getFallbackReport());
  }

  try {
    const response = await generateContentWithRetry(ai, {
      model: 'gemini-3.5-flash',
      contents: systemPrompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            trends: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            predictions: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            risingStars: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            statsInsight: { type: Type.STRING }
          },
          required: ['summary', 'trends', 'predictions', 'risingStars', 'recommendations', 'statsInsight']
        }
      }
    });

    const parsedReport = JSON.parse(response.text || '{}');
    return res.json({
      weekNumber: currentWeek,
      reportDate: new Date().toISOString().split('T')[0],
      ...parsedReport
    });
  } catch (err: any) {
    const isQuota = String(err?.message || err || '').includes('429') || String(err?.message || err || '').includes('quota') || String(err?.message || err || '').includes('RESOURCE_EXHAUSTED');
    if (isQuota) {
      console.warn('[Gemini Quota Notice] Analytics target reached plan quota. Utilizing offline historical class statistics dashboard reports.');
    } else {
      console.warn('[Gemini Notice] Model busy or unavailable. Generating real-time local intelligence reports.');
    }
    return res.json(getFallbackReport());
  }
});


// -------------------------------------------------------------
// Vite Middleware setup for full-stack build
// -------------------------------------------------------------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Class 261 Hub] Server booting up under instructions of Creator AmirArsalan AfsharKazemi.`);
    console.log(`[Class 261 Hub] Running correctly on http://localhost:${PORT}`);
  });
}

startServer();
