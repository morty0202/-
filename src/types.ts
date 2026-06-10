/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface User {
  id: string;
  username: string;
  joinDate: string;
  role: 'admin' | 'user';
  totalVotes: number;
  weeklyVotes: number;
  rank: number;
  weeklyRank: number;
  medals: string[]; // Medal IDs earned by the user
  hasVotedThisWeek: boolean;
  votedForThisWeek?: string; // Username they voted for
  lastVoteTime?: string;
  registeredIp?: string;
  registeredFingerprint?: string;
  lastIp?: string;
  lastFingerprint?: string;
}

export interface Vote {
  id: string;
  voterId: string;
  candidateId: string; // User ID of candidate
  weekNumber: number;
  timestamp: string;
  anonymous: boolean;
  ip?: string;
  fingerprint?: string;
}

export interface WeeklyResult {
  weekNumber: number;
  endDate: string;
  winnerUsername: string;
  winnerTotalVotes: number;
  runnerUpUsername?: string;
  runnerUpTotalVotes?: number;
  thirdPlaceUsername?: string;
  thirdPlaceTotalVotes?: number;
  participantsCount: number;
  totalVotesCast: number;
}

export interface ActivityLog {
  id: string;
  type: 'vote' | 'register' | 'medal' | 'reset' | 'system';
  userId?: string;
  username?: string;
  details: string;
  timestamp: string;
}

export interface StatPoint {
  date: string;
  votes: number;
  activeUsers: number;
}

export interface WeeklyStats {
  totalVotesThisWeek: number;
  activeVotersThisWeek: number;
  candidateCount: number;
  topCandidateName: string;
  topCandidateVotes: number;
  recentVotes: Vote[];
  dailyActivity: { day: string; votes: number }[];
}

export interface ChatMessage {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
}

export interface MedalMetadata {
  id: string;
  name: string;
  category: 'legendary' | 'weekly' | 'special';
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';
  icon: string;
  color: string; // Tailwind glow / gradient class
  description: string;
}

export const CLASS_MEDALS: MedalMetadata[] = [
  // Legendary Medals
  {
    id: 'king_class',
    name: 'King of Class 261',
    category: 'legendary',
    rarity: 'Mythic',
    icon: '👑',
    color: 'from-amber-400 via-amber-200 to-yellow-600 shadow-amber-500/50',
    description: 'Achieve first place on the all-time leaderboard with supreme voting dominance.'
  },
  {
    id: 'emperor_class',
    name: 'Emperor of Class 261',
    category: 'legendary',
    rarity: 'Legendary',
    icon: '🏆',
    color: 'from-purple-600 via-pink-500 to-indigo-600 shadow-purple-500/50',
    description: 'Successfully secure the Weekly Champion title 3 times in your academic lifetime.'
  },
  {
    id: 'diamond_champ',
    name: 'Diamond Champion',
    category: 'legendary',
    rarity: 'Epic',
    icon: '💎',
    color: 'from-cyan-400 via-blue-500 to-purple-600 shadow-cyan-500/50',
    description: 'Get voted by more than 80% of active voters in a single weekly voting cycle.'
  },
  // Weekly Medals
  {
    id: 'weekly_champ_1st',
    name: 'Weekly Champion',
    category: 'weekly',
    rarity: 'Epic',
    icon: '🥇',
    color: 'from-yellow-400 via-amber-300 to-yellow-500 shadow-yellow-500/40',
    description: 'Finished 1st place in the weekly voting cycle.'
  },
  {
    id: 'weekly_champ_2nd',
    name: 'Weekly Runner-Up',
    category: 'weekly',
    rarity: 'Epic',
    icon: '🥈',
    color: 'from-slate-300 via-slate-100 to-slate-400 shadow-slate-300/40',
    description: 'Finished 2nd place in the weekly voting cycle.'
  },
  {
    id: 'weekly_champ_3rd',
    name: 'Weekly Third Place',
    category: 'weekly',
    rarity: 'Rare',
    icon: '🥉',
    color: 'from-orange-500 via-orange-300 to-orange-600 shadow-orange-500/30',
    description: 'Finished 3rd place in the weekly voting cycle.'
  },
  // Special Medals
  {
    id: 'rising_star',
    name: 'Rising Star',
    category: 'special',
    rarity: 'Rare',
    icon: '⭐',
    color: 'from-green-400 via-emerald-300 to-teal-500 shadow-green-500/35',
    description: 'Jumped up more than 5 ranks on the leaderboard in a single week.'
  },
  {
    id: 'most_popular',
    name: 'Most Popular',
    category: 'special',
    rarity: 'Rare',
    icon: '🔥',
    color: 'from-red-500 via-orange-400 to-yellow-500 shadow-red-500/35',
    description: 'Earned at least 5 weekly votes within the first 12 hours of reset.'
  },
  {
    id: 'class_legend',
    name: 'Class Legend',
    category: 'special',
    rarity: 'Epic',
    icon: '🌟',
    color: 'from-blue-600 via-cyan-400 to-blue-500 shadow-blue-500/40',
    description: 'Permanently earned a spot in the top 5 all-time leaderboard ranks.'
  },
  {
    id: 'ai_favorite',
    name: 'AI Favorite',
    category: 'special',
    rarity: 'Epic',
    icon: '🤖',
    color: 'from-indigo-600 via-purple-400 to-pink-500 shadow-indigo-500/45',
    description: 'Highlighted by the Advanced AI Analytics Engine as the candidate of the week.'
  },
  {
    id: 'top10_elite',
    name: 'Top 10 Elite',
    category: 'special',
    rarity: 'Rare',
    icon: '⚡',
    color: 'from-teal-400 via-cyan-300 to-emerald-500 shadow-teal-400/35',
    description: 'Successfully finished the weekly run in the top 10 positions.'
  }
];

export interface AIAnalysisReport {
  weekNumber: number;
  reportDate: string;
  summary: string;
  trends: string[];
  predictions: string[];
  risingStars: string[];
  recommendations: string[];
  statsInsight: string;
}
