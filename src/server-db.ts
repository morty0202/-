/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { User, Vote, WeeklyResult, ActivityLog, CLASS_MEDALS } from './types.js';

const DB_FILE = path.join(process.cwd(), 'db.json');

export interface DatabaseSchema {
  users: User[];
  passwords: Record<string, string>; // userId -> hashed_password
  votes: Vote[];
  weeklyResults: WeeklyResult[];
  activityLogs: ActivityLog[];
  currentWeek: number;
  nextResetTime: number; // timestamp
}

// Simple helper to generate SHA256 of password
export function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

// Compare function with complete tie-breaking rules:
// 1. Weekly votes descending
// 2. Earliest vote time ascending (first to reach the score wins tie)
// 3. Earliest join date ascending
// 4. Alphabetical tie-breaker
export function compareCandidates(a: User, b: User): number {
  if (b.weeklyVotes !== a.weeklyVotes) {
    return b.weeklyVotes - a.weeklyVotes;
  }
  
  if (a.lastVoteTime && b.lastVoteTime) {
    const timeA = new Date(a.lastVoteTime).getTime();
    const timeB = new Date(b.lastVoteTime).getTime();
    if (timeA !== timeB) {
      return timeA - timeB;
    }
  } else if (a.lastVoteTime) {
    return -1;
  } else if (b.lastVoteTime) {
    return 1;
  }

  const dateA = a.joinDate || '2030-01-01';
  const dateB = b.joinDate || '2030-01-01';
  if (dateA !== dateB) {
    return dateA.localeCompare(dateB);
  }

  return a.username.localeCompare(b.username);
}

// Generate pre-seeded data if DB doesn't exist
function getInitialData(): DatabaseSchema {
  const users: User[] = [];
  const passwords: Record<string, string> = {};
  const votes: Vote[] = [];
  const weeklyResults: WeeklyResult[] = [];
  const activityLogs: ActivityLog[] = [];

  activityLogs.push({
    id: `log_${Date.now()}_init`,
    type: 'system',
    details: 'Class 261 Voting Hub production database initialized. Waiting for classmate registrations.',
    timestamp: new Date().toISOString()
  });

  // Calculate next Friday Reset (next Friday 00:00 UTC)
  const now = new Date();
  const nextFriday = new Date(now);
  // Friday is day index 5.
  const daysDiff = (5 - now.getDay() + 7) % 7;
  nextFriday.setDate(now.getDate() + (daysDiff === 0 ? 7 : daysDiff));
  nextFriday.setHours(0, 0, 0, 0);

  return {
    users,
    passwords,
    votes,
    weeklyResults,
    activityLogs,
    currentWeek: 1,
    nextResetTime: nextFriday.getTime()
  };
}

// Database instance memory wrapper
class DbManager {
  private data: DatabaseSchema;

  constructor() {
    this.data = this.load();
    this.checkWeeklyReset();
  }

