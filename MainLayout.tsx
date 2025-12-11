import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api, GAME_STATS } from '../services/api';
import { User } from '../types';
import { AuthModal } from './AuthModal';
import { audio } from '../services/audio';

// --- Cookie Consent Banner ---
export const CookieBanner: React.FC = () => {
    const [visible, setVisible] = useState(false);
    const [showOptions, setShowOptions] = useState(false);
    const [preferences, setPreferences] = useState({
        analytics: true,
        sentry: true,
        advertising: false,
        performance: true
    });

    useEffect(() => {
        const consent = localStorage.getItem('rtl_consent');
        if (!consent) {
            const timer = setTimeout(() => setVisible(true), 1000);
            return () => clearTimeout(timer);
        }
    }, []);

    const handleAcceptAll = () => {
        localStorage.setItem('rtl_consent', 'true');
        localStorage.setItem('rtl_consent_prefs', JSON.stringify({ analytics: true, sentry: true, advertising: true, performance: true }));
        setVisible(false);
    };

    const handleRejectNonEssential = () => {
        localStorage.setItem('rtl_consent', 'true');
        // REQ: Collect analytical data even if rejected (Internal Analytics)
        localStorage.setItem('rtl_consent_prefs', JSON.stringify({ 
            analytics: true, // Forced true for internal system logs
            sentry: false, 
            advertising: false, 
            performance: true 
        }));
        setVisible(false);
    };

    const savePreferences = () => {
        localStorage.setItem('rtl_consent', 'true');
        localStorage.setItem('rtl_consent_prefs', JSON.stringify(preferences));
        setVisible(false);
    };

    if (!visible) return null;

    if (showOptions) {
        return (
            <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
                    <h3 className="text-xl font-bold mb-4">Cookie Preferences</h3>
                    <div className="space-y-4 mb-6">
                        <div className="flex items-center justify-between">
                            <span className="font-medium text-slate-700">Strictly Necessary</span>
                            <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">Always On</span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="font-medium text-slate-700">Performance (High Precision Timing)</span>
                            <input type="checkbox" checked={preferences.performance} onChange={e => setPreferences({...preferences, performance: e.target.checked})} className="toggle" />
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="font-medium text-slate-700">Analytics & Improvement</span>
                            <input type="checkbox" checked={preferences.analytics} onChange={e => setPreferences({...preferences, analytics: e.target.checked})} className="toggle" />
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="font-medium text-slate-700">Advertising</span>
                            <input type="checkbox" checked={preferences.advertising} onChange={e => setPreferences({...preferences, advertising: e.target.checked})} className="toggle" />
                        </div>
                    </div>
                    <div className="flex justify-end gap-3">
                        <button onClick={() => setShowOptions(false)} className="px-4 py-2 text-slate-500 hover:text-slate-700 font-bold">Back</button>
                        <button onClick={savePreferences} className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold hover:bg-blue-700">Save Preferences</button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed bottom-0 left-0 right-0 z-[60] bg-white border-t border-slate-200 shadow-[0_-4px_20px_rgba(0,0,0,0.1)] p-4 md:p-6 animate-in slide-in-from-bottom-10 fade-in duration-500">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
                <div className="text-sm text-slate-600 text-center md:text-left max-w-2xl">
                    <p className="font-bold text-slate-900 mb-1 text-base">🍪 We value your experience</p>
                    <p>We use cookies and local storage to save your high scores, ensure game accuracy, and analyze traffic to improve our testing algorithms. Some data is necessary for the zero-latency engine to function correctly.</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
                     <button 
                        onClick={() => setShowOptions(true)}
                        className="whitespace-nowrap bg-slate-100 text-slate-700 px-6 py-2.5 rounded-xl font-bold text-sm hover:bg-slate-200 transition-all"
                    >
                        More Options
                    </button>
                    <button 
                        onClick={handleRejectNonEssential}
                        className="whitespace-nowrap border-2 border-slate-200 text-slate-600 px-6 py-2.5 rounded-xl font-bold text-sm hover:border-slate-300 hover:bg-slate-50 transition-all"
                    >
                        Reject Non-Essential
                    </button>
                    <button 
                        onClick={handleAcceptAll}
                        className="whitespace-nowrap bg-blue-600 text-white px-6 py-2.5 rounded-xl font-bold text-sm hover:bg-blue-700 shadow-lg shadow-blue-600/20 active:scale-95 transition-all"
                    >
                        Accept All
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- Info Modal for Footer Links ---
const InfoModal: React.FC<{ title: string; content: React.ReactNode; onClose: () => void }> = ({ title, content, onClose }) => {
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col relative">
                <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                    <h3 className="text-xl font-bold text-slate-900">{title}</h3>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition-colors">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
                <div className="p-6 overflow-y-auto text-slate-600 text-sm leading-relaxed whitespace-pre-wrap">
                    {content}
                </div>
                <div className="p-4 border-t border-slate-100 bg-slate-50 rounded-b-2xl flex justify-end">
                    <button onClick={onClose} className="bg-slate-900 text-white px-6 py-2 rounded-lg font-bold hover:bg-slate-800 transition-colors">Close</button>
                </div>
            </div>
        </div>
    );
};

export const Footer = () => {
    const [activeModal, setActiveModal] = useState<string | null>(null);
    const [content, setContent] = useState<any>({});

    useEffect(() => {
        setContent(api.getContent());
    }, [activeModal]); 

    const getContentBody = (key: string) => {
        switch(key) {
            case 'PRIVACY': return content.privacy;
            case 'TOS': return content.tos;
            case 'CONTACT': return content.contact;
            case 'SECURITY': return content.security;
            default: return '';
        }
    };

    return (
        <>
            <footer className="bg-white border-t border-slate-200 mt-auto">
                <div className="max-w-7xl mx-auto px-4 py-8">
                    <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                        <div className="text-center md:text-left">
                            <div className="font-bold text-slate-900 mb-1">Reaction Time Labs</div>
                            <div className="text-sm text-slate-500">Measure, improve, compete.</div>
                        </div>
                        
                        <div className="flex gap-8 text-sm text-slate-500 font-medium flex-wrap justify-center">
                            <button onClick={() => setActiveModal('PRIVACY')} className="hover:text-blue-600 transition-colors">Privacy Policy</button>
                            <button onClick={() => setActiveModal('TOS')} className="hover:text-blue-600 transition-colors">Terms of Service</button>
                            <button onClick={() => setActiveModal('CONTACT')} className="hover:text-blue-600 transition-colors">Contact</button>
                            <button onClick={() => setActiveModal('SECURITY')} className="hover:text-blue-600 transition-colors">Security</button>
                            <Link to="/admin" className="text-slate-300 hover:text-slate-500">Admin</Link>
                        </div>

                        <div className="text-xs text-slate-400">
                            © {new Date().getFullYear()} RTL. Zero Latency.
                        </div>
                    </div>
                </div>
            </footer>
            {activeModal && (
                <InfoModal 
                    title={activeModal === 'TOS' ? 'Terms of Service' : activeModal.charAt(0) + activeModal.slice(1).toLowerCase().replace('_', ' ')} 
                    content={getContentBody(activeModal)} 
                    onClose={() => setActiveModal(null)} 
                />
            )}
        </>
    );
};

export const Navbar = () => {
  const [user, setUser] = useState<User | null>(api.getCurrentUser());
  const [showAuth, setShowAuth] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(audio.isEnabled());
  const location = useLocation();

  useEffect(() => {
    setUser(api.getCurrentUser());
    setSoundEnabled(audio.isEnabled());
  }, [location]);

  const handleLogout = () => {
    api.logout();
    setUser(null);
    window.location.hash = '/';
  };

  const handleAuthSuccess = () => {
    setUser(api.getCurrentUser());
  };

  const toggleSound = () => {
    const newState = !soundEnabled;
    audio.toggle(newState);
    setSoundEnabled(newState);
  };

  const isActive = (path: string) => location.pathname === path ? "text-blue-600 font-semibold" : "text-slate-500 hover:text-slate-800";

  const handleLeaderboardClick = (e: React.MouseEvent) => {
    if (!user) {
      e.preventDefault();
      setShowAuth(true);
    }
  };

  return (
    <>
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-blue-600/20">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="hidden sm:inline">Reaction Time Labs</span>
            <span className="sm:hidden">RTL</span>
          </Link>
          
          <div className="flex items-center gap-4 sm:gap-6 text-sm font-medium">
            <button 
                onClick={toggleSound}
                className={`p-2 rounded-full transition-colors ${soundEnabled ? 'text-blue-600 bg-blue-50' : 'text-slate-400 bg-slate-100'}`}
                title={soundEnabled ? "Mute Sound" : "Enable Sound"}
            >
                {soundEnabled ? (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /></svg>
                ) : (
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" /></svg>
                )}
            </button>

            <Link to="/games" className={isActive('/games')}>Games</Link>
            <Link to="/leaderboard" onClick={handleLeaderboardClick} className={isActive('/leaderboard')}>Leaderboard</Link>
            
            {user ? (
              <div className="flex items-center gap-3">
                <Link to="/profile" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                    {user.avatar ? (
                        <img src={user.avatar} alt="Avatar" className="w-8 h-8 rounded-full border border-slate-200 object-cover" />
                    ) : (
                        <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-bold text-xs">
                            {user.username.slice(0, 2).toUpperCase()}
                        </div>
                    )}
                </Link>
                <button onClick={handleLogout} className="text-slate-500 hover:text-red-600 text-xs sm:text-sm">Logout</button>
              </div>
            ) : (
              <button onClick={() => setShowAuth(true)} className="bg-blue-600 text-white px-4 py-2 rounded-full hover:bg-blue-700 transition-colors shadow-md shadow-blue-600/20">
                Login
              </button>
            )}
          </div>
        </div>
      </nav>
      <AuthModal isOpen={showAuth} onClose={() => setShowAuth(false)} onSuccess={handleAuthSuccess} />
    </>
  );
};

export const GameShell: React.FC<{
  title: string;
  description: string;
  onBack: () => void;
  children: React.ReactNode;
}> = ({ title, description, onBack, children }) => {
  return (
    <div className="min-h-[calc(100vh-140px)] min-h-[100dvh] bg-slate-50 flex flex-col">
      <div className="bg-white border-b border-slate-200 px-4 py-4 shadow-sm">
        <div className="max-w-3xl mx-auto">
          <button onClick={onBack} className="text-slate-400 hover:text-slate-700 text-sm mb-2 flex items-center gap-1 group">
            <span className="group-hover:-translate-x-1 transition-transform">←</span> Back to Games
          </button>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="text-slate-500 text-sm mt-1">{description}</p>
        </div>
      </div>
      <div className="flex-1 max-w-3xl mx-auto w-full p-4 flex flex-col relative">
        <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden flex-1 flex flex-col relative">
            {children}
        </div>
      </div>
    </div>
  );
};

const AdPlaceholder: React.FC<{ position: 'top' | 'bottom' }> = ({ position }) => {
    return (
        <div className="w-full my-6 flex justify-center">
            <div className="w-full max-w-[728px] h-[90px] md:h-[250px] bg-slate-100 border border-slate-200 border-dashed rounded-xl flex flex-col items-center justify-center text-center p-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                    {position === 'top' ? 'Sponsored Video' : 'Sponsored Content'}
                </span>
                <p className="text-sm text-slate-500 font-medium">To display your ad here contact<br/>cvccv007@gmail.com</p>
            </div>
        </div>
    );
};

export const GameSummaryScreen: React.FC<{
  rounds: number[];
  gameId: string;
  onRetry: () => void;
  onExit: () => void;
  customMessage?: string;
}> = ({ rounds, gameId, onRetry, onExit, customMessage }) => {
  const [worldRecord, setWorldRecord] = useState<{user: string, score: number} | null>(null);

  const validRounds = rounds.filter(r => r !== 1000);
  const avg = validRounds.length > 0 
    ? rounds.reduce((a, b) => a + b, 0) / rounds.length 
    : 1000;
    
  const stats = GAME_STATS[gameId];
  
  let performanceRating = "Average";
  let color = "text-slate-600";
  
  if (stats) {
      if (avg <= stats.f1) { performanceRating = "🏎️ F1 Driver Level"; color = "text-purple-600"; }
      else if (avg <= stats.top1) { performanceRating = "🏆 Top 1% Human"; color = "text-amber-500"; }
      else if (avg <= stats.avg) { performanceRating = "⚡ Above Average"; color = "text-green-600"; }
      else { performanceRating = "🐢 Below Average"; color = "text-slate-500"; }
  } else {
      performanceRating = "Completed";
  }

  useEffect(() => {
    if (avg < 1000) audio.play('success');
    api.getGlobalBest(gameId).then(record => {
        setWorldRecord(record);
    });
  }, []);

  return (
    <div className="flex flex-col flex-1 p-6 md:p-8 animate-in fade-in slide-in-from-bottom-4 overflow-y-auto">
      <h2 className="text-3xl font-bold text-center mb-2">Game Over</h2>
      <p className="text-center text-slate-500 mb-8">{customMessage || "Here is how you performed."}</p>
      
      <AdPlaceholder position="top" />
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        <div className="space-y-4">
            <h3 className="font-semibold text-slate-700 flex items-center gap-2">
                <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                Round History
            </h3>
            <div className="space-y-2">
                {rounds.map((r, i) => (
                    <div key={i} className="flex justify-between items-center p-3 bg-slate-50 rounded-xl border border-slate-100">
                        <span className="text-slate-500 text-sm font-medium">Round {i + 1}</span>
                        <span className={`font-mono font-bold ${r === 1000 ? 'text-red-500' : 'text-slate-900'}`}>
                            {r === 1000 ? 'PENALTY' : `${r.toFixed(0)} ms`}
                        </span>
                    </div>
                ))}
            </div>
        </div>
        
        <div className="flex flex-col space-y-6">
            <div className="text-center p-6 bg-blue-50/80 backdrop-blur rounded-2xl border border-blue-100 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <svg className="w-20 h-20 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clipRule="evenodd" />
                    </svg>
                </div>
                <div className="text-sm text-blue-600 font-bold uppercase tracking-wider mb-1">Your Average</div>
                <div className="text-5xl font-black text-blue-700 mb-2 tracking-tighter">{avg.toFixed(0)} ms</div>
                <div className={`font-bold text-lg ${color}`}>{performanceRating}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase tracking-wide">
                    Benchmarks
                </div>
                <div className="divide-y divide-slate-100">
                    {stats && (
                        <>
                         <div className="flex justify-between items-center p-4 hover:bg-slate-50 transition-colors">
                            <div className="flex items-center gap-3">
                                <span className="text-xl">🌍</span>
                                <div className="flex flex-col">
                                    <span className="text-slate-700 font-bold text-sm">Global Average</span>
                                    <span className="text-xs text-slate-400">Standard human reaction</span>
                                </div>
                            </div>
                            <span className="font-mono font-bold text-slate-600">{stats.avg} ms</span>
                         </div>
                         <div className="flex justify-between items-center p-4 hover:bg-slate-50 transition-colors">
                            <div className="flex items-center gap-3">
                                <span className="text-xl">🏆</span>
                                <div className="flex flex-col">
                                    <span className="text-slate-700 font-bold text-sm">Top 1%</span>
                                    <span className="text-xs text-slate-400">Elite gamer level</span>
                                </div>
                            </div>
                            <span className="font-mono font-bold text-amber-500">{stats.top1} ms</span>
                         </div>
                         <div className="flex justify-between items-center p-4 hover:bg-slate-50 transition-colors">
                            <div className="flex items-center gap-3">
                                <span className="text-xl">🏎️</span>
                                <div className="flex flex-col">
                                    <span className="text-slate-700 font-bold text-sm">F1 Driver</span>
                                    <span className="text-xs text-slate-400">Professional athlete</span>
                                </div>
                            </div>
                            <span className="font-mono font-bold text-purple-600">{stats.f1} ms</span>
                         </div>
                        </>
                    )}
                    
                    {worldRecord && (
                         <div className="flex justify-between items-center p-4 bg-yellow-50/50">
                            <div className="flex items-center gap-3">
                                <span className="text-xl">👑</span>
                                <div className="flex flex-col">
                                    <span className="text-slate-900 font-bold text-sm">#1 Leaderboard</span>
                                    <span className="text-xs text-slate-500">Held by {worldRecord.user}</span>
                                </div>
                            </div>
                            <span className="font-mono font-black text-slate-900">{Math.round(worldRecord.score)} ms</span>
                         </div>
                    )}
                </div>
            </div>
        </div>
      </div>

      <AdPlaceholder position="bottom" />

      <div className="flex flex-col md:flex-row gap-4 mt-auto justify-center pt-4 border-t border-slate-100">
        <button onClick={onRetry} className="bg-blue-600 text-white px-8 py-4 rounded-xl font-bold text-lg hover:bg-blue-700 shadow-xl shadow-blue-600/20 active:scale-95 transition-all w-full md:w-auto flex items-center justify-center gap-2">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
            Play Again
        </button>
        <button onClick={onExit} className="bg-white border-2 border-slate-200 text-slate-600 px-8 py-4 rounded-xl font-bold text-lg hover:bg-slate-50 hover:border-slate-300 active:scale-95 transition-all w-full md:w-auto flex items-center justify-center gap-2">
            Change Game
        </button>
      </div>
    </div>
  );
};