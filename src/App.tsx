/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import {
  Crown,
  Trophy,
  Diamond,
  Award,
  Shield,
  Zap,
  Sparkles,
  TrendingUp,
  Settings,
  LayoutDashboard,
  Users,
  History,
  Bot,
  Activity,
  User,
  LogOut,
  Search,
  CheckCircle,
  HelpCircle,
  Clock,
  AlertCircle,
  ChevronRight,
  Send,
  Lock,
  Flame,
  Check,
  Star,
  RefreshCw,
  Plus
} from 'lucide-react';
import ParticleBackground from './components/ParticleBackground.tsx';
import { CLASS_MEDALS, MedalMetadata } from './types.ts';
import { translations, formatPersianNumbers, translateMedal } from './utils/translations.ts';

// Helper to generate a browser and system cryptographic device fingerprint for the anti-cheat system
function getClientFingerprint(): string {
  const parts = [
    navigator.userAgent,
    navigator.language || 'en',
    window.screen.width,
    window.screen.height,
    window.screen.colorDepth,
    new Date().getTimezoneOffset(),
    navigator.platform || 'unknown'
  ];
  const combined = parts.join('|');
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }
  return 'fp_' + Math.abs(hash).toString(16);
}

// Main App Router & View Controller
export default function App() {
  const [language, setLanguage] = useState<'en' | 'fa'>(() => {
    return (localStorage.getItem('lang') as 'en' | 'fa') || 'en';
  });

  const t = translations[language];

  // Auto RTL/LTR toggling effect
  useEffect(() => {
    localStorage.setItem('lang', language);
    const root = document.documentElement;
    if (language === 'fa') {
      root.setAttribute('dir', 'rtl');
      root.classList.add('rtl-layout');
    } else {
      root.setAttribute('dir', 'ltr');
      root.classList.remove('rtl-layout');
    }
    setAiInsightsReport(null); // Clear cached report to pull translated version instantly
  }, [language]);

  const [activeView, setActiveView] = useState<'landing' | 'login' | 'register' | 'dashboard' | 'leaderboard' | 'candidates' | 'hall-of-fame' | 'ai-assistant' | 'ai-insights' | 'statistics' | 'profile' | 'admin'>('landing');
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  
  // App state records
  const [candidates, setCandidates] = useState<any[]>([]);
  const [weeklyRankings, setWeeklyRankings] = useState<any[]>([]);
  const [allTimeRankings, setAllTimeRankings] = useState<any[]>([]);
  const [hallOfFame, setHallOfFame] = useState<any[]>([]);
  const [statistics, setStatistics] = useState<any | null>(null);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [adminLogs, setAdminLogs] = useState<any[]>([]);
  const [currentWeek, setCurrentWeek] = useState<number>(4);
  const [nextResetTime, setNextResetTime] = useState<number>(Date.now() + 3 * 24 * 3600 * 1000);
  const [timeLeftStr, setTimeLeftStr] = useState<string>('0d 0h 0m');
  
  // Form states
  const [authUsername, setAuthUsername] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [passwordStrength, setPasswordStrength] = useState({ score: 0, text: 'Very Weak', color: 'bg-red-500' });
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authSuccessMsg, setAuthSuccessMsg] = useState('');
  
  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [candidateFilter, setCandidateFilter] = useState<'all' | 'unvoted' | 'top'>('all');
  const [leaderboardToggle, setLeaderboardToggle] = useState<'weekly' | 'all-time'>('weekly');
  
  // Voting confirm state
  const [confirmVoteId, setConfirmVoteId] = useState<string | null>(null);
  const [voteIsAnonymous, setVoteIsAnonymous] = useState(true);
  const [votingLoading, setVotingLoading] = useState(false);

  // Notifications/Toasts System
  const [toasts, setToasts] = useState<{ id: string; type: 'success' | 'error' | 'info'; text: string }[]>([]);

  // AI Assistant Chat Panel
  const [isAiFloatingOpen, setIsAiFloatingOpen] = useState(false);
  const [aiChatMessages, setAiChatMessages] = useState<any[]>([
    { id: '1', sender: 'ai', text: 'Hey there school student of Class 261! 🤖 I am your advanced AI Voting Assistant. Ask me anything about voting rules, current leaderboard dynamics, weekly reset mechanics, or peer recommendations!', timestamp: new Date().toISOString() }
  ]);
  const [aiInputMessage, setAiInputMessage] = useState('');
  const [aiChatLoading, setAiChatLoading] = useState(false);
  
  // AI Insights Page Report
  const [aiInsightsReport, setAiInsightsReport] = useState<any | null>(null);
  const [loadingAiReport, setLoadingAiReport] = useState(false);

  // Admin controls
  const [adminSelectedUser, setAdminSelectedUser] = useState<string>('');
  const [adminInjectAmount, setAdminInjectAmount] = useState<number>(5);
  const [adminSelectedMedal, setAdminSelectedMedal] = useState<string>('ai_favorite');

  // Sparkles / Confetti System for Top 3
  const [showConfetti, setShowConfetti] = useState(false);

  // Trigger floating assistant pulse helper
  const [isAiPulsing, setIsAiPulsing] = useState(true);

  // Toast adder helper
  const addToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString();
    setToasts(prev => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  // Live countdown update
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const diff = nextResetTime - now;
      if (diff <= 0) {
        setTimeLeftStr('0d 0h 0m');
        return;
      }
      const days = Math.floor(diff / (24 * 60 * 60 * 1000));
      const hours = Math.floor((diff % (24 * 60 * 60 * 1000)) / (60 * 60 * 1000));
      const minutes = Math.floor((diff % (60 * 60 * 1000)) / (60 * 1000));
      const seconds = Math.floor((diff % (60 * 1000)) / 1000);
      setTimeLeftStr(`${days}d ${hours}h ${minutes}m ${seconds}s`);
    }, 1000);
    return () => clearInterval(interval);
  }, [nextResetTime]);

  // Handle password strength calculation
  const handlePasswordChange = (val: string) => {
    setAuthPassword(val);
    if (!val) {
      setPasswordStrength({ score: 0, text: 'Empty', color: 'bg-transparent' });
      return;
    }
    let score = 0;
    if (val.length >= 6) score += 1;
    if (val.length >= 10) score += 1;
    if (/[A-Z]/.test(val)) score += 1;
    if (/[0-9]/.test(val)) score += 1;
    if (/[^A-Za-z0-9]/.test(val)) score += 1;

    let text = 'Very Weak';
    let color = 'bg-red-500';
    if (score === 2) {
      text = 'Weak';
      color = 'bg-orange-500';
    } else if (score === 3) {
      text = 'Medium';
      color = 'bg-yellow-500';
    } else if (score === 4) {
      text = 'Strong';
      color = 'bg-emerald-500';
    } else if (score >= 5) {
      text = 'Legendary';
      color = 'bg-indigo-500 shadow-lg shadow-indigo-500/50';
    }
    setPasswordStrength({ score, text, color });
  };

  // Fetch core state
  const fetchState = async () => {
    const headers: any = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // 1. Fetch Me
    if (token) {
      try {
        const meRes = await fetch('/api/auth/me', { headers });
        if (meRes.ok) {
          const meData = await meRes.json();
          setCurrentUser(meData);
        } else {
          // Token expired or invalid
          localStorage.removeItem('token');
          setToken(null);
          setCurrentUser(null);
        }
      } catch (e) {
        console.error('Failed to fetch user profile (Me)', e);
      }
    }

    // 2. Fetch Candidates
    try {
      const candRes = await fetch('/api/candidates', { headers });
      if (candRes.ok) {
        const candData = await candRes.json();
        setCandidates(candData);
      }
    } catch (e) {
      console.error('Failed to fetch candidates data', e);
    }

    // 3. Fetch Leaderboard
    try {
      const leadRes = await fetch('/api/leaderboard', { headers });
      if (leadRes.ok) {
        const leadData = await leadRes.json();
        setWeeklyRankings(leadData.weekly);
        setAllTimeRankings(leadData.allTime);
        setCurrentWeek(leadData.currentWeek);
        setNextResetTime(leadData.nextResetTime);
      }
    } catch (e) {
      console.error('Failed to fetch leaderboard states', e);
    }

    // 4. Fetch Hall of fame
    try {
      const hofRes = await fetch('/api/hall-of-fame', { headers });
      if (hofRes.ok) {
        const hofData = await hofRes.json();
        setHallOfFame(hofData);
      }
    } catch (e) {
      console.error('Failed to fetch hall of fame rosters', e);
    }

    // 5. Fetch statistics
    try {
      const statsRes = await fetch('/api/stats', { headers });
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStatistics(statsData);
      }
    } catch (e) {
      console.error('Failed to fetch statistics profiles', e);
    }
  };

  // Admin special fetchers
  const fetchAdminData = async () => {
    if (!currentUser || currentUser.role !== 'admin') return;
    const headers = { 'Authorization': `Bearer ${token}` };
    try {
      const uRes = await fetch('/api/admin/users', { headers });
      if (uRes.ok) {
        const uData = await uRes.json();
        setAdminUsers(uData);
      }
    } catch (err) {
      console.error('Failed bringing admin users panel info', err);
    }

    try {
      const lRes = await fetch('/api/admin/logs', { headers });
      if (lRes.ok) {
        const lData = await lRes.json();
        setAdminLogs(lData);
      }
    } catch (err) {
      console.error('Failed bringing admin activity logs info', err);
    }
  };

  useEffect(() => {
    fetchState();
    const interval = setInterval(fetchState, 15000); // Poll status every 15s
    return () => clearInterval(interval);
  }, [token]);

  useEffect(() => {
    if (activeView === 'admin' && currentUser?.role === 'admin') {
      fetchAdminData();
    }
  }, [activeView, currentUser]);

  // AI Insights generator trigger
  const generateAiInsightsReport = async () => {
    setLoadingAiReport(true);
    try {
      const res = await fetch(`/api/gemini/insights?lang=${language}`);
      if (res.ok) {
        const data = await res.json();
        setAiInsightsReport(data);
        addToast(language === 'fa' ? 'پیش‌بینی و بینش پیشرفته هوش مصنوعی با موفقیت تولید شد!' : 'AI advanced insights dashboard loaded successfully!', 'success');
      } else {
        addToast(language === 'fa' ? 'خطا در سنتز و تجمیع داده‌های هوش مصنوعی.' : 'AI metrics synthesis error.', 'error');
      }
    } catch (e) {
      addToast(language === 'fa' ? 'تایم‌اوت ارتباط با هسته منطقی هوش مصنوعی کلاسی.' : 'AI Analytics Engine timed out.', 'error');
    } finally {
      setLoadingAiReport(false);
    }
  };

  useEffect(() => {
    if (activeView === 'ai-insights' && !aiInsightsReport) {
      generateAiInsightsReport();
    }
  }, [activeView]);

  // Auth Submit Handlers
  const handleAuthSubmit = async (type: 'login' | 'register') => {
    if (!authUsername.trim() || !authPassword) {
      setAuthError('Both username and password credentials are required.');
      return;
    }
    setAuthError('');
    setAuthLoading(true);
    try {
      const endpoint = type === 'login' ? '/api/auth/login' : '/api/auth/register';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: authUsername.trim(), password: authPassword, fingerprint: getClientFingerprint() }),
      });
      const data = await response.json();
      if (!response.ok) {
        setAuthError(data.error || 'Authentication credential failed.');
        addToast(data.error || 'Authentication failed', 'error');
      } else {
        localStorage.setItem('token', data.token);
        setToken(data.token);
        setCurrentUser(data.user);
        setAuthSuccessMsg(type === 'login' ? `Welcome back, ${data.user.username}! ✨` : `Successfully Registered! Class 261 candidate profile optimized.`);
        addToast(type === 'login' ? `Welcome school student ${data.user.username}!` : `Profile created successfully!`, 'success');
        
        // Reset inputs
        setAuthUsername('');
        setAuthPassword('');
        
        // Take them into the dashboard
        setTimeout(() => {
          setAuthSuccessMsg('');
          setActiveView('dashboard');
        }, 1200);
      }
    } catch (err) {
      setAuthError('Unable to connect to registration hub.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setCurrentUser(null);
    setActiveView('landing');
    addToast('Logged out securely.', 'info');
  };

  // Casting Vote Handler (Secret anonymous lock)
  const castVote = async (candId: string) => {
    if (!token) {
      addToast('Please login to cast your secret weekly ballot!', 'error');
      setActiveView('login');
      return;
    }
    setVotingLoading(true);
    try {
      const response = await fetch('/api/vote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ candidateId: candId, anonymous: voteIsAnonymous, fingerprint: getClientFingerprint() }),
      });
      const data = await response.json();
      if (!response.ok) {
        addToast(data.error || 'Failed to capture ballot.', 'error');
      } else {
        addToast('Ballot locked anonymously! Your vote is securely tracked.', 'success');
        setConfirmVoteId(null);
        setShowConfetti(true);
        setTimeout(() => setShowConfetti(false), 5000);
        fetchState();
      }
    } catch (e) {
      addToast('Network error locking vote.', 'error');
    } finally {
      setVotingLoading(false);
    }
  };

  // Bot Chat Sender Helper
  const sendAiChatMessage = async () => {
    if (!aiInputMessage.trim()) return;
    const userMsg = { id: Math.random().toString(), sender: 'user', text: aiInputMessage.trim(), timestamp: new Date().toISOString() };
    setAiChatMessages(prev => [...prev, userMsg]);
    setAiInputMessage('');
    setAiChatLoading(true);

    try {
      const response = await fetch('/api/gemini/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...aiChatMessages, userMsg],
          userProfile: currentUser,
          language
        }),
      });
      const data = await response.json();
      if (response.ok) {
        setAiChatMessages(prev => [...prev, {
          id: Math.random().toString(),
          sender: 'ai',
          text: data.text,
          timestamp: new Date().toISOString()
        }]);
      } else {
        setAiChatMessages(prev => [...prev, {
          id: Math.random().toString(),
          sender: 'ai',
          text: language === 'fa' ? '⚠️ چارچوب شناختی هوش مصنوعی با مشکل روبرو شد. لطفا دوباره تلاش فرمایید.' : '⚠️ Class 261 Cognitive framework disrupted. Please re-try.',
          timestamp: new Date().toISOString()
        }]);
      }
    } catch (e) {
      setAiChatMessages(prev => [...prev, {
        id: Math.random().toString(),
        sender: 'ai',
        text: language === 'fa' 
          ? '🤖 *پشتیبان محلی:* من آماده پاسخگویی به سوالات شما درباره قوانین رای‌گیری هفتگی هستم! هر دانشآموز می‌تواند در هر هفته یک رای مخفی ثبت نماید. جدول‌ها جمعه هر هفته ساعت ۰:۰۰ بازنشانی می‌شوند!' 
          : '🤖 *Assistant Local Fallback:* I can help explain the weekly voting structures! Each school student can lock one secret ballot per cycle. Ranks auto reset every Friday at 00:00!',
        timestamp: new Date().toISOString()
      }]);
    } finally {
      setAiChatLoading(false);
    }
  };

  // Admin Actions
  const handleAdminToggleRole = async (targetUserId: string) => {
    try {
      const response = await fetch('/api/admin/toggle-role', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ targetUserId }),
      });
      const data = await response.json();
      if (response.ok) {
        addToast(`Successfully changed user status!`, 'success');
        fetchAdminData();
        fetchState();
      } else {
        addToast(data.error || 'Failed administrative modification.', 'error');
      }
    } catch (e) {
      addToast('Network error modifying permissions.', 'error');
    }
  };

  const handleAdminInjectVotes = async () => {
    if (!adminSelectedUser) {
      addToast('Please select a target candidate to inject.', 'error');
      return;
    }
    try {
      const response = await fetch('/api/admin/inject-votes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ targetUserId: adminSelectedUser, amount: adminInjectAmount }),
      });
      const data = await response.json();
      if (response.ok) {
        addToast(`Successfully simulated and injected ${adminInjectAmount} votes!`, 'success');
        fetchAdminData();
        fetchState();
      } else {
        addToast(data.error || 'Simulation injector failed.', 'error');
      }
    } catch (e) {
      addToast('Simulating error.', 'error');
    }
  };

  const handleAdminAwardMedal = async () => {
    if (!adminSelectedUser) {
      addToast('Please select a school student to award a badge.', 'error');
      return;
    }
    try {
      const response = await fetch('/api/admin/award-medal', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ userId: adminSelectedUser, medalId: adminSelectedMedal }),
      });
      const data = await response.json();
      if (response.ok) {
        addToast(`Awarded collectible medal to classmate profile!`, 'success');
        fetchAdminData();
        fetchState();
      } else {
        addToast(data.error || 'Medal distribution fail.', 'error');
      }
    } catch (e) {
      addToast('Reward system issue.', 'error');
    }
  };

  const handleAdminForceReset = async () => {
    if (!window.confirm('WARNING: This will instantly trigger the Weekly Friday Reset. Weekly votes will be archived in Hall of Fame, user weekly tallies will clear to 0, and medals will distribute based on positions. Proceed?')) {
      return;
    }
    try {
      const response = await fetch('/api/admin/force-reset', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (response.ok) {
        addToast('Weekly friday reset successfully triggered! All current items archived.', 'success');
        fetchAdminData();
        fetchState();
        setActiveView('hall-of-fame');
      } else {
        addToast(data.error || 'Trigger failed.', 'error');
      }
    } catch (e) {
      addToast('Reset connection closed.', 'error');
    }
  };

  // Helper selectors
  const activeWeeklyCandidatesList = [...candidates].sort((a,b) => b.weeklyVotes - a.weeklyVotes || b.totalVotes - a.totalVotes);
  const activeAllTimeCandidatesList = [...candidates].sort((a,b) => b.totalVotes - a.totalVotes || b.weeklyVotes - a.weeklyVotes);

  // Filter candidates by search queries and parameters
  const filteredCandidates = candidates.filter(cand => {
    const matchesSearch = cand.username.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    
    if (candidateFilter === 'unvoted') {
      return currentUser ? (cand.id !== currentUser.id && cand.weeklyVotes === 0) : true;
    }
    if (candidateFilter === 'top') {
      return cand.rank <= 3;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-[#020205] text-[#f1f5f9] font-sans flex flex-col overflow-x-hidden relative selection:bg-indigo-500 selection:text-white">
      {/* Absolute particle interactive element */}
      <ParticleBackground />

      {/* Confetti Explosion System */}
      {showConfetti && (
        <div className="fixed inset-0 pointer-events-none z-[999] flex items-center justify-center">
          <div className="absolute w-2 h-2 rounded-full animate-ping bg-indigo-500 scale-[50]"></div>
          <div className="text-center p-8 bg-black/40 backdrop-blur-2xl rounded-3xl border border-indigo-500/30 animate-bounce">
            <span className="text-7xl block mb-2">🎉</span>
            <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-amber-300 to-indigo-400">BALLOT LOCKED</h2>
            <p className="text-xs text-slate-400">Your secret vote has been submitted to Class 261 vault!</p>
          </div>
        </div>
      )}

      {/* Floating alert toasts container */}
      <div className="fixed bottom-6 left-6 z-[1000] flex flex-col gap-3 max-w-sm">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`p-4 rounded-2xl flex items-center gap-3 backdrop-blur-xl border shadow-xl transition-all ${
              toast.type === 'success'
                ? 'bg-emerald-950/75 border-emerald-500/30 text-emerald-300 shadow-emerald-500/10'
                : toast.type === 'error'
                ? 'bg-red-950/75 border-red-500/30 text-red-300 shadow-red-500/10'
                : 'bg-indigo-950/75 border-indigo-500/30 text-indigo-300 shadow-indigo-500/10'
            }`}
          >
            <div className={`w-2 h-2 rounded-full ${toast.type === 'success' ? 'bg-emerald-400' : toast.type === 'error' ? 'bg-red-400' : 'bg-indigo-400'}`} />
            <p className="text-xs font-semibold">{toast.text}</p>
          </div>
        ))}
      </div>

      {/* Top Header */}
      <header className="h-20 border-b border-white/10 bg-black/50 backdrop-blur-xl flex items-center justify-between px-6 sm:px-10 z-50 shrink-0 sticky top-0">
        <div className="flex items-center gap-4 cursor-pointer" onClick={() => setActiveView('landing')}>
          <div className="w-12 h-12 bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 rounded-2xl flex items-center justify-center shadow-lg shadow-indigo-500/30 rotate-3 transform hover:rotate-6 transition-all duration-300 shrink-0">
            <span className="text-2xl font-black text-white italic tracking-tighter">261</span>
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight text-white flex items-center gap-2 leading-none">
              {t.hubTitle} <span className="text-[9px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-widest hidden sm:inline">V2.0</span>
            </h1>
            <p className="text-[9px] uppercase tracking-[0.2em] text-indigo-400 font-semibold leading-none mt-1">{t.allRightsReserved}</p>
          </div>
        </div>

        {/* Navigation capsule */}
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="hidden lg:flex items-center gap-8 text-sm font-medium text-slate-400 mr-2">
            <button
              onClick={() => setActiveView('landing')}
              className={`hover:text-indigo-300 transition-colors ${activeView === 'landing' ? 'text-indigo-400 font-extrabold' : ''}`}
            >
              {t.overview}
            </button>
            <button
              onClick={() => setActiveView('leaderboard')}
              className={`hover:text-indigo-300 transition-colors ${activeView === 'leaderboard' ? 'text-indigo-400 font-extrabold' : ''}`}
            >
              {t.leaderboard}
            </button>
            <button
              onClick={() => setActiveView('candidates')}
              className={`hover:text-indigo-300 transition-colors ${activeView === 'candidates' ? 'text-indigo-400 font-extrabold' : ''}`}
            >
              {t.candidates}
            </button>
            <button
              onClick={() => setActiveView('hall-of-fame')}
              className={`hover:text-indigo-300 transition-colors ${activeView === 'hall-of-fame' ? 'text-indigo-400 font-extrabold' : ''}`}
            >
              {t.hallOfFame}
            </button>
          </div>

          {/* Bilingual Language Selection Toggle */}
          <div className="flex items-center bg-white/5 border border-white/10 rounded-xl p-0.5 shrink-0" dir="ltr">
            <button
              onClick={() => setLanguage('en')}
              className={`px-2 py-1 text-[10px] font-black rounded-lg cursor-pointer transition-all ${
                language === 'en'
                  ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              onClick={() => setLanguage('fa')}
              className={`px-2 py-1 text-[10px] font-black rounded-lg cursor-pointer transition-all ${
                language === 'fa'
                  ? 'bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-md shadow-pink-500/20'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              FA
            </button>
          </div>

          <div className="h-8 w-[1px] bg-white/10 hidden lg:block"></div>

          {currentUser ? (
            <div className="flex items-center gap-3">
              <div
                className="bg-white/5 border border-white/10 rounded-full px-4 py-1.5 flex items-center gap-3 cursor-pointer hover:bg-white/10 transition-colors duration-200"
                onClick={() => setActiveView('profile')}
              >
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-white leading-none">{currentUser.username}</p>
                  <p className="text-[9px] text-[#38bdf8] font-mono leading-none mt-1">
                    {language === 'fa' ? `رتبه ${formatPersianNumbers(currentUser.rank || '-', language)}` : `#Rank_${currentUser.rank || '-'}`}
                  </p>
                </div>
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-indigo-500 to-purple-600 border border-white/20 flex items-center justify-center text-xs font-black uppercase text-white shadow-md shrink-0">
                  {currentUser.username.substring(0, 2)}
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="p-2.5 bg-red-950/40 border border-red-500/20 hover:bg-red-900/60 transition-colors rounded-xl text-red-400 cursor-pointer"
                title={t.logout}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveView('login')}
                className="px-4 py-1.5 text-xs font-bold text-indigo-300 hover:text-white border border-indigo-500/30 hover:border-indigo-400 bg-indigo-950/20 rounded-xl cursor-pointer transition-all"
              >
                {t.signIn}
              </button>
              <button
                onClick={() => setActiveView('register')}
                className="px-4 py-1.5 text-xs font-black bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 hover:opacity-90 text-white rounded-xl shadow-lg shadow-indigo-500/20 cursor-pointer transition-all"
              >
                {t.joinClan}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Frame Screen Body */}
      <div className="flex-1 flex overflow-hidden w-full relative">
        
        {/* Left Side Navigation Sidebar (if authenticated) */}
        {currentUser && (
          <aside className="w-20 xl:w-64 border-r border-white/10 bg-black/40 backdrop-blur-xl flex flex-col p-4 shrink-0 transition-all duration-300 z-40">
            <nav className="space-y-2 flex-1">
              <button
                onClick={() => setActiveView('dashboard')}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-extrabold tracking-wide transition-all ${
                  activeView === 'dashboard'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <LayoutDashboard className="w-5 h-5 shrink-0" />
                <span className="hidden xl:inline uppercase tracking-widest">{t.overview}</span>
              </button>

              <button
                onClick={() => setActiveView('leaderboard')}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-extrabold tracking-wide transition-all ${
                  activeView === 'leaderboard'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Trophy className="w-5 h-5 shrink-0" />
                <span className="hidden xl:inline uppercase tracking-widest">{t.leaderboard}</span>
              </button>

              <button
                onClick={() => setActiveView('candidates')}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-extrabold tracking-wide transition-all ${
                  activeView === 'candidates'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Users className="w-5 h-5 shrink-0" />
                <span className="hidden xl:inline uppercase tracking-widest">{t.votingGrid}</span>
              </button>

              <button
                onClick={() => setActiveView('profile')}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-extrabold tracking-wide transition-all ${
                  activeView === 'profile'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <User className="w-5 h-5 shrink-0" />
                <span className="hidden xl:inline uppercase tracking-widest">{t.medalGallery}</span>
              </button>

              <button
                onClick={() => setActiveView('hall-of-fame')}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-extrabold tracking-wide transition-all ${
                  activeView === 'hall-of-fame'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <History className="w-5 h-5 shrink-0" />
                <span className="hidden xl:inline uppercase tracking-widest">{t.hallOfFame}</span>
              </button>

              <button
                onClick={() => setActiveView('ai-assistant')}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-extrabold tracking-wide transition-all ${
                  activeView === 'ai-assistant'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Bot className="w-5 h-5 shrink-0 animate-pulse text-indigo-400" />
                <span className="hidden xl:inline uppercase tracking-widest">{t.aiConsultant}</span>
              </button>

              <button
                onClick={() => setActiveView('ai-insights')}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-extrabold tracking-wide transition-all ${
                  activeView === 'ai-insights'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Sparkles className="w-5 h-5 shrink-0 text-pink-400" />
                <span className="hidden xl:inline uppercase tracking-widest">{t.aiInsights}</span>
              </button>

              <button
                onClick={() => setActiveView('statistics')}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-extrabold tracking-wide transition-all ${
                  activeView === 'statistics'
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/20'
                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                }`}
              >
                <Activity className="w-5 h-5 shrink-0" />
                <span className="hidden xl:inline uppercase tracking-widest">{t.statistics}</span>
              </button>

              {currentUser.role === 'admin' && (
                <button
                  onClick={() => setActiveView('admin')}
                  className={`w-full flex items-center gap-3 p-3 rounded-2xl text-xs font-extrabold tracking-wide transition-all ${
                    activeView === 'admin'
                      ? 'bg-gradient-to-r from-pink-600 to-purple-600 text-white shadow-lg shadow-pink-600/25'
                      : 'text-rose-400 hover:bg-rose-500/10'
                  }`}
                >
                  <Settings className="w-5 h-5 shrink-0 text-rose-400" />
                  <span className="hidden xl:inline uppercase tracking-widest font-black">{t.adminPanel}</span>
                </button>
              )}
            </nav>

            <div className="hidden xl:block bg-white/5 border border-white/5 rounded-3xl p-4 text-center mt-auto">
              <p className="text-[10px] uppercase font-bold text-slate-500">{t.weeklyTimer}</p>
              <div className="flex items-center justify-center gap-1.5 text-indigo-400 mt-2">
                <Clock className="w-3.5 h-3.5 animate-spin" />
                <p className="text-sm font-black text-white">{formatPersianNumbers(timeLeftStr, language)}</p>
              </div>
              <p className="text-[9px] text-slate-500 mt-2">{t.concludesOn}</p>
            </div>
          </aside>
        )}

        {/* Dynamic Route Rendering Grid View */}
        <main className="flex-1 p-6 overflow-y-auto z-10">
          
          {/* Landing Page */}
          {activeView === 'landing' && (
            <div className="max-w-6xl mx-auto space-y-12 py-10">
              <div className="text-center space-y-6 relative py-12">
                <div className="inline-flex items-center gap-3 bg-indigo-500/10 border border-indigo-500/20 rounded-full px-6 py-2 shadow-2xl relative">
                  <div className="w-2.5 h-2.5 bg-indigo-400 rounded-full animate-ping"></div>
                  <div className="w-2.5 h-2.5 bg-indigo-400 rounded-full absolute"></div>
                  <span className="text-xs font-black uppercase tracking-widest text-indigo-300">Live Weekly Arena Cycle</span>
                </div>

                <h1 className="text-4xl sm:text-7xl font-black tracking-tight leading-none text-white italic">
                  CLASS 261 <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 drop-shadow-xl font-sans not-italic">VOTING HUB</span>
                </h1>

                <p className="text-sm sm:text-base text-slate-400 max-w-2xl mx-auto font-medium leading-relaxed">
                  The supreme decentralized gamified governance layer where Class 261 school students compete, vote anonymously, and earn rare high-contrast collectible badges permanently tracked in their profile.
                </p>

                <div className="flex flex-wrap justify-center gap-4 pt-4">
                  {currentUser ? (
                    <button
                      onClick={() => setActiveView('dashboard')}
                      className="px-8 py-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white font-extrabold text-sm uppercase tracking-widest hover:scale-102 transform transition-all shadow-xl shadow-indigo-600/25 hover:shadow-indigo-600/40 cursor-pointer"
                    >
                      Enter Player Hub
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => setActiveView('register')}
                        className="px-8 py-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 text-white font-extrabold text-sm uppercase tracking-widest hover:scale-102 transform transition-all shadow-xl shadow-indigo-600/25 hover:shadow-indigo-600/40 cursor-pointer"
                      >
                        Register Classmate profile
                      </button>
                      <button
                        onClick={() => setActiveView('login')}
                        className="px-8 py-4 rounded-2xl bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 font-extrabold text-sm uppercase tracking-widest transition-all cursor-pointer"
                      >
                        Sign In Account
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Weekly Highlights Banner */}
              <div id="highlights-section" className="bg-gradient-to-r from-white/5 via-white/[0.02] to-transparent border border-white/10 rounded-[32px] p-6 sm:p-10 relative overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="space-y-2">
                    <p className="text-xs uppercase tracking-widest text-indigo-400 font-extrabold">Weekly Leader</p>
                    <div className="flex items-center gap-3">
                      <span className="text-3xl">👑</span>
                      <div>
                        <h4 className="text-lg font-black text-white">AmirArsalan_AfsharKazemi</h4>
                        <p className="text-xs text-slate-400">8 Weekly Votes</p>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2 border-t md:border-t-0 md:border-l border-white/10 pt-4 md:pt-0 md:pl-8">
                    <p className="text-xs uppercase tracking-widest text-[#38bdf8] font-extrabold">Next Reset Friday</p>
                    <p className="text-2xl font-black text-white">{timeLeftStr}</p>
                    <p className="text-xs text-slate-500">Votes are archived and reset automatically</p>
                  </div>
                  <div className="space-y-2 border-t md:border-t-0 md:border-l border-white/10 pt-4 md:pt-0 md:pl-8">
                    <p className="text-xs uppercase tracking-widest text-[#a855f7] font-extrabold">Secured Privacy</p>
                    <p className="text-lg font-black text-white flex items-center gap-2">
                      <Lock className="w-5 h-5 text-indigo-400" /> 100% Secret ballot
                    </p>
                    <p className="text-xs text-slate-500">Admins or school students cannot view voter names</p>
                  </div>
                </div>
              </div>

              {/* Special Collectibles Showroom */}
              <div className="space-y-6">
                <h3 className="text-center text-xs uppercase tracking-[0.25em] text-slate-500 font-black">Class 261 Collectible Medal Tiers</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {CLASS_MEDALS.slice(0, 4).map(medal => (
                    <div key={medal.id} className="bg-white/5 border border-white/5 rounded-3xl p-6 text-center hover:border-indigo-500/20 transition-all duration-300 relative overflow-hidden group">
                      <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                      <span className="text-5xl block mb-4 filter drop-shadow-lg transform group-hover:scale-110 duration-300">{medal.icon}</span>
                      <h4 className="text-sm font-black text-white leading-none">{medal.name}</h4>
                      <p className="text-[10px] text-indigo-400 font-bold uppercase mt-1.5">{medal.rarity}</p>
                      <p className="text-[10px] text-slate-400 leading-tight mt-2.5">{medal.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Login Page */}
          {activeView === 'login' && (
            <div className="max-w-md mx-auto py-16 space-y-6">
              <div className="bg-white/5 border border-white/10 rounded-[32px] p-8 backdrop-blur-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6 opacity-5">
                  <Lock className="w-24 h-24 text-white" />
                </div>
                <div className="space-y-2 text-center mb-6">
                  <h2 className="text-2xl font-black text-white">ACCESS HUB</h2>
                  <p className="text-xs text-indigo-400 uppercase tracking-widest font-semibold">Sign in securely</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Classmate Username</label>
                    <input
                      type="text"
                      placeholder="e.g. Elsa_Karimi"
                      value={authUsername}
                      onChange={e => setAuthUsername(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none rounded-2xl px-4 py-3 text-xs text-white transition-all"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Hashing Password</label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      value={authPassword}
                      onChange={e => setAuthPassword(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none rounded-2xl px-4 py-3 text-xs text-white transition-all"
                    />
                  </div>

                  {authError && (
                    <div className="p-3 bg-red-950/50 border border-red-500/20 rounded-2xl flex items-center gap-2 text-red-300 text-xs text-center justify-center">
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                      <span>{authError}</span>
                    </div>
                  )}

                  {authSuccessMsg && (
                    <div className="p-4 bg-emerald-950/70 border border-emerald-500/20 rounded-2xl text-emerald-300 text-xs font-bold text-center animate-bounce">
                      {authSuccessMsg}
                    </div>
                  )}

                  <button
                    onClick={() => handleAuthSubmit('login')}
                    disabled={authLoading}
                    className="w-full py-3.5 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 hover:opacity-90 active:scale-98 text-white font-extrabold text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-indigo-600/20 transition-all cursor-pointer"
                  >
                    {authLoading ? 'Synthesizing...' : 'Authenticate Account'}
                  </button>
                </div>
              </div>

              <p className="text-center text-xs text-slate-500">
                New user?{' '}
                <button
                  onClick={() => {
                    setAuthError('');
                    setActiveView('register');
                  }}
                  className="text-indigo-400 hover:underline font-bold"
                >
                  Register Classmate profile
                </button>
              </p>
            </div>
          )}

          {/* Register Page */}
          {activeView === 'register' && (
            <div className="max-w-md mx-auto py-12 space-y-6">
              <div className="bg-white/5 border border-white/10 rounded-[32px] p-8 backdrop-blur-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6 opacity-5">
                  <Star className="w-24 h-24 text-white" />
                </div>
                <div className="space-y-4 text-center mb-6">
                  <h2 className="text-2xl font-black text-white">GENERATE PROFILE</h2>
                  <p className="text-xs text-indigo-400 uppercase tracking-widest font-semibold">Join the 261 Clans</p>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Unique Username</label>
                    <input
                      type="text"
                      placeholder="Use real name or alias"
                      value={authUsername}
                      onChange={e => setAuthUsername(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none rounded-2xl px-4 py-3 text-xs text-white transition-all"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">Note: This is how peers identify you in the voting grid.</p>
                  </div>

                  <div>
                    <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Unique Password</label>
                    <input
                      type="password"
                      placeholder="Minimum 6 characters"
                      value={authPassword}
                      onChange={e => handlePasswordChange(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none rounded-2xl px-4 py-3 text-xs text-white transition-all"
                    />
                  </div>

                  {authPassword && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-slate-400 font-bold uppercase">Pass Strength:</span>
                        <span className="text-white font-extrabold">{passwordStrength.text}</span>
                      </div>
                      <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${passwordStrength.color}`}
                          style={{ width: `${(passwordStrength.score / 5) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {authError && (
                    <div className="p-3 bg-red-950/50 border border-red-500/20 rounded-2xl flex items-center gap-2 text-red-300 text-xs text-center justify-center">
                      <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                      <span>{authError}</span>
                    </div>
                  )}

                  {authSuccessMsg && (
                    <div className="p-4 bg-emerald-950/70 border border-emerald-500/20 rounded-2xl text-emerald-300 text-xs font-bold text-center animate-bounce">
                      {authSuccessMsg}
                    </div>
                  )}

                  <button
                    onClick={() => handleAuthSubmit('register')}
                    disabled={authLoading}
                    className="w-full py-3.5 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 hover:opacity-90 active:scale-98 text-white font-extrabold text-xs uppercase tracking-widest rounded-2xl shadow-xl shadow-indigo-600/20 transition-all cursor-pointer"
                  >
                    {authLoading ? 'Synthesizing Profile...' : 'Complete Secure Registration'}
                  </button>
                </div>
              </div>

              <p className="text-center text-xs text-slate-500">
                Already registered?{' '}
                <button
                  onClick={() => {
                    setAuthError('');
                    setActiveView('login');
                  }}
                  className="text-indigo-400 hover:underline font-bold"
                >
                  Access Account
                </button>
              </p>
            </div>
          )}

          {/* User Dashboard View */}
          {activeView === 'dashboard' && currentUser && (
            <div className="max-w-5xl mx-auto space-y-6">
              
              {/* Profile welcome hero */}
              <div className="bg-gradient-to-r from-indigo-950/60 via-purple-950/40 to-transparent border border-white/10 rounded-[32px] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 relative overflow-hidden">
                <div className="absolute -top-12 -right-12 w-48 h-48 bg-indigo-500/10 blur-3xl rounded-full"></div>
                <div className="flex items-center gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-2xl font-black text-white shadow-lg text-center font-mono">
                    {currentUser.username.substring(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2">
                      Hey, {currentUser.username}!
                    </h2>
                    <p className="text-xs text-slate-400">Join date: {currentUser.joinDate || 'N/A'}</p>
                    <div className="flex gap-2 mt-2">
                      <span className="text-[10px] bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded font-black uppercase">
                        {currentUser.role === 'admin' ? 'Admin Controller' : 'Hub Member'}
                      </span>
                      {currentUser.hasVotedThisWeek ? (
                        <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-black uppercase">
                          Ballot Locked
                        </span>
                      ) : (
                        <span className="text-[10px] bg-orange-500/20 text-orange-300 border border-orange-500/30 px-2 py-0.5 rounded font-black uppercase animate-pulse">
                          Pending Ballot
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right sm:text-right flex sm:block items-center justify-between w-full sm:w-auto border-t sm:border-t-0 border-white/5 pt-4 sm:pt-0">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block sm:mb-1">CURRENT RANKING</span>
                  <div className="flex sm:justify-end items-baseline gap-2">
                    <p className="text-4xl font-black text-white italic tracking-tighter">#{currentUser.rank}</p>
                    <p className="text-xs text-[#38bdf8] font-bold">All-time</p>
                  </div>
                </div>
              </div>

              {/* Grid Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                
                {/* Stats summary */}
                <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 relative overflow-hidden flex flex-col justify-between">
                  <h3 className="text-xs uppercase tracking-widest text-slate-400 mb-4 font-black">All-Time Yield</h3>
                  <div className="space-y-4">
                    <div>
                      <p className="text-4xl font-black text-white leading-none tracking-tighter">{currentUser.totalVotes}</p>
                      <p className="text-[10px] text-indigo-400 font-bold uppercase mt-1">Total Accumulated Votes</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-white/5 border border-white/5 rounded-2xl p-3">
                        <p className="text-lg font-bold text-white">{currentUser.weeklyVotes}</p>
                        <p className="text-[9px] text-slate-500 uppercase tracking-wide">This Week</p>
                      </div>
                      <div className="bg-white/5 border border-white/5 rounded-2xl p-3">
                        <p className="text-lg font-bold text-purple-400">#{currentUser.weeklyRank}</p>
                        <p className="text-[9px] text-slate-500 uppercase tracking-wide">Weekly Rank</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Ballot locker details */}
                <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs uppercase tracking-widest text-slate-400 mb-4 font-black">Weekly Voting Status</h3>
                    <div className="space-y-2">
                      {currentUser.hasVotedThisWeek ? (
                        <div className="space-y-4">
                          <div className="flex items-center gap-3 text-emerald-400">
                            <CheckCircle className="w-8 h-8 filter drop-shadow" />
                            <div>
                              <p className="text-sm font-black text-white">Ballot Locked Anonymously</p>
                              <p className="text-[10px] text-slate-400">Secure entry saved in blockchain simulation</p>
                            </div>
                          </div>
                          <div className="p-3 bg-white/5 rounded-2xl border border-white/10 text-xs">
                            <p className="text-slate-500 font-bold uppercase text-[9px]">YOUR RECENT VOTE</p>
                            <p className="text-indigo-300 font-bold text-xs mt-1">★ {currentUser.votedForThisWeek || 'Secret ballot cast'}</p>
                            <p className="text-[8px] text-slate-500 mt-0.5">Time: {currentUser.lastVoteTime ? new Date(currentUser.lastVoteTime).toLocaleTimeString() : 'N/A'}</p>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <p className="text-xs text-rose-300 leading-relaxed font-semibold">
                            ⚠️ You have NOT locked your vote for the Class 261 candidate grid this week yet!
                          </p>
                          <p className="text-[10px] text-slate-500">
                            Peers rely on your anonymous vote to climb ranks before Friday reset!
                          </p>
                          <button
                            onClick={() => setActiveView('candidates')}
                            className="px-4 py-2 bg-indigo-600 rounded-xl text-xs font-black uppercase text-white hover:bg-indigo-500 transition-colors w-full cursor-pointer"
                          >
                            Browse Candidates Now
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Mini Medals showcase */}
                <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-xs uppercase tracking-widest text-slate-400 font-black">Your Medals</h3>
                      <button onClick={() => setActiveView('profile')} className="text-indigo-400 text-[10px] font-bold hover:underline">
                        View Showcase
                      </button>
                    </div>
                    {currentUser.medals && currentUser.medals.length > 0 ? (
                      <div className="grid grid-cols-4 gap-2.5">
                        {currentUser.medals.map((mId: string) => {
                          const meta = CLASS_MEDALS.find(m => m.id === mId);
                          return (
                            <div
                              key={mId}
                              className="aspect-square bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                              title={`${meta?.name || 'Medal'} - ${meta?.rarity}`}
                            >
                              <span className="text-2xl filter drop-shadow">{meta?.icon || '🏆'}</span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-center py-6">
                        <span className="text-3xl block filter drop-shadow opacity-40">🔒</span>
                        <p className="text-[10px] text-slate-500 font-semibold mt-2">No medals earned yet. Win this Friday reset!</p>
                      </div>
                    )}
                  </div>
                  <div className="mt-4 p-3 bg-indigo-600 rounded-2xl text-center">
                    <p className="text-[9px] uppercase font-bold tracking-widest text-slate-100">Weekly Champion Pool</p>
                    <p className="text-[11px] font-black text-white">Supreme Emperor Trophy 🏆 Available</p>
                  </div>
                </div>

              </div>

              {/* Quick Standings Board */}
              <div className="bg-white/5 border border-white/10 rounded-[32px] p-6">
                <h3 className="text-xs uppercase tracking-widest text-slate-500 font-black mb-4">Top 3 Standings This Week</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {weeklyRankings.slice(0, 3).map((user, idx) => (
                    <div key={user.id} className="bg-white/[0.02] border border-white/5 rounded-2xl p-4 flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-lg font-bold border ${
                        idx === 0 ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' :
                        idx === 1 ? 'bg-slate-300/10 border-slate-300/30 text-slate-300' :
                        'bg-orange-500/10 border-orange-500/30 text-orange-400'
                      }`}>
                        {idx === 0 ? '👑' : idx === 1 ? '🥈' : '🥉'}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white">{user.username}</p>
                        <p className="text-[9px] text-slate-500 mt-0.5">{user.weeklyVotes} Votes cast this cycle</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* Leaders Board Page */}
          {activeView === 'leaderboard' && (
            <div className="max-w-4xl mx-auto space-y-6">
              
              <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 flex flex-col md:flex-row items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-black text-white flex items-center gap-2 italic">
                    <Trophy className="w-6 h-6 text-indigo-400 animate-bounce" /> LIVE CLAN LEADERBOARD
                  </h2>
                  <p className="text-xs text-slate-500">Live sorting. Automatic reset occurs on Friday at 00:00 UTC</p>
                </div>

                <div className="flex bg-white/5 rounded-2xl p-1 border border-white/10">
                  <button
                    onClick={() => setLeaderboardToggle('weekly')}
                    className={`px-4 py-2 rounded-xl text-xs font-black tracking-wider uppercase transition-all duration-200 ${
                      leaderboardToggle === 'weekly'
                        ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow shadow-indigo-600/20'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Weekly Tally
                  </button>
                  <button
                    onClick={() => setLeaderboardToggle('all-time')}
                    className={`px-4 py-2 rounded-xl text-xs font-black tracking-wider uppercase transition-all duration-200 ${
                      leaderboardToggle === 'all-time'
                        ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow shadow-indigo-600/20'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    All-Time Record
                  </button>
                </div>
              </div>

              {/* Dynamic Rankings Stack */}
              <div className="bg-white/5 border border-white/10 rounded-[32px] overflow-hidden">
                <div className="p-4 border-b border-white/5 bg-white/[0.01] grid grid-cols-12 text-[10px] uppercase font-black text-slate-500 px-6 sm:px-8">
                  <div className="col-span-2">Rank</div>
                  <div className="col-span-6">Classmate name</div>
                  <div className="col-span-4 text-right">Votes recorded</div>
                </div>

                <div className="divide-y divide-white/5">
                  {(leaderboardToggle === 'weekly' ? activeWeeklyCandidatesList : activeAllTimeCandidatesList).map((cand, idx) => {
                    const isTop3 = idx < 3;
                    return (
                      <div
                        key={cand.id}
                        className={`grid grid-cols-12 items-center px-6 sm:px-8 py-4 ${
                          isTop3
                            ? idx === 0
                              ? 'bg-gradient-to-r from-amber-500/10 via-transparent to-transparent'
                              : idx === 1
                              ? 'bg-gradient-to-r from-slate-400/5 via-transparent to-transparent'
                              : 'bg-gradient-to-r from-orange-400/5 via-transparent to-transparent'
                            : 'hover:bg-white/[0.01]'
                        } transition-colors`}
                      >
                        {/* Position */}
                        <div className="col-span-2 flex items-center gap-1 font-mono">
                          {idx === 0 ? (
                            <span className="text-xl sm:text-2xl filter drop-shadow">👑</span>
                          ) : idx === 1 ? (
                            <span className="text-xl sm:text-2xl filter drop-shadow">🥈</span>
                          ) : idx === 2 ? (
                            <span className="text-xl sm:text-2xl filter drop-shadow">🥉</span>
                          ) : (
                            <span className="text-xs sm:text-sm font-bold text-slate-500">#{idx + 1}</span>
                          )}
                        </div>

                        {/* Classmate */}
                        <div className="col-span-6 flex items-center gap-3.5">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-black uppercase text-white bg-slate-800 border ${
                            idx === 0 ? 'border-amber-500/55 shadow-[0_0_10px_rgba(245,158,11,0.2)]' :
                            idx === 1 ? 'border-slate-300/40' :
                            idx === 2 ? 'border-orange-500/40' : 'border-white/10'
                          }`}>
                            {cand.username.substring(0, 2)}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-white flex items-center gap-1.5 flex-wrap">
                              {cand.username}
                              {cand.role === 'admin' && (
                                <span className="text-[8px] bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-1 py-0.5 rounded font-black">PRESIDENT</span>
                              )}
                              {cand.medals?.includes('king_class') && (
                                <span className="text-[8px] bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 px-1 py-0.5 rounded font-black">EMP</span>
                              )}
                            </p>
                            <p className="text-[9px] text-slate-500 mt-0.5">Joined profile: {cand.joinDate}</p>
                          </div>
                        </div>

                        {/* Votes tallies */}
                        <div className="col-span-4 text-right">
                          <p className={`text-base font-black tracking-tight ${
                            idx === 0 ? 'text-amber-400 font-mono' :
                            idx === 1 ? 'text-slate-300 font-mono' :
                            idx === 2 ? 'text-orange-400 font-mono' : 'text-white'
                          }`}>
                            {leaderboardToggle === 'weekly' ? cand.weeklyVotes : cand.totalVotes}
                          </p>
                          <p className="text-[8px] uppercase font-bold text-slate-500 leading-none mt-0.5">VOTE UNITS</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Candidates Grid Card */}
          {activeView === 'candidates' && (
            <div className="max-w-5xl mx-auto space-y-6">
              
              {/* Header and tool controls */}
              <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-black text-white flex items-center gap-2">
                      <Users className="w-6 h-6 text-indigo-400" /> CLASSMATE DIRECTORY
                    </h2>
                    <p className="text-xs text-slate-500">Every registered school student automatically listed as eligible voting candidate.</p>
                  </div>
                  
                  {/* Filter capsule */}
                  <div className="flex bg-white/5 rounded-2xl p-1 border border-white/5 self-start">
                    <button
                      onClick={() => setCandidateFilter('all')}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all duration-200 ${
                        candidateFilter === 'all' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      All Class
                    </button>
                    <button
                      onClick={() => setCandidateFilter('unvoted')}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all duration-200 ${
                        candidateFilter === 'unvoted' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Unvoted
                    </button>
                    <button
                      onClick={() => setCandidateFilter('top')}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all duration-200 ${
                        candidateFilter === 'top' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Podium
                    </button>
                  </div>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute left-4.5 top-1/2 transform -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search classmate name..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 outline-none rounded-2xl pl-12 pr-4 py-3.5 text-xs text-white focus:border-indigo-500 transition-all"
                  />
                </div>
              </div>

              {/* Candidates Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredCandidates.map(cand => {
                  const isSelf = currentUser ? cand.id === currentUser.id : false;
                  const hasVotedThisWeek = currentUser ? currentUser.hasVotedThisWeek : false;
                  const isConfirming = confirmVoteId === cand.id;

                  return (
                    <div
                      key={cand.id}
                      className="bg-white/5 border border-white/10 rounded-[32px] p-6 flex flex-col justify-between hover:border-indigo-500/30 hover:shadow-xl hover:shadow-indigo-500/5 transform hover:-translate-y-1 transition-all duration-300 relative overflow-hidden group"
                    >
                      {/* Interactive backgrounds */}
                      <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                      
                      {/* Info block */}
                      <div>
                        <div className="flex justify-between items-start mb-4">
                          <div className="w-12 h-12 rounded-2xl bg-slate-800 border-2 border-white/10 flex items-center justify-center text-sm font-black uppercase text-white shadow-inner">
                            {cand.username.substring(0, 2)}
                          </div>
                          
                          <div className="text-right">
                            <span className="text-[10px] bg-white/5 border border-white/10 px-2 py-0.5 rounded font-mono text-slate-400 uppercase tracking-widest block mb-1">
                              Rank #{cand.weeklyRank}
                            </span>
                            <span className="text-[9px] text-slate-500 font-bold block">Since: {cand.joinDate}</span>
                          </div>
                        </div>

                        <h3 className="text-sm font-black text-white flex items-center gap-1.5">
                          {cand.username}
                          {isSelf && <span className="text-[8px] bg-slate-800 text-slate-400 border border-slate-700 px-1 rounded uppercase">You</span>}
                        </h3>

                        {/* Badges row */}
                        <div className="flex flex-wrap gap-1.5 mt-2.5">
                          {cand.medals && cand.medals.slice(0, 3).map((mId: string) => {
                            const meta = CLASS_MEDALS.find(m => m.id === mId);
                            return (
                              <span
                                key={mId}
                                className="text-xs inline-block rounded-xl bg-white/5 border border-white/10 px-2 py-1"
                                title={meta?.name}
                              >
                                {meta?.icon}
                              </span>
                            );
                          })}
                        </div>

                        {/* Votes breakdown */}
                        <div className="grid grid-cols-2 gap-4 mt-6 border-t border-dashed border-white/10 pt-4">
                          <div>
                            <p className="text-lg font-black text-white font-mono">{cand.weeklyVotes}</p>
                            <p className="text-[8.5px] uppercase font-bold text-slate-500">Weekly Votes</p>
                          </div>
                          <div className="border-l border-white/10 pl-4">
                            <p className="text-lg font-black text-slate-400 font-mono">{cand.totalVotes}</p>
                            <p className="text-[8.5px] uppercase font-bold text-slate-500">All-time tally</p>
                          </div>
                        </div>
                      </div>

                      {/* Vote locker triggers */}
                      <div className="mt-6">
                        {isSelf ? (
                          <div className="w-full text-center py-2 bg-slate-900/60 rounded-2xl border border-white/5 text-[10px] uppercase font-black text-slate-500">
                            Self-voting prohibited
                          </div>
                        ) : hasVotedThisWeek ? (
                          <div className="w-full text-center py-2 bg-slate-900/40 rounded-2xl border border-white/5 text-[10px] uppercase font-black text-slate-500 flex items-center justify-center gap-1.5">
                            <Lock className="w-3.5 h-3.5 text-slate-500" /> Ballot Locked
                          </div>
                        ) : isConfirming ? (
                          <div className="p-3 bg-indigo-950/40 border border-indigo-500/20 rounded-2xl space-y-3.5">
                            <div className="flex items-center gap-2 justify-between">
                              <span className="text-[9px] font-black uppercase text-indigo-300">Anonymize ballot?</span>
                              <input
                                type="checkbox"
                                checked={voteIsAnonymous}
                                onChange={e => setVoteIsAnonymous(e.target.checked)}
                                className="rounded"
                              />
                            </div>
                            <div className="flex gap-2.5">
                              <button
                                onClick={() => castVote(cand.id)}
                                disabled={votingLoading}
                                className="flex-1 py-1.5 bg-gradient-to-r from-indigo-600 to-purple-600 hover:opacity-90 rounded-xl text-[10px] font-black text-white uppercase tracking-widest cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                onClick={() => setConfirmVoteId(null)}
                                className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-xl text-[10px] text-slate-400 font-black"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmVoteId(cand.id)}
                            className="w-full py-2.5 bg-indigo-500/10 border border-indigo-500/30 hover:bg-indigo-600 hover:border-indigo-500 hover:text-white rounded-2xl text-[10px] font-black uppercase tracking-widest text-indigo-300 transition-all cursor-pointer"
                          >
                            Lock Secret Vote
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Profile page & Collectible list */}
          {activeView === 'profile' && currentUser && (
            <div className="max-w-4xl mx-auto space-y-8">
              
              {/* Profile showcase top banner */}
              <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 to-transparent"></div>
                <div className="flex items-center gap-4.5">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500 flex items-center justify-center text-3xl font-black text-white select-none">
                    ⭐
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black text-white">{currentUser.username} Profile Card</h2>
                    <p className="text-xs text-indigo-300 font-semibold uppercase tracking-widest mt-1">Class 261 Medal Showcase</p>
                  </div>
                </div>

                <div className="bg-white/5 p-4 rounded-2xl border border-white/5 text-center min-w-[140px]">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-black">MEDALS OWNED</p>
                  <p className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-amber-300 mt-1">{currentUser.medals?.length || 0}</p>
                </div>
              </div>

              {/* Medals Grid Directory */}
              <div className="space-y-4">
                <h3 className="text-sm font-black text-white uppercase tracking-wider">All Class Collectible Medals</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {CLASS_MEDALS.map(medal => {
                    const hasUnlocked = currentUser.medals?.includes(medal.id);
                    return (
                      <div
                        key={medal.id}
                        className={`border rounded-3xl p-5 hover:scale-101 transform transition-all relative overflow-hidden group ${
                          hasUnlocked
                            ? `bg-white/5 border-${medal.color.split(' ')[0]} shadow-lg shadow-indigo-500/5`
                            : 'bg-black/30 border-white/5 opacity-55'
                        }`}
                      >
                        {/* Glow element if unlocked */}
                        {hasUnlocked && (
                          <div className="absolute top-0 right-0 w-12 h-12 bg-gradient-to-br from-indigo-500/10 to-transparent rounded-full blur-xl"></div>
                        )}

                        <div className="flex items-center justify-between mb-4.5">
                          <span className={`text-4xl filter drop-shadow transform group-hover:scale-110 duration-200 block ${hasUnlocked ? 'animate-pulse' : 'grayscale'}`}>
                            {medal.icon}
                          </span>
                          <span className={`text-[9px] font-black uppercase px-2.5 py-1 rounded-full border ${
                            hasUnlocked
                              ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20'
                              : 'bg-slate-800 text-slate-500 border-white/5'
                          }`}>
                            {hasUnlocked ? 'Unlocked' : 'Locked'}
                          </span>
                        </div>

                        <h4 className="text-sm font-black text-white leading-tight">{medal.name}</h4>
                        <p className="text-[9.5px] uppercase font-bold text-slate-500 h-4 mt-1">{medal.rarity} Badge</p>
                        <p className="text-[10.5px] text-slate-400 leading-normal mt-3 border-t border-white/5 pt-3.5">
                          {medal.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* Hall of Fame Historical Results */}
          {activeView === 'hall-of-fame' && (
            <div className="max-w-4xl mx-auto space-y-6">
              
              <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 shrink-0 relative overflow-hidden">
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-indigo-500/20 blur-3xl"></div>
                <h2 className="text-2xl font-black text-white flex items-center gap-2 italic">
                  <Crown className="text-amber-400 animate-pulse w-7 h-7" /> HALL OF FAME
                </h2>
                <p className="text-xs text-slate-500 mt-1">Chronicling the historic rulers of Class 261. Weekly winners are permanently archived here.</p>
              </div>

              {/* Historical Winners List */}
              <div className="grid grid-cols-1 gap-6">
                {hallOfFame.length > 0 ? (
                  hallOfFame.map((result, idx) => (
                    <div
                      key={idx}
                      className="bg-white/5 border border-white/10 rounded-[30px] p-6 relative overflow-hidden hover:border-indigo-500/20 transition-all"
                    >
                      {/* Floating glowing background for fresh items */}
                      {idx === 0 && (
                        <div className="absolute top-0 right-0 py-1.5 px-4 bg-gradient-to-r from-pink-600 to-indigo-600 text-white text-[8px] font-black uppercase tracking-widest rounded-bl-2xl">
                          RECENTLY CONCLUDED WEEK
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                        <div>
                          <div className="inline-block px-3 py-1 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black text-indigo-300 uppercase tracking-widest mb-3.5">
                            CYCLE ARCHIVE WEEK #{result.weekNumber}
                          </div>
                          <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest leading-none">WEEK CHAMPION</p>
                          <h3 className="text-xl font-black text-white italic mt-1.5 flex items-center gap-2.5">
                            👑 {result.winnerUsername}
                          </h3>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 self-stretch sm:self-auto border-t sm:border-t-0 border-white/5 pt-4 sm:pt-0">
                          <div className="sm:text-right">
                            <p className="text-sm font-black text-amber-400 font-mono">{result.winnerTotalVotes}</p>
                            <p className="text-[8.5px] uppercase font-bold text-slate-500 mt-0.5">Winner votes</p>
                          </div>
                          
                          <div className="sm:border-l border-white/10 sm:pl-4">
                            <p className="text-sm font-black text-slate-300 font-mono">{result.runnerUpUsername || 'N/A'}</p>
                            <p className="text-[8.5px] uppercase font-bold text-slate-500 mt-0.5">Runner-Up ({result.runnerUpTotalVotes || 0})</p>
                          </div>

                          <div className="sm:border-l border-white/10 sm:pl-4">
                            <p className="text-sm font-black text-slate-300 font-mono">{result.thirdPlaceUsername || 'N/A'}</p>
                            <p className="text-[8.5px] uppercase font-bold text-slate-500 mt-0.5 font-sans">3rd place ({result.thirdPlaceTotalVotes || 0})</p>
                          </div>

                          <div className="sm:border-l border-white/10 sm:pl-4 text-slate-500">
                            <p className="text-sm font-black text-slate-400 font-mono">{result.totalVotesCast}</p>
                            <p className="text-[8.5px] uppercase font-bold text-slate-500 mt-0.5">Cast density</p>
                          </div>
                        </div>

                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-16 bg-white/5 border border-white/5 rounded-[32px]">
                    <span className="text-5xl">📦</span>
                    <p className="text-sm text-slate-500 font-bold mt-4">Hall of fame ledger is clear. Run the Friday reset override!</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* AI Assistant Page */}
          {activeView === 'ai-assistant' && (
            <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-300">
              
              <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-6 opacity-5">
                  <Bot className="w-24 h-24 text-white" />
                </div>
                <h2 className="text-2xl font-black text-white flex items-center gap-2">
                  <Bot className="w-6 h-6 text-indigo-400 animate-pulse" /> {t.cognitiveConsole}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {t.assistantConsoleDesc}
                </p>
              </div>

              {/* Console chat workspace */}
              <div className="bg-white/5 border border-white/10 rounded-[32px] flex flex-col overflow-hidden">
                <div className="p-4 border-b border-white/5 bg-white/[0.01] flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase text-indigo-300 tracking-widest">{t.chatSessionStream}</span>
                  <button
                    onClick={() => setAiChatMessages([{ id: '1', sender: 'ai', text: 'Assistant initial state initialized', timestamp: new Date().toISOString() }])}
                    className="p-1 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-[9px] uppercase font-black text-slate-400 cursor-pointer"
                  >
                    {t.clearHistory}
                  </button>
                </div>

                {/* Messages stack */}
                <div className="h-[400px] overflow-y-auto p-6 space-y-4">
                  {aiChatMessages.map(msg => (
                    <div
                      key={msg.id}
                      className={`flex gap-3 max-w-[85%] ${msg.sender === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
                    >
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        msg.sender === 'user' ? 'bg-indigo-600 text-white' : 'bg-slate-800 border border-white/10 text-xl'
                      }`}>
                        {msg.sender === 'user' ? 'U' : '🤖'}
                      </div>
                      <div className={`p-4 rounded-3xl text-xs leading-relaxed whitespace-pre-wrap ${
                        msg.sender === 'user'
                          ? 'bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 text-white shadow shadow-indigo-600/10 rounded-tr-none'
                          : 'bg-white/5 border border-white/5 text-slate-100 rounded-tl-none'
                      }`}>
                        {msg.id === '1' ? (
                          language === 'fa'
                            ? 'سلام همکلاسی گرامی کلاس ۲۶۱! 🤖 من معلم خصوصی تحصیلی و دستیار هوشمند رقابت کلاسی شما هستم. سوال درسی (شیمی، فیزیک، ریاضی، زیست، کامپیوتر و...) بپرسید، کوئیز و آزمون بگیرید، جزوه بخواهید، برنامه ریزی مطالعاتی کنید یا از وضعیت آرا بپرسید!'
                            : 'Hey there school student of Class 261! 🤖 I am your advanced academic tutor and platform intelligence. Ask me any school/academic questions (Math, Physics, Chem, CS, etc.), request custom quizzes, textbooks, personalized study plans, or ask about voting!'
                        ) : msg.text}
                      </div>
                    </div>
                  ))}
                  {aiChatLoading && (
                    <div className="flex gap-3 max-w-[85%]">
                      <div className="w-8 h-8 rounded-xl bg-slate-800 border border-white/10 flex items-center justify-center text-xl">🤖</div>
                      <div className="p-4 bg-white/5 border border-white/5 text-xs text-slate-400 rounded-3xl rounded-tl-none flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"></div>
                        <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:0.2s]"></div>
                        <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce [animation-delay:0.4s]"></div>
                        <span>{t.systemProcessing}</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Advanced Multi-style & Extended Learning Quick Checks */}
                <div className="px-4 py-2.5 border-t border-white/5 bg-white/[0.005] flex flex-wrap gap-1.5 items-center">
                  <span className="text-[9px] font-bold text-slate-500 mr-1.5 uppercase">{language === 'fa' ? 'درخواست‌های تحصیلی هوشمند:' : 'SMART TUTOR CHIPS:'}</span>
                  
                  <button
                    onClick={() => setAiInputMessage(language === 'fa' ? 'لطفا یک برنامه مطالعاتی اختصاصی برای پایه ۱۰ام طراحی کن (نقاط ضعف: ریاضی، نقاط قوت: زبان، زمان آزاد روزانه: ۳ ساعت)' : 'Create a custom study plan for grade 10, weak in Math, strong in English, 3 hours a day.')}
                    className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/5 rounded-full text-[10px] text-slate-300 cursor-pointer flex items-center gap-1 transition-colors"
                  >
                    📚 {language === 'fa' ? 'برنامه مطالعاتی' : 'Study Plan'}
                  </button>
                  
                  <button
                    onClick={() => setAiInputMessage(language === 'fa' ? 'یک کوئیز فیزیک پایه ۹ با ۳ سوال تستی با پاسخ تشریحی گام‌به‌گام بفرست' : 'Give me a grade 9 physics practice quiz with 3 multiple choice questions and step-by-step solutions.')}
                    className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/5 rounded-full text-[10px] text-slate-300 cursor-pointer flex items-center gap-1 transition-colors"
                  >
                    📝 {language === 'fa' ? 'آزمون‌ساز' : 'Quiz Builder'}
                  </button>

                  <button
                    onClick={() => setAiInputMessage(language === 'fa' ? 'درس‌نامه خلاصه‌ای همراه با فرمول‌های کلیدی و مثال برای موضوع "مکانیک نیوتونی و قوانین حرکت" تولید کن' : 'Generate summary lesson notes for "Newtonian Mechanics and Laws of Motion" with core formulas.')}
                    className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/5 rounded-full text-[10px] text-slate-300 cursor-pointer flex items-center gap-1 transition-colors"
                  >
                    🔬 {language === 'fa' ? 'ساخت درس‌نامه / جزوه' : 'Lesson Notes'}
                  </button>

                  <button
                    onClick={() => setAiInputMessage(language === 'fa' ? 'به زبان ساده و با مثال ملموس روزمره توضیح بده: ' : 'Explain this topic simply: ')}
                    className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/5 rounded-full text-[10px] text-slate-300 cursor-pointer flex items-center gap-1 transition-colors"
                  >
                    💡 {language === 'fa' ? 'توضیح ساده' : 'Explain Simply'}
                  </button>

                  <button
                    onClick={() => setAiInputMessage(language === 'fa' ? 'پاسخ ساختاریافته در قالب پاسخ شبیه‌ساز امتحان به این موضوع بده: ' : 'Exam Mode Answer: ')}
                    className="px-2.5 py-1 bg-white/5 hover:bg-white/10 border border-white/5 rounded-full text-[10px] text-slate-300 cursor-pointer flex items-center gap-1 transition-colors"
                  >
                    🎓 {language === 'fa' ? 'امتحانی' : 'Exam Mode'}
                  </button>
                </div>

                {/* Send action bar */}
                <div className="p-4 border-t border-white/5 bg-white/[0.01] flex gap-3 h-20 items-center">
                  <input
                    type="text"
                    placeholder={t.aiPlaceholder}
                    value={aiInputMessage}
                    onChange={e => setAiInputMessage(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && sendAiChatMessage()}
                    className="flex-1 bg-white/5 border border-white/10 outline-none rounded-2xl px-4 py-3 text-xs text-white focus:border-indigo-500"
                  />
                  <button
                    onClick={sendAiChatMessage}
                    className="p-3 bg-gradient-to-r from-indigo-500 to-purple-600 hover:opacity-90 rounded-2xl text-white cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* AI Insights Page */}
          {activeView === 'ai-insights' && (
            <div className="max-w-4xl mx-auto space-y-6">
              
              <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 shrink-0 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-black text-white flex items-center gap-2">
                    <Sparkles className="w-6 h-6 text-pink-400 animate-pulse" /> {language === 'fa' ? 'بینش‌ها و پیش‌بینی‌های هوشمند' : 'ADVANCED AI INSIGHTS'}
                  </h2>
                  <p className="text-xs text-slate-500">{language === 'fa' ? 'آنالیز پیشرفته روندهای رای‌گیری سنتز شده توسط منطق گمینی کلاسی.' : 'Weekly Voting trend analytics synthesized by Gemini AI logic models.'}</p>
                </div>
                <button
                  onClick={generateAiInsightsReport}
                  disabled={loadingAiReport}
                  className="px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:opacity-95 disabled:opacity-40 cursor-pointer"
                >
                  {language === 'fa' ? (loadingAiReport ? 'در حال پردازش...' : 'بازسازی آنالیزها') : (loadingAiReport ? 'Regenerating...' : 'Refresh Reports')}
                </button>
              </div>

              {loadingAiReport ? (
                <div className="py-24 text-center bg-white/5 border border-white/5 rounded-[32px] space-y-4">
                  <div className="w-12 h-12 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-widest animate-pulse">{language === 'fa' ? 'در حال اسکن عمیق الگوهای کلاسی توسط گمینی...' : 'Running advanced Gemini pattern scanning...'}</p>
                </div>
              ) : aiInsightsReport ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  
                  {/* Summary */}
                  <div className="col-span-12 bg-white/5 border border-white/10 rounded-[32px] p-6 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-4 shrink-0 opacity-10">
                      <Sparkles className="w-14 h-14" />
                    </div>
                    <span className="text-[9px] uppercase font-black text-pink-400 bg-pink-500/10 border border-pink-500/20 px-3 py-1 rounded">{language === 'fa' ? 'خلاصه اجراییِ هوشِ هفتگیِ پیشرفته' : 'WEEKLY EXECUTIVE SUMMARY'}</span>
                    <p className="text-sm text-slate-300 leading-relaxed font-medium mt-4">{aiInsightsReport.summary}</p>
                    <p className="text-[10px] text-slate-500 font-mono mt-4 border-t border-white/5 pt-3">{language === 'fa' ? 'جزییات پردازش اطلاعات:' : 'Calculated metrics:'} {aiInsightsReport.statsInsight}</p>
                  </div>

                  {/* Predictions vs Trends */}
                  <div className="col-span-12 md:col-span-6 bg-white/5 border border-white/10 rounded-[32px] p-6 space-y-4">
                    <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-1.5 border-b border-white/5 pb-3">
                      <TrendingUp className="w-4 h-4 text-indigo-400" /> {language === 'fa' ? 'پیش‌بینی‌ها و چشم‌اندازها' : 'SYSTEM PREDICTIONS & OUTLOOKS'}
                    </h3>
                    <ul className="space-y-3">
                      {aiInsightsReport.predictions?.map((pred: string, i: number) => (
                        <li key={i} className="text-xs text-slate-300 leading-relaxed flex gap-2.5 items-start">
                          <span className="text-indigo-400 shrink-0 font-bold">🎯</span>
                          <span>{pred}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="col-span-12 md:col-span-6 bg-white/5 border border-white/10 rounded-[32px] p-6 space-y-4">
                    <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-1.5 border-b border-white/5 pb-3">
                      <Activity className="w-4 h-4 text-purple-400" /> {language === 'fa' ? 'روندهای رفتاری رصد شده' : 'OBSERVED BEHAVIORAL TRENDS'}
                    </h3>
                    <ul className="space-y-3">
                      {aiInsightsReport.trends?.map((tr: string, i: number) => (
                        <li key={i} className="text-xs text-slate-300 leading-relaxed flex gap-2.5 items-start">
                          <span className="text-purple-400 shrink-0">📈</span>
                          <span>{tr}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Rising candidates & Tips */}
                  <div className="col-span-12 md:col-span-6 bg-white/5 border border-white/10 rounded-[32px] p-6 space-y-4">
                    <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-1.5 border-b border-white/5 pb-3">
                      <Flame className="w-4 h-4 text-orange-400" /> {language === 'fa' ? 'نامزدهایِ با پروازِ شتابان' : 'RISING HIGH CANDIDATES'}
                    </h3>
                    <div className="grid grid-cols-1 gap-2.5">
                      {aiInsightsReport.risingStars?.map((star: string, i: number) => (
                        <div key={i} className="p-3 bg-white/[0.02] border border-white/5 rounded-2xl text-xs text-slate-300 font-bold flex gap-2.5 items-center">
                          <span className="text-orange-400">🔥</span>
                          <span>{star}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="col-span-12 md:col-span-6 bg-white/5 border border-white/10 rounded-[32px] p-6 space-y-4">
                    <h3 className="text-xs font-black text-white uppercase tracking-widest flex items-center gap-1.5 border-b border-white/5 pb-3">
                      <HelpCircle className="w-4 h-4 text-emerald-400" /> {language === 'fa' ? 'توصیه‌های استراتژیک کاربردی' : 'ACTIONABLE STRATEGIC TIPS'}
                    </h3>
                    <ul className="space-y-3">
                      {aiInsightsReport.recommendations?.map((rec: string, i: number) => (
                        <li key={i} className="text-xs text-slate-300 leading-relaxed flex gap-2.5 items-start font-medium">
                          <span className="text-emerald-400 font-bold">✔</span>
                          <span>{rec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                </div>
              ) : (
                <div className="text-center py-16 bg-white/5 border border-white/5 rounded-[32px]">
                  <p className="text-xs text-slate-500 font-bold uppercase">{language === 'fa' ? 'هیچ گزارشی بارگذاری نشد.' : 'No insights reports cached.'}</p>
                </div>
              )}
            </div>
          )}

          {/* Statistics Charts View */}
          {activeView === 'statistics' && (
            <div className="max-w-4xl mx-auto space-y-6">
              
              <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 shrink-0 relative overflow-hidden">
                <div className="absolute -top-10 -right-10 w-32 h-32 bg-indigo-500/20 blur-3xl"></div>
                <h2 className="text-2xl font-black text-white flex items-center gap-2 italic">
                  <Activity className="w-6 h-6 text-indigo-400" /> GLOBAL CLAN METRICS
                </h2>
                <p className="text-xs text-slate-500 mt-1">Real-time charts illustrating voter participation density, weekday schedules, totals.</p>
              </div>

              {statistics ? (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  
                  {/* Numeric panels */}
                  <div className="col-span-12 md:col-span-4 bg-white/5 border border-white/10 rounded-[32px] p-6">
                    <p className="text-[10px] text-slate-500 font-black uppercase">TOTAL MEMBERS REGISTERED</p>
                    <p className="text-3xl font-black text-white mt-1.5 font-mono">{statistics.totalUsers || 0}</p>
                  </div>

                  <div className="col-span-12 md:col-span-4 bg-white/5 border border-white/10 rounded-[32px] p-6">
                    <p className="text-[10px] text-slate-500 font-black uppercase font-sans">TOTAL CORE ALL-TIME VOTES</p>
                    <p className="text-3xl font-black text-white mt-1.5 font-mono">{statistics.totalVotesAllTime || 0}</p>
                  </div>

                  <div className="col-span-12 md:col-span-4 bg-white/5 border border-white/10 rounded-[32px] p-6">
                    <p className="text-[10px] text-slate-500 font-black uppercase">CURRENT WEEK ACTIVE VOTING</p>
                    <p className="text-3xl font-black text-indigo-400 mt-1.5 font-mono">{statistics.totalVotesThisWeek || 0}</p>
                  </div>

                  {/* Day activity SVG chart */}
                  <div className="col-span-12 bg-white/5 border border-white/10 rounded-[32px] p-6 space-y-4">
                    <h3 className="text-xs font-black text-white uppercase tracking-widest">Cycle Ballot Densities (By Weekday)</h3>
                    
                    {/* High fidelity SVG line diagram */}
                    <div className="h-64 w-full relative">
                      <svg className="w-full h-full" viewBox="0 0 700 240" preserveAspectRatio="none">
                        {/* Grid lines */}
                        <line x1="50" y1="20" x2="650" y2="20" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                        <line x1="50" y1="70" x2="650" y2="70" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                        <line x1="50" y1="120" x2="650" y2="120" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                        <line x1="50" y1="170" x2="650" y2="170" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
                        <line x1="50" y1="210" x2="650" y2="210" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />

                        {/* Line chart path coordinates mapping */}
                        <path
                          d="M50,190 Q150,110 250,140 T450,45 T550,60 T650,200"
                          fill="none"
                          stroke="url(#neon-line-gradient)"
                          strokeWidth="3.5"
                          filter="url(#neon-line-glow)"
                        />

                        {/* Markers circles */}
                        <circle cx="50" cy="190" r="4.5" fill="#a855f7" />
                        <circle cx="250" cy="140" r="4.5" fill="#a855f7" />
                        <circle cx="450" cy="45" r="4.5" fill="#38bdf8" />
                        <circle cx="650" cy="200" r="4.5" fill="#ec4899" />

                        {/* Gradients declarations */}
                        <defs>
                          <linearGradient id="neon-line-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#a855f7" />
                            <stop offset="50%" stopColor="#38bdf8" />
                            <stop offset="100%" stopColor="#ec4899" />
                          </linearGradient>
                          <filter id="neon-line-glow" x="-10%" y="-10%" width="120%" height="120%">
                            <feGaussianBlur stdDeviation="6" result="blur" />
                            <feMerge>
                              <feMergeNode in="blur" />
                              <feMergeNode in="SourceGraphic" />
                            </feMerge>
                          </filter>
                        </defs>
                      </svg>
                    </div>

                    <div className="flex justify-between text-[9px] font-black uppercase text-slate-500 px-6 pt-2.5">
                      <span>Mon</span>
                      <span>Tue</span>
                      <span>Wed</span>
                      <span>Thu</span>
                      <span>Fri (Reset)</span>
                      <span>Sat</span>
                      <span>Sun</span>
                    </div>
                  </div>

                </div>
              ) : (
                <div className="text-center py-16 bg-white/5 border border-white/5 rounded-[32px]">
                  <p className="text-xs text-slate-500 font-bold uppercase">Preparing charts ledgers...</p>
                </div>
              )}
            </div>
          )}

          {/* Admin Controller Panel */}
          {activeView === 'admin' && currentUser?.role === 'admin' && (
            <div className="max-w-5xl mx-auto space-y-6">
              
              <div className="bg-gradient-to-r from-red-950/20 via-slate-900/40 to-transparent border border-red-500/20 rounded-[32px] p-6 shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-black text-rose-400 flex items-center gap-2">
                    <Settings className="w-6 h-6 text-rose-500 animate-spin" /> CLASS 261 ADMINISTRATIVE CONTROL
                  </h2>
                  <p className="text-xs text-slate-500">Simulate teammate actions, manipulate achievements distribution, execute Friday 00:00 resets manually.</p>
                </div>

                <button
                  onClick={handleAdminForceReset}
                  className="px-5 py-3 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all cursor-pointer shadow-lg shadow-rose-500/25"
                >
                  Force Weekly reset Override
                </button>
              </div>

              {/* Admin Workspaces */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Simulated votes injection */}
                <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 space-y-5">
                  <h3 className="text-xs font-black text-white uppercase tracking-widest border-b border-white/5 pb-3">
                    Simulate and Inject Classmate Votes
                  </h3>
                  
                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Target Classmate Candidate</label>
                      <select
                        value={adminSelectedUser}
                        onChange={e => setAdminSelectedUser(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 outline-none rounded-2xl px-4 py-3 text-xs text-white"
                      >
                        <option value="" className="bg-[#020205]">-- Select Classmate --</option>
                        {adminUsers.map(u => (
                          <option key={u.id} value={u.id} className="bg-[#020205]">
                            {u.username} (Weekly votes: {u.weeklyVotes})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1 font-sans">Vote injection scale</label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={adminInjectAmount}
                        onChange={e => setAdminInjectAmount(parseInt(e.target.value) || 5)}
                        className="w-full bg-white/5 border border-white/10 outline-none rounded-2xl px-4 py-3 text-xs text-white focus:border-indigo-500"
                      />
                    </div>

                    <button
                      onClick={handleAdminInjectVotes}
                      className="w-full py-3 bg-gradient-to-r from-red-600 to-indigo-600 hover:opacity-95 text-white font-black text-[10px] uppercase tracking-widest rounded-2xl transition-all cursor-pointer"
                    >
                      Inject Simulated votes
                    </button>
                  </div>
                </div>

                {/* Direct badge allocation */}
                <div className="bg-white/5 border border-white/10 rounded-[32px] p-6 space-y-5">
                  <h3 className="text-xs font-black text-white uppercase tracking-widest border-b border-white/5 pb-3">
                    Direct Medal allocation Controller
                  </h3>
                  
                  <div className="space-y-3">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Target School Student Profile</label>
                      <select
                        value={adminSelectedUser}
                        onChange={e => setAdminSelectedUser(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 outline-none rounded-2xl px-4 py-3 text-xs text-white"
                      >
                        <option value="" className="bg-[#020205]">-- Select School Student --</option>
                        {adminUsers.map(u => (
                          <option key={u.id} value={u.id} className="bg-[#020205]">
                            {u.username}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Collectible medal archetype</label>
                      <select
                        value={adminSelectedMedal}
                        onChange={e => setAdminSelectedMedal(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 outline-none rounded-2xl px-4 py-3 text-xs text-white"
                      >
                        {CLASS_MEDALS.map(medal => (
                          <option key={medal.id} value={medal.id} className="bg-[#020205]">
                            {medal.icon} {medal.name} ({medal.rarity})
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      onClick={handleAdminAwardMedal}
                      className="w-full py-3 bg-gradient-to-r from-red-600 to-indigo-600 hover:opacity-95 text-white font-black text-[10px] uppercase tracking-widest rounded-2xl transition-all cursor-pointer"
                    >
                      Award Collectible Badge directly
                    </button>
                  </div>
                </div>

                {/* Member management directory table */}
                <div className="col-span-12 bg-white/5 border border-white/10 rounded-[32px] overflow-hidden">
                  <div className="p-4 border-b border-white/5">
                    <h3 className="text-xs font-black text-white uppercase tracking-widest">Active Clan Members</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-white/[0.01] uppercase text-[10px] text-slate-500 border-b border-white/5 font-black">
                          <th className="p-4 pl-6">Username</th>
                          <th className="p-4">Authorization Role</th>
                          <th className="p-4 font-sans text-right">Weekly Votes</th>
                          <th className="p-4 text-right">All-time Accumulation</th>
                          <th className="p-4 text-center">Toggles</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {adminUsers.map(user => (
                          <tr key={user.id} className="hover:bg-white/[0.01] transition-colors leading-relaxed">
                            <td className="p-4 pl-6 font-bold text-white">{user.username}</td>
                            <td className="p-4">
                              <span className={`px-2 py-0.5 rounded font-black text-[8px] uppercase tracking-wider ${
                                user.role === 'admin' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-slate-800 text-slate-400 border border-white/5'
                              }`}>
                                {user.role}
                              </span>
                            </td>
                            <td className="p-4 text-right font-bold text-white font-mono">{user.weeklyVotes}</td>
                            <td className="p-4 text-right text-slate-400 font-mono">{user.totalVotes}</td>
                            <td className="p-4 text-center">
                              <button
                                onClick={() => handleAdminToggleRole(user.id)}
                                className="px-3 py-1 bg-white/5 hover:bg-white/10 rounded-xl text-[9px] font-black uppercase text-slate-400 cursor-pointer"
                              >
                                Toggle Role
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Real-time system log stream */}
                <div className="col-span-12 bg-white/5 border border-white/10 rounded-[32px] p-6 space-y-4">
                  <h3 className="text-xs font-black text-white uppercase tracking-widest">Administrative Activity Audit Logs</h3>
                  <div className="bg-black/40 border border-white/5 rounded-2xl p-4 h-48 overflow-y-auto space-y-2 font-mono">
                    {adminLogs.map(log => (
                      <p key={log.id} className="text-[10px] leading-relaxed text-slate-400">
                        <span className="text-slate-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>{' '}
                        <span className="text-indigo-400 font-bold">({log.type.toUpperCase()})</span> {log.details}
                      </p>
                    ))}
                  </div>
                </div>

              </div>
            </div>
          )}

        </main>
      </div>

      {/* Footer Fixed matching requirements */}
      <footer className="h-14 border-t border-white/5 bg-black/80 flex flex-col md:flex-row items-center justify-between px-8 text-[9px] uppercase tracking-widest shrink-0 gap-2 md:gap-0 z-40 text-center py-2 md:py-0">
        <div className="text-slate-500">
          Security Protocol: <span className="text-emerald-400 font-bold">Operational & Encrypted</span>
        </div>
        <div className="text-slate-400 font-medium tracking-wide">
          Designed and Developed by <span className="text-white font-black hover:text-indigo-300 transition-colors cursor-help">AmirArsalan AfsharKazemi</span>
        </div>
        <div className="text-slate-500">
          Class 261 Voting Hub • V2.0.1 Beta
        </div>
      </footer>

      {/* Floating Interactive AI Assistant Button */}
      {currentUser && (
        <div className="fixed bottom-18 right-8 z-[200]">
          {isAiFloatingOpen ? (
            <div className="w-[320px] sm:w-[360px] h-[450px] bg-black/90 border border-white/15 rounded-[28px] shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200">
              <div className="p-4 border-b border-white/10 bg-slate-900/60 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping"></div>
                  <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full absolute"></div>
                  <h4 className="text-xs font-black text-white uppercase tracking-widest">{language === 'fa' ? 'دستیار زنده گمینی' : 'Gemini assistant'}</h4>
                </div>
                <button
                  onClick={() => setIsAiFloatingOpen(false)}
                  className="p-1 text-slate-400 hover:text-white text-xs font-black cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Mini conversation panels */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {aiChatMessages.map(msg => (
                  <div
                    key={msg.id}
                    className={`flex gap-2 max-w-[85%] ${msg.sender === 'user' ? 'ml-auto flex-row-reverse' : ''}`}
                  >
                    <div className={`p-3 rounded-2xl text-[11px] leading-relaxed whitespace-pre-wrap ${
                      msg.sender === 'user' ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-white/5 text-slate-300 rounded-tl-none border border-white/5'
                    }`}>
                      {msg.id === '1' ? (
                        language === 'fa'
                          ? 'سلام همکلاسی گرامی ۲۶۱! 🤖 من معلم خصوصی تحصیلی و دستیار هوشمند رقابت کلاسی شما هستم. سوال درسی (ریاضی، فیزیک، شیمی، زیست، کامپیوتر و...) بپرسید، کوئیز و آزمون بگیرید، جزوه تفصیلی بخواهید یا برنامه ریزی مطالعاتی انجام دهید!'
                          : 'Hey school student! 🤖 I am your advanced academic tutor and platform intelligence. Ask school questions (Math, Physics, Chem, CS, etc.), request quizzes, textbooks, personalized study plans, or ask about voting!'
                      ) : msg.text}
                    </div>
                  </div>
                ))}
                {aiChatLoading && (
                  <div className="flex gap-2 max-w-[85%]">
                    <div className="p-3 bg-white/5 text-[11px] text-slate-400 rounded-2xl rounded-tl-none animate-pulse flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"></div>
                      <span>{language === 'fa' ? 'در حال پاسخ با گمینی...' : 'Thinking with Gemini...'}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Input toolbars */}
              <div className="p-3 bg-white/[0.01] border-t border-white/10 flex gap-2">
                <input
                  type="text"
                  placeholder={language === 'fa' ? 'از دستیار کلاس بپرسید...' : 'Ask class assistant...'}
                  value={aiInputMessage}
                  onChange={e => setAiInputMessage(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && sendAiChatMessage()}
                  className="flex-1 bg-white/5 border border-white/10 outline-none rounded-xl px-3 py-2 text-xs text-white"
                />
                <button
                  onClick={sendAiChatMessage}
                  className="p-2 bg-indigo-600 rounded-xl text-white hover:opacity-90 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => {
                setIsAiFloatingOpen(true);
                setIsAiPulsing(false);
              }}
              className={`w-14 h-14 bg-gradient-to-br from-indigo-500 via-purple-600 to-pink-500 rounded-2xl flex items-center justify-center shadow-xl shadow-purple-500/30 hover:scale-105 active:scale-95 transition-all cursor-pointer group relative ${
                isAiPulsing ? 'animate-pulse' : ''
              }`}
            >
              {isAiPulsing && (
                <div className="absolute inset-0 rounded-2xl border-2 border-pink-500 animate-ping -z-10 opacity-75"></div>
              )}
              <Bot className="w-6 h-6 text-white" />
              {/* Notification badge */}
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-pink-500 border-2 border-[#020205] rounded-full flex items-center justify-center text-[8px] font-bold text-white z-20">1</div>
            </button>
          )}
        </div>
      )}

    </div>
  );
}