  private load(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(fileContent);
        // Identify and wipe legacy pre-seeded mock database
        const holdsSeededUser = parsed.users && parsed.users.some((u: any) => u.username === 'Aria_Rad' || u.id === 'user_amir');
        if (holdsSeededUser) {
          console.log('[DbManager] Legacy seeded database detected. Purging for production readiness...');
          const fresh = getInitialData();
          this.saveData(fresh);
          return fresh;
        }
        return parsed;
      }
    } catch (e) {
      console.error('Failed to parse database, initializing fresh schema.', e);
    }
    const fresh = getInitialData();
    this.saveData(fresh);
    return fresh;
  }

  public save(): void {
    this.saveData(this.data);
  }

  private saveData(schema: DatabaseSchema): void {
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(schema, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error writing to DB file:', e);
    }
  }

  public getUsers(): User[] {
    return this.data.users;
  }

  public getPasswords(): Record<string, string> {
    return this.data.passwords;
  }

  public getVotes(): Vote[] {
    return this.data.votes;
  }

  public getWeeklyResults(): WeeklyResult[] {
    return this.data.weeklyResults;
  }

  public getActivityLogs(): ActivityLog[] {
    return this.data.activityLogs;
  }

  public getCurrentWeek(): number {
    return this.data.currentWeek;
  }

  public getNextResetTime(): number {
    return this.data.nextResetTime;
  }

  public logActivity(type: ActivityLog['type'], details: string, userId?: string, username?: string) {
    const log: ActivityLog = {
      id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      type,
      details,
      timestamp: new Date().toISOString(),
      userId,
      username
    };
    this.data.activityLogs.unshift(log);
    // Keep logs of reasonable length
    if (this.data.activityLogs.length > 500) {
      this.data.activityLogs = this.data.activityLogs.slice(0, 500);
    }
    this.save();
  }

  // Set the next Friday reset time
  private recalculateNextReset() {
    const now = new Date();
    const nextFriday = new Date(now);
    const day = now.getDay();
    // Friday is index 5
    const daysDiff = (5 - day + 7) % 7;
    nextFriday.setDate(now.getDate() + (daysDiff === 0 ? 7 : daysDiff));
    nextFriday.setHours(0, 0, 0, 0);
    this.data.nextResetTime = nextFriday.getTime();
  }

  public verifyResetTimeOverride() {
    this.data.nextResetTime = Date.now() + (24 * 60 * 60 * 1000); // 1 day in future
    this.save();
  }

  public checkWeeklyReset(): boolean {
    const now = Date.now();
    if (now >= this.data.nextResetTime) {
      this.triggerReset();
      return true;
    }
    return false;
  }

  public triggerReset(): void {
    // 1. Gather all candidates and sort them for the weekly medals using advanced tie-breaker rules!
    const activeCandidates = [...this.data.users].sort(compareCandidates);
    
    // Total cast votes this week is sum of all weeklyVotes
    const totalVotesThisWeek = this.data.users.reduce((sum, u) => sum + u.weeklyVotes, 0);
    const voterCount = this.data.users.filter(u => u.hasVotedThisWeek).length;

    const winner = activeCandidates[0];
    const runnerUp = activeCandidates[1];
    const thirdPlace = activeCandidates[2];

    const weekNum = this.data.currentWeek;

    // 2. Award Weekly medals based on performance
    if (winner && winner.weeklyVotes > 0) {
      if (!winner.medals.includes('weekly_champ_1st')) {
        winner.medals.push('weekly_champ_1st');
      }
      // Count weekly_champ_1st medals to check for Emperor 🏆
      const firstPlaceCount = this.data.users.find(u => u.id === winner.id)?.medals.filter(m => m === 'weekly_champ_1st').length || 1;
      if (firstPlaceCount >= 3 && !winner.medals.includes('emperor_class')) {
        winner.medals.push('emperor_class');
      }
    }
    if (runnerUp && runnerUp.weeklyVotes > 0) {
      if (!runnerUp.medals.includes('weekly_champ_2nd')) {
        runnerUp.medals.push('weekly_champ_2nd');
      }
    }
    if (thirdPlace && thirdPlace.weeklyVotes > 0) {
      if (!thirdPlace.medals.includes('weekly_champ_3rd')) {
        thirdPlace.medals.push('weekly_champ_3rd');
      }
    }

    // Assign Top 10 Elite medal to top 10 positions
    activeCandidates.slice(0, 10).forEach(u => {
      if (u.weeklyVotes > 0 && !u.medals.includes('top10_elite')) {
        u.medals.push('top10_elite');
      }
    });

    // Handle high proportion votings (Diamond Champion: >80% active votes in week, at least 5 votes total cast)
    if (winner && totalVotesThisWeek >= 5 && (winner.weeklyVotes / totalVotesThisWeek >= 0.8)) {
      if (!winner.medals.includes('diamond_champ')) {
        winner.medals.push('diamond_champ');
      }
    }

    // 3. Save this week's winners in Hall of Fame
    const archivedResult: WeeklyResult = {
      weekNumber: weekNum,
      endDate: new Date().toISOString().split('T')[0],
      winnerUsername: winner ? winner.username : 'None',
      winnerTotalVotes: winner ? winner.weeklyVotes : 0,
      runnerUpUsername: runnerUp && runnerUp.weeklyVotes > 0 ? runnerUp.username : undefined,
      runnerUpTotalVotes: runnerUp && runnerUp.weeklyVotes > 0 ? runnerUp.weeklyVotes : undefined,
      thirdPlaceUsername: thirdPlace && thirdPlace.weeklyVotes > 0 ? thirdPlace.username : undefined,
      thirdPlaceTotalVotes: thirdPlace && thirdPlace.weeklyVotes > 0 ? thirdPlace.weeklyVotes : undefined,
      participantsCount: this.data.users.length,
      totalVotesCast: totalVotesThisWeek
    };
    this.data.weeklyResults.unshift(archivedResult);

    // 4. Update totalVotes accumulated, reset weeklyVotes and lock status
    this.data.users.forEach(u => {
      u.totalVotes += u.weeklyVotes;
      u.weeklyVotes = 0;
      u.hasVotedThisWeek = false;
      u.votedForThisWeek = undefined;
      u.lastVoteTime = undefined;
    });

    // 5. Clear current week votes record to protect anonymity and reset cycle
    this.data.votes = [];

    // Recalculate ranks based on totalVotes
    this.recalculateRanks();

    // 6. Log system reset event
    this.logActivity('reset', `Weekly reset triggered automatically. Concluded Week ${weekNum}. Winner: ${winner ? winner.username : 'None'} with ${winner ? winner.weeklyVotes : 0} votes.`);

    // 7. Increment week and set next reset time
    this.data.currentWeek += 1;
    this.recalculateNextReset();
    this.save();
  }

  public recalculateRanks(): void {
    // Rank on totalVotes
    const sortedByTotal = [...this.data.users].sort((a, b) => b.totalVotes - a.totalVotes);
    sortedByTotal.forEach((user, idx) => {
      const uRef = this.data.users.find(u => u.id === user.id);
      if (uRef) {
        uRef.rank = idx + 1;
      }
    });

    // Rank on weeklyVotes
    const sortedByWeekly = [...this.data.users].sort(compareCandidates);
    sortedByWeekly.forEach((user, idx) => {
      const uRef = this.data.users.find(u => u.id === user.id);
      if (uRef) {
        uRef.weeklyRank = idx + 1;
      }
    });

    // Handle Class Legend and King of class awards based on newly calculated rank positions
    const kingUser = sortedByTotal[0];
    if (kingUser && kingUser.totalVotes > 10) {
      if (!kingUser.medals.includes('king_class')) {
        kingUser.medals.push('king_class');
      }
    }

    sortedByTotal.slice(0, 5).forEach(u => {
      if (u.totalVotes > 5 && !u.medals.includes('class_legend')) {
        u.medals.push('class_legend');
      }
    });
  }

  public addUser(username: string, passwordHash: string, ip?: string, fingerprint?: string): User {
    const existing = this.data.users.find(u => u.username.toLowerCase() === username.toLowerCase());
    if (existing) {
      throw new Error('Username already exists');
    }

    if (fingerprint) {
      const duplicateFingerprint = this.data.users.find(u => u.registeredFingerprint === fingerprint);
      if (duplicateFingerprint) {
        throw new Error('An account has already been registered on this device or school browser session.');
      }
    }

    const newId = `user_${username.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now().toString(36).substr(2,4)}`;
    const nowStr = new Date().toISOString().split('T')[0];

    // Auto-promote first user or Creator AmirArsalan to Admin
    const isCreator = username.toLowerCase() === 'AmirArsalan_AfsharKazemi'.toLowerCase() || 
                      username.toLowerCase().includes('amirarsalan') ||
                      username.toLowerCase() === 'amir';
    const isFirst = this.data.users.length === 0;
    const role: 'admin' | 'user' = (isCreator || isFirst) ? 'admin' : 'user';

    const newUser: User = {
      id: newId,
      username,
      joinDate: nowStr,
      role,
      totalVotes: 0,
      weeklyVotes: 0,
      rank: this.data.users.length + 1,
      weeklyRank: this.data.users.length + 1,
      medals: [] as string[],
      hasVotedThisWeek: false,
      registeredIp: ip,
      registeredFingerprint: fingerprint,
      lastIp: ip,
      lastFingerprint: fingerprint
    };

    this.data.users.push(newUser);
    this.data.passwords[newId] = passwordHash;

    this.recalculateRanks();
    this.logActivity('register', `New user "${username}" joined the hub (IP: ${ip || 'unknown'}, FP: ${fingerprint ? fingerprint.substring(0, 8) : 'none'}) and was registered as an eligible candidate.`, newId, username);
    this.save();

    return newUser;
  }
}

export const db = new DbManager();
