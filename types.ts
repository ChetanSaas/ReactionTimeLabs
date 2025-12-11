import React from 'react';

export interface User {
  id: string;
  username: string;
  email: string;
  avatar?: string; // Base64 string
  createdAt?: number;
  status: 'ACTIVE' | 'SUSPENDED';
  deviceInfo?: string;
}

export interface Score {
  gameId: string;
  score: number; // Average score
  rounds: number[]; // Individual round scores
  timestamp: number;
  user: string;
  avatar?: string; // Snapshot of avatar at time of score
  mode?: 'STANDARD' | 'MARATHON';
  device?: string; // e.g. "Mobile - Chrome"
  valid: boolean; // For bot detection
}

export interface GameDef {
  id: string;
  title: string;
  description: string;
  path: string;
  icon: React.ReactNode;
}

export enum GameState {
  INTRO = 'INTRO',         // Game description screen
  COUNTDOWN = 'COUNTDOWN', // 3..2..1 before round
  READY = 'READY',         // Waiting for stimulus (random delay)
  ACTIVE = 'ACTIVE',       // Stimulus visible, measuring time
  ROUND_RESULT = 'ROUND_RESULT', // Brief success/fail msg between rounds
  FINISHED = 'FINISHED',   // Final summary
  EARLY = 'EARLY'          // Tapped too early (internal state tracking)
}

export type Timeframe = 'ALL' | '1M' | '3M' | '6M' | '1Y';

export interface MarathonResult {
  gameId: string;
  avgScore: number;
  rounds: number[];
}

// --- Admin & Analytics Types ---

export interface AdminUser {
    id: string;
    username: string;
    passwordHash: string; // SHA-256
    email: string;
}

export interface AnalyticsEvent {
    id: string;
    timestamp: number;
    type: 'PAGE_VIEW' | 'GAME_START' | 'GAME_COMPLETE' | 'ERROR';
    data: any;
    device: {
        userAgent: string;
        screenSize: string;
        platform: string;
        language: string;
    };
    country?: string; // Simulated
}

export interface SiteContent {
    privacy: string;
    tos: string;
    contact: string;
    security: string;
}

export interface SystemLog {
    id: string;
    timestamp: number;
    level: 'INFO' | 'WARN' | 'ERROR' | 'SECURITY';
    message: string;
}
