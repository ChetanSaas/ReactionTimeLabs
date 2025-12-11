import { User, Score, Timeframe, AdminUser, SiteContent, AnalyticsEvent, SystemLog } from '../types';
import { supabase } from './supabase';

const USERS_KEY = 'rtl_users_db';
const CURRENT_USER_KEY = 'rtl_session';
const SCORES_KEY = 'rtl_scores_db';
const ADMIN_KEY = 'rtl_admin_db';
const ADMIN_SESSION_KEY = 'rtl_admin_token'; 
const CONTENT_KEY = 'rtl_content_db';
const ANALYTICS_KEY = 'rtl_analytics_db';
const LOGS_KEY = 'rtl_logs_db';

// --- Security: Salt & Sanitize ---
const APP_SALT = "RTL_SECURE_SALT_v1_992834"; 

const sanitizeInput = (str: string): string => {
    return str ? str.replace(/[<>]/g, '').trim().slice(0, 100) : '';
};

// Helper to safely parse JSON without crashing
const safeParse = <T>(json: string | null, fallback: T): T => {
    if (!json) return fallback;
    try {
        return JSON.parse(json);
    } catch (e) {
        return fallback;
    }
};

export const sha256 = async (message: string): Promise<string> => {
    const salted = `${message}${APP_SALT}`;
    const msgBuffer = new TextEncoder().encode(salted);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

const DEFAULT_CONTENT: SiteContent = {
    privacy: "At Reaction Time Labs, we prioritize your privacy.",
    tos: "By using Reaction Time Labs, you agree to use the platform for fair competition.",
    contact: "Email: support@reactiontimelabs.com",
    security: "We implement various security measures including SHA-256 hashing."
};

export const GAME_STATS: Record<string, { avg: number; top1: number; f1: number }> = {
  'color-change': { avg: 275, top1: 170, f1: 160 },
  'number-flash': { avg: 450, top1: 300, f1: 250 },
  'circle-tap': { avg: 350, top1: 220, f1: 190 }, 
  'stroop': { avg: 650, top1: 450, f1: 380 }, 
  'moving-dot': { avg: 450, top1: 280, f1: 220 }, 
  'arrow': { avg: 450, top1: 320, f1: 280 },
  'grid': { avg: 400, top1: 250, f1: 210 }, 
  'disappear': { avg: 380, top1: 240, f1: 200 },
  'left-right': { avg: 420, top1: 280, f1: 230 },
  'color-grid': { avg: 600, top1: 400, f1: 320 }, 
  'number-word': { avg: 550, top1: 350, f1: 300 }, 
  'aim-trainer': { avg: 500, top1: 300, f1: 250 }, 
};

const useCloud = !!supabase;

export const api = {
  
  register: async (userId: string, email: string, password: string): Promise<User> => {
    const safeId = sanitizeInput(userId);
    const safeEmail = sanitizeInput(email);
    
    if (safeId.length < 3) throw new Error("Username must be at least 3 characters.");
    if (password.length < 6) throw new Error("Password must be at least 6 characters.");

    const passwordHash = await sha256(password);
    
    const newUser: User = { 
        id: safeId, 
        username: safeId, 
        email: safeEmail, 
        status: 'ACTIVE',
        createdAt: Date.now(),
        deviceInfo: navigator.userAgent
    };

    if (useCloud) {
        const { data: existing } = await supabase!.from('users').select('id').or(`id.eq.${safeId},email.eq.${safeEmail}`);
        if (existing && existing.length > 0) throw new Error("User ID or Email already exists");

        const { error } = await supabase!.from('users').insert([{ ...newUser, password_hash: passwordHash }]);
        if (error) throw new Error(error.message);
    } else {
        const db = safeParse(localStorage.getItem(USERS_KEY), {});
        if (Object.values(db).some((u: any) => u.email === safeEmail || u.id === safeId)) {
          throw new Error("User ID or Email already exists");
        }
        (newUser as any).password = passwordHash;
        db[safeId] = newUser;
        localStorage.setItem(USERS_KEY, JSON.stringify(db));
    }
    
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(newUser));
    api.logSystem('INFO', `New user registered: ${safeId}`);
    return newUser;
  },

  login: async (identifier: string, password: string): Promise<User> => {
    const safeId = sanitizeInput(identifier);
    const hash = await sha256(password);
    let user: User | null = null;

    if (useCloud) {
        const { data, error } = await supabase!
            .from('users')
            .select('*')
            .or(`id.eq.${safeId},email.eq.${safeId}`)
            .eq('password_hash', hash)
            .single();
            
        if (error || !data) {
            api.logSystem('WARN', `Failed login attempt for: ${safeId}`);
            throw new Error("Invalid credentials");
        }
        user = { ...data, password_hash: undefined } as User;
    } else {
        const db = safeParse(localStorage.getItem(USERS_KEY), {});
        const found = Object.values(db).find((u: any) => 
          (u.email === safeId || u.id === safeId) && u.password === hash
        );
        if (!found) {
            api.logSystem('WARN', `Failed login attempt for: ${safeId}`);
            throw new Error("Invalid credentials");
        }
        user = { ...(found as any), password: undefined } as User;
    }

    if (user.status === 'SUSPENDED') throw new Error("Account suspended.");
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
    api.logSystem('INFO', `User logged in: ${user.username}`);
    return user;
  },

  updateUser: async (updatedData: Partial<User>): Promise<User> => {
    const currentUser = api.getCurrentUser();
    if (!currentUser) throw new Error("Not authenticated");
    if (updatedData.username) updatedData.username = sanitizeInput(updatedData.username);

    if (useCloud) {
        const { error } = await supabase!.from('users').update(updatedData).eq('id', currentUser.id);
        if (error) throw new Error("Update failed");
    } else {
        const db = safeParse(localStorage.getItem(USERS_KEY), {});
        if (!db[currentUser.id]) throw new Error("User not found");
        db[currentUser.id] = { ...db[currentUser.id], ...updatedData };
        localStorage.setItem(USERS_KEY, JSON.stringify(db));
    }

    const newUser = { ...currentUser, ...updatedData };
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(newUser));
    return newUser;
  },

  resetPassword: async (email: string): Promise<void> => {
    api.logSystem('INFO', `Password reset requested for: ${email}`);
    return; // Simulating success instantly
  },

  getCurrentUser: (): User | null => {
    return safeParse(localStorage.getItem(CURRENT_USER_KEY), null);
  },

  logout: () => {
    localStorage.removeItem(CURRENT_USER_KEY);
  },

  saveScore: async (gameId: string, avgScore: number, rounds: number[]) => {
    if (avgScore < 100) return; 

    const user = api.getCurrentUser();
    const newScore: Score = {
      gameId,
      score: avgScore,
      rounds, 
      timestamp: Date.now(),
      user: user ? user.username : 'Guest',
      avatar: user?.avatar,
      device: /Mobi|Android/i.test(navigator.userAgent) ? 'Mobile' : 'Desktop',
      valid: true
    };

    if (useCloud) {
        supabase!.from('scores').insert([{
            game_id: gameId,
            score: avgScore,
            rounds: rounds,
            timestamp: Date.now(),
            user: user ? user.username : 'Guest',
            avatar: user?.avatar,
            device: newScore.device,
            valid: true
        }]).then(() => {});
    } else {
        const allScores = safeParse(localStorage.getItem(SCORES_KEY), []);
        if (allScores.length > 500) allScores.shift();
        allScores.push(newScore);
        localStorage.setItem(SCORES_KEY, JSON.stringify(allScores));
    }
    
    // Log analytics on score save (Game Complete)
    api.logAnalytics('GAME_COMPLETE', { gameId, score: avgScore, user: user ? user.id : 'guest' });
  },

  getLeaderboard: async (gameId: string, timeframe: Timeframe): Promise<any[]> => {
    const now = Date.now();
    let msToSubtract = 0;
    if (timeframe !== 'ALL') {
         const msMap: any = { '1M': 30*24*60*60*1000, '3M': 90*24*60*60*1000, '6M': 180*24*60*60*1000, '1Y': 365*24*60*60*1000 };
         msToSubtract = msMap[timeframe] || 0;
    }
    const cutoff = now - msToSubtract;

    if (useCloud) {
        let query = supabase!
            .from('scores')
            .select('*')
            .eq('game_id', gameId)
            .eq('valid', true)
            .order('score', { ascending: true })
            .limit(100);

        if (timeframe !== 'ALL') query = query.gte('timestamp', cutoff);

        const { data } = await query;
        if (!data) return [];
        
        // Deduplicate best score per user
        const bests: Record<string, any> = {};
        data.forEach((s: any) => {
             if (!bests[s.user] || s.score < bests[s.user].score) bests[s.user] = s;
        });
        
        return Object.values(bests)
            .sort((a: any, b: any) => a.score - b.score)
            .map((s: any) => ({
                user: s.user,
                score: Number(s.score),
                date: new Date(Number(s.timestamp)).toLocaleDateString(),
                avatar: s.avatar,
                valid: true
            }))
            .slice(0, 50);

    } else {
        const allScores = safeParse(localStorage.getItem(SCORES_KEY), []);
        let filtered = allScores.filter((s: Score) => s.gameId === gameId && s.valid !== false);
        if (timeframe !== 'ALL') filtered = filtered.filter((s: Score) => s.timestamp >= cutoff);

        const bests: Record<string, any> = {};
        filtered.forEach((s: Score) => {
            if (!bests[s.user] || s.score < bests[s.user].score) bests[s.user] = s;
        });

        return Object.values(bests)
            .map((s: any) => ({ 
                user: s.user, 
                score: s.score, 
                date: new Date(s.timestamp).toLocaleDateString(), 
                avatar: s.avatar, 
                valid: true 
            }))
            .sort((a: any, b: any) => a.score - b.score)
            .slice(0, 50);
    }
  },

  getGlobalBest: async (gameId: string): Promise<{ user: string, score: number } | null> => {
      if (useCloud) {
          const { data } = await supabase!.from('scores').select('user, score').eq('game_id', gameId).eq('valid', true).order('score', { ascending: true }).limit(1).single();
          return data ? { user: data.user, score: data.score } : null;
      }
      const allScores = safeParse(localStorage.getItem(SCORES_KEY), []);
      const filtered = allScores.filter((s: Score) => s.gameId === gameId && s.valid !== false);
      if (filtered.length === 0) return null;
      const best = filtered.reduce((prev: Score, curr: Score) => prev.score < curr.score ? prev : curr);
      return { user: best.user, score: best.score };
  },

  getUserBest: async (gameId: string): Promise<number | null> => {
      const user = api.getCurrentUser();
      if (!user) return null;

      if (useCloud) {
          const { data } = await supabase!.from('scores').select('score').eq('game_id', gameId).eq('user', user.username).eq('valid', true).order('score', { ascending: true }).limit(1).single();
          return data ? data.score : null;
      }

      const allScores = safeParse(localStorage.getItem(SCORES_KEY), []);
      const userScores = allScores
        .filter((s: any) => s.user === user.username && s.gameId === gameId)
        .map((s: any) => s.score);
      if (userScores.length === 0) return null;
      return Math.min(...userScores);
  },

  initAdmin: async () => {
      if (useCloud) return; 
      const adminRaw = localStorage.getItem(ADMIN_KEY);
      if (!adminRaw) {
          const hash = await sha256('Kritika@9141');
          localStorage.setItem(ADMIN_KEY, JSON.stringify({
              id: 'Chunchunmaru9141', username: 'Administrator', email: 'chuchu9141@gmail.com', passwordHash: hash
          }));
      }
  },

  adminLogin: async (id: string, pass: string): Promise<boolean> => {
      const hash = await sha256(pass);
      if (useCloud) {
          const { data } = await supabase!.from('admin_config').select('*').eq('admin_id', id).eq('password_hash', hash).single();
          if (data) {
              const token = await sha256(`session-${Date.now()}`);
              localStorage.setItem(ADMIN_SESSION_KEY, token);
              api.logSystem('INFO', 'Admin logged in via Cloud');
              return true;
          }
      } else {
          await api.initAdmin();
          const admin = safeParse<any>(localStorage.getItem(ADMIN_KEY), {});
          if (admin.id === id && admin.passwordHash === hash) {
              localStorage.setItem(ADMIN_SESSION_KEY, 'local-token');
              api.logSystem('INFO', 'Admin logged in via LocalStorage');
              return true;
          }
      }
      api.logSystem('WARN', `Failed admin login attempt: ${id}`);
      return false;
  },

  isAdminLoggedIn: () => !!localStorage.getItem(ADMIN_SESSION_KEY),
  adminLogout: () => {
      api.logSystem('INFO', 'Admin logged out');
      localStorage.removeItem(ADMIN_SESSION_KEY);
  },

  getAllUsers: async (): Promise<User[]> => {
      if (useCloud) {
          const { data, error } = await supabase!.from('users').select('*').order('createdAt', { ascending: false });
          if (error) return [];
          return data as User[];
      } 
      return Object.values(safeParse(localStorage.getItem(USERS_KEY), {}));
  },

  getAllScores: async (): Promise<Score[]> => {
      if (useCloud) {
          const { data, error } = await supabase!.from('scores').select('*').order('timestamp', { ascending: false }).limit(2000);
          if (error) return [];
          return data as Score[];
      } 
      return safeParse(localStorage.getItem(SCORES_KEY), []);
  },

  suspendUser: async (userId: string) => {
      if (useCloud) {
          const { data } = await supabase!.from('users').select('status').eq('id', userId).single();
          if(data) {
             const newStatus = data.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
             await supabase!.from('users').update({status: newStatus}).eq('id', userId);
             api.logSystem('WARN', `User ${userId} status changed to ${newStatus}`);
          }
      } else {
          const db = safeParse(localStorage.getItem(USERS_KEY), {});
          if (db[userId]) {
              db[userId].status = db[userId].status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
              localStorage.setItem(USERS_KEY, JSON.stringify(db));
              api.logSystem('WARN', `User ${userId} status changed to ${db[userId].status}`);
          }
      }
  },

  getContent: (): SiteContent => {
      return safeParse(localStorage.getItem(CONTENT_KEY), DEFAULT_CONTENT);
  },
  
  updateContent: (content: SiteContent) => {
      localStorage.setItem(CONTENT_KEY, JSON.stringify(content));
      api.logSystem('INFO', 'Site content updated');
  },

  // --- ANALYTICS & LOGGING IMPLEMENTATION ---

  logAnalytics: async (type: string, data: any = {}) => {
      const event: AnalyticsEvent = {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          type: type as any,
          data,
          device: {
              userAgent: navigator.userAgent,
              screenSize: `${window.innerWidth}x${window.innerHeight}`,
              platform: navigator.platform,
              language: navigator.language
          }
      };

      if (useCloud) {
          // Fire and forget to avoid blocking UI
          supabase!.from('analytics').insert([{
              timestamp: event.timestamp,
              type: event.type,
              data: event.data,
              device: event.device, // Supabase handles jsonb
              country: 'Unknown'
          }]).then(({ error }) => { if(error) console.error("Analytics Error", error); });
      } else {
          const logs = safeParse(localStorage.getItem(ANALYTICS_KEY), []);
          if(logs.length > 500) logs.shift();
          logs.push(event);
          localStorage.setItem(ANALYTICS_KEY, JSON.stringify(logs));
      }
  },

  logSystem: async (level: 'INFO' | 'WARN' | 'ERROR', message: string, metadata: any = {}) => {
      const logEntry: SystemLog = {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          level,
          message
      };

      if (useCloud) {
           supabase!.from('system_logs').insert([{
               timestamp: logEntry.timestamp,
               level: logEntry.level,
               message: logEntry.message,
               metadata: metadata
           }]).then(({ error }) => { if(error) console.error("Log Error", error); });
      } else {
          const logs = safeParse(localStorage.getItem(LOGS_KEY), []);
          if(logs.length > 200) logs.shift();
          logs.push(logEntry);
          localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
      }
  },

  getAnalytics: async (): Promise<AnalyticsEvent[]> => {
      if (useCloud) {
          const { data } = await supabase!.from('analytics').select('*').order('timestamp', { ascending: false }).limit(500);
          return (data || []) as AnalyticsEvent[];
      }
      return safeParse(localStorage.getItem(ANALYTICS_KEY), []);
  },

  getLogs: async (): Promise<SystemLog[]> => {
      if (useCloud) {
          // Fetch from 'system_logs' table in Supabase
          const { data } = await supabase!.from('system_logs').select('*').order('timestamp', { ascending: false }).limit(200);
          return (data || []) as SystemLog[];
      }
      return safeParse(localStorage.getItem(LOGS_KEY), []);
  },
  
  clearSystemData: (type: 'LOGS' | 'ANALYTICS' | 'SCORES') => {
      if (type === 'LOGS') localStorage.removeItem(LOGS_KEY);
      if (type === 'ANALYTICS') localStorage.removeItem(ANALYTICS_KEY);
      if (type === 'SCORES') localStorage.removeItem(SCORES_KEY);
  }
};