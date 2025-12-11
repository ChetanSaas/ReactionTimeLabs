import React, { useState, Suspense, useEffect } from 'react';
import { HashRouter, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import { Navbar, GameShell, Footer, CookieBanner } from './components/MainLayout';
import { AdminPanel } from './admin/AdminPanel';
import { api } from './services/api';
import { GameDef, Timeframe } from './types';

// --- Lazy Load Games for Performance ---
const ColorChangeGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.ColorChangeGame })));
const NumberFlashGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.NumberFlashGame })));
const CircleTapGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.CircleTapGame })));
const StroopGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.StroopGame })));
const MovingDotGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.MovingDotGame })));
const ArrowGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.ArrowGame })));
const GridGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.GridGame })));
const DisappearingDotGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.DisappearingDotGame })));
const LeftRightGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.LeftRightGame })));
const RandomGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.RandomGame })));
const MarathonMode = React.lazy(() => import('./games/Games').then(module => ({ default: module.MarathonMode })));
const ColorGridGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.ColorGridGame })));
const NumberWordGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.NumberWordGame })));
const AimTrainerGame = React.lazy(() => import('./games/Games').then(module => ({ default: module.AimTrainerGame })));

// --- Configuration ---

const GAMES_LIST: GameDef[] = [
  { id: 'color', title: "Color Change", description: "Tap as soon as the screen turns green.", path: "/play/color", icon: "⚡" },
  { id: 'number', title: "Number Flash", description: "Memorize the number and tap it instantly.", path: "/play/number", icon: "🔢" },
  { id: 'circle', title: "Circle Tap", description: "Tap the circle as soon as it appears.", path: "/play/circle", icon: "🔵" },
  { id: 'stroop', title: "Stroop Test", description: "Tap the color of the ink, not the word.", path: "/play/stroop", icon: "🎨" },
  { id: 'color-grid', title: "Color Match", description: "Find the color matching the word.", path: "/play/color-grid", icon: "🌈" },
  { id: 'number-word', title: "Number Match", description: "Find the number matching the word.", path: "/play/number-word", icon: "#️⃣" },
  { id: 'moving', title: "Moving Dot", description: "Catch the moving dot as fast as possible.", path: "/play/moving", icon: "🏃" },
  { id: 'aim', title: "Aim Trainer", description: "Hit the targets accurately.", path: "/play/aim", icon: "🎯" },
  { id: 'arrow', title: "Arrow Keys", description: "Press the matching arrow key.", path: "/play/arrow", icon: "⬅️" },
  { id: 'grid', title: "Green Box", description: "Tap the box that lights up green.", path: "/play/grid", icon: "🟩" },
  { id: 'disappear', title: "Disappear Dot", description: "Tap it before it's gone!", path: "/play/disappear", icon: "👻" },
  { id: 'side', title: "Left or Right", description: "Tap the side indicated by the text.", path: "/play/side", icon: "⚖️" },
];

// --- Analytics Tracker ---
const PageTracker = () => {
    const location = useLocation();
    
    useEffect(() => {
        // Log page view on route change
        api.logAnalytics('PAGE_VIEW', { path: location.pathname });
    }, [location]);

    return null;
};

// --- Pages ---

const Landing = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-64px)] px-4 bg-slate-50">
      <div className="text-center max-w-2xl animate-in fade-in zoom-in duration-500">
        <h1 className="text-6xl font-black text-slate-900 mb-6 tracking-tight">
            Reaction Time <span className="text-blue-600">Labs</span>
        </h1>
        <p className="text-xl text-slate-600 mb-10 leading-relaxed">
            The ultimate platform to measure your cognitive speed. <br/>
            Test your reflexes with 12 calibrated micro-games used by esports athletes and F1 drivers.
        </p>
        <Link 
            to="/games"
            className="inline-block bg-blue-600 text-white px-10 py-5 rounded-2xl text-xl font-bold shadow-xl shadow-blue-600/30 hover:bg-blue-700 hover:scale-105 active:scale-95 transition-all"
        >
            Test Reaction Time
        </Link>
        <div className="mt-12 grid grid-cols-3 gap-8 text-slate-400">
            <div>
                <div className="text-2xl font-bold text-slate-800">12</div>
                <div className="text-sm font-medium">Unique Tests</div>
            </div>
            <div>
                <div className="text-2xl font-bold text-slate-800">0ms</div>
                <div className="text-sm font-medium">Input Delay</div>
            </div>
            <div>
                <div className="text-2xl font-bold text-slate-800">100%</div>
                <div className="text-sm font-medium">Accuracy</div>
            </div>
        </div>
      </div>
    </div>
  );
};

const GamesDashboard = () => {
  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <Link to="/play/random" className="relative overflow-hidden bg-gradient-to-br from-indigo-500 to-purple-600 text-white p-8 rounded-3xl shadow-lg hover:shadow-2xl transition-all hover:scale-[1.01] group">
                <div className="relative z-10">
                    <h3 className="text-2xl font-bold mb-2">🎲 Random Game</h3>
                    <p className="text-indigo-100">Let fate decide. Play one random test.</p>
                </div>
                <div className="absolute right-0 bottom-0 opacity-10 text-9xl transform translate-x-4 translate-y-4 group-hover:rotate-12 transition-transform">?</div>
            </Link>
            <Link to="/play/marathon" className="relative overflow-hidden bg-gradient-to-br from-blue-600 to-cyan-500 text-white p-8 rounded-3xl shadow-lg hover:shadow-2xl transition-all hover:scale-[1.01] group">
                <div className="relative z-10">
                    <h3 className="text-2xl font-bold mb-2">🔥 Marathon Mode</h3>
                    <p className="text-blue-100">3 Games. 3 Rounds each. One total score.</p>
                </div>
                <div className="absolute right-0 bottom-0 opacity-10 text-9xl transform translate-x-4 translate-y-4 group-hover:scale-110 transition-transform">⚡</div>
            </Link>
        </div>

      <h2 className="text-2xl font-bold text-slate-900 mb-6">Individual Tests</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {GAMES_LIST.map((game) => (
          <Link 
            key={game.id} 
            to={game.path}
            className="group bg-white p-6 rounded-3xl shadow-sm border border-slate-200 hover:shadow-xl hover:border-blue-200 transition-all duration-300 hover:-translate-y-1"
          >
            <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center text-2xl mb-4 group-hover:bg-blue-50 group-hover:scale-110 transition-all">
                {game.icon}
            </div>
            <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-2">{game.title}</h3>
            <p className="text-slate-500 text-sm leading-relaxed">{game.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
};

const Leaderboard = () => {
  const [leaders, setLeaders] = React.useState<any[]>([]);
  const [selectedGame, setSelectedGame] = React.useState(GAMES_LIST[0].id);
  const [timeframe, setTimeframe] = React.useState<Timeframe>('ALL');
  const user = api.getCurrentUser();

  React.useEffect(() => {
    // Map simplified ID to storage ID
    const mapId = {
      'color': 'color-change', 'number': 'number-flash', 'circle': 'circle-tap',
      'stroop': 'stroop', 'moving': 'moving-dot', 'aim': 'aim-trainer',
      'arrow': 'arrow', 'grid': 'grid', 'disappear': 'disappear', 'side': 'left-right',
      'color-grid': 'color-grid', 'number-word': 'number-word'
    }[selectedGame] || selectedGame;

    api.getLeaderboard(mapId, timeframe).then(setLeaders);
  }, [selectedGame, timeframe]);

  if (!user) {
    return <div className="p-20 text-center text-slate-500">Please log in to view the leaderboard.</div>;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <div className="flex flex-col md:flex-row justify-between items-end mb-8 gap-4">
        <div>
            <h1 className="text-3xl font-bold text-slate-900">Leaderboard</h1>
            <p className="text-slate-500">Compare your reflexes with the world's best.</p>
        </div>
        
        <div className="flex gap-4">
            <select 
                value={selectedGame} 
                onChange={(e) => setSelectedGame(e.target.value)}
                className="bg-white border border-slate-300 text-slate-700 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 outline-none"
            >
                {GAMES_LIST.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}
            </select>
            
            <select 
                value={timeframe} 
                onChange={(e) => setTimeframe(e.target.value as Timeframe)}
                className="bg-white border border-slate-300 text-slate-700 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 outline-none"
            >
                <option value="ALL">All Time</option>
                <option value="1M">This Month</option>
                <option value="3M">3 Months</option>
                <option value="6M">6 Months</option>
                <option value="1Y">Yearly</option>
            </select>
        </div>
      </div>

      <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
        {leaders.length > 0 ? (
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="p-5 text-slate-500 font-semibold text-xs uppercase tracking-wider">Rank</th>
                <th className="p-5 text-slate-500 font-semibold text-xs uppercase tracking-wider">User</th>
                <th className="p-5 text-slate-500 font-semibold text-xs uppercase tracking-wider">Date</th>
                <th className="p-5 text-slate-500 font-semibold text-xs uppercase tracking-wider text-right">Avg Time</th>
              </tr>
            </thead>
            <tbody>
              {leaders.map((l, idx) => (
                <tr key={idx} className={`border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors ${l.user === user.username ? 'bg-blue-50/50' : ''}`}>
                  <td className="p-5 font-medium text-slate-400 w-20">
                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                  </td>
                  <td className="p-5 font-bold text-slate-700 flex items-center gap-3">
                     {l.avatar ? (
                        <img src={l.avatar} alt="" className="w-8 h-8 rounded-full border border-slate-200 object-cover" />
                     ) : (
                        <div className="w-8 h-8 bg-slate-100 rounded-full flex items-center justify-center text-xs text-slate-400 font-bold">
                            {l.user.slice(0, 2).toUpperCase()}
                        </div>
                     )}
                     {l.user}
                  </td>
                  <td className="p-5 text-slate-500 text-sm">{l.date}</td>
                  <td className="p-5 text-blue-600 font-bold text-right font-mono text-lg">{Math.round(l.score)}ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="p-20 text-center text-slate-400">
             <div className="text-4xl mb-4">📉</div>
             No scores recorded for this timeframe. Go play!
          </div>
        )}
      </div>
    </div>
  );
};

const Profile = () => {
  const [user, setUser] = useState(api.getCurrentUser());
  const [scores, setScores] = useState<Record<string, number | null>>({});

  React.useEffect(() => {
    const loadScores = async () => {
        if (!user) return;
        const loaded: Record<string, number | null> = {};
        await Promise.all(GAMES_LIST.map(async (game) => {
            const mapId = {
                'color': 'color-change', 'number': 'number-flash', 'circle': 'circle-tap',
                'stroop': 'stroop', 'moving': 'moving-dot', 'aim': 'aim-trainer',
                'arrow': 'arrow', 'grid': 'grid', 'disappear': 'disappear', 'side': 'left-right',
                'color-grid': 'color-grid', 'number-word': 'number-word'
              }[game.id] || game.id;
            loaded[game.id] = await api.getUserBest(mapId);
        }));
        setScores(loaded);
    };
    loadScores();
  }, [user]);
  
  if(!user) return <div className="text-center mt-20">Please login first.</div>;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
       // Compress image to avoid localStorage quota limits
       const reader = new FileReader();
       reader.onload = (event) => {
         const img = new Image();
         img.src = event.target?.result as string;
         img.onload = async () => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            // Resize to 100x100 max
            const size = 100;
            canvas.width = size;
            canvas.height = size;
            ctx?.drawImage(img, 0, 0, size, size);
            const base64 = canvas.toDataURL('image/jpeg', 0.7);
            
            try {
                const updated = await api.updateUser({ avatar: base64 });
                setUser(updated);
            } catch (err) {
                alert("Failed to update profile picture. Image might be too large.");
            }
         };
       };
       reader.readAsDataURL(file);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 mb-8 flex flex-col sm:flex-row items-center gap-6">
        <div className="relative group cursor-pointer">
            {user.avatar ? (
                <img src={user.avatar} alt="Avatar" className="w-24 h-24 rounded-full border-4 border-slate-50 shadow-md object-cover" />
            ) : (
                <div className="w-24 h-24 bg-blue-100 rounded-full flex items-center justify-center text-4xl shadow-inner text-blue-500">
                    {user.username.slice(0, 2).toUpperCase()}
                </div>
            )}
            <div className="absolute inset-0 bg-black/30 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="text-white text-xs font-bold">Change</span>
            </div>
            <input type="file" accept="image/*" onChange={handleAvatarUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
        </div>
        
        <div className="text-center sm:text-left">
          <h1 className="text-2xl font-bold text-slate-900">{user.username}</h1>
          <p className="text-slate-500 text-sm bg-slate-100 inline-block px-2 py-1 rounded mt-1">{user.email}</p>
          <div className="text-xs text-slate-400 mt-2">ID: {user.id}</div>
        </div>
      </div>
      
      <h2 className="text-xl font-bold mb-6 text-slate-900">Personal Records</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {GAMES_LIST.map(game => {
          const best = scores[game.id];
          return (
            <div key={game.id} className="bg-white p-5 rounded-2xl border border-slate-200 flex justify-between items-center hover:border-blue-300 transition-colors">
               <div className="flex items-center gap-3">
                  <span className="text-xl">{game.icon}</span>
                  <span className="font-semibold text-slate-700 text-sm">{game.title}</span>
               </div>
               <span className={`font-mono font-bold ${best ? 'text-blue-600' : 'text-slate-200'}`}>
                 {best ? `${Math.round(best)}ms` : '—'}
               </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// --- App Content Wrapper to use Hooks ---
const AppContent = () => {
    const navigate = useNavigate();
    
    // Explicit navigation handler
    const goBack = () => navigate('/games');

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex flex-col">
            <PageTracker />
            <Navbar />
            <div className="flex-1">
                <Suspense fallback={<div className="flex items-center justify-center h-full p-20 text-slate-400">Loading Game Module...</div>}>
                    <Routes>
                        <Route path="/" element={<Landing />} />
                        <Route path="/games" element={<GamesDashboard />} />
                        <Route path="/leaderboard" element={<Leaderboard />} />
                        <Route path="/profile" element={<Profile />} />
                        <Route path="/admin" element={<AdminPanel />} />

                        {/* New Modes */}
                        <Route path="/play/random" element={<RandomGame />} />
                        <Route path="/play/marathon" element={<GameShell title="Marathon Mode" description="3 Games. 3 Rounds each." onBack={goBack}><MarathonMode /></GameShell>} />

                        {/* Game Routes - using goBack to ensure we go to dashboard */}
                        <Route path="/play/color" element={<GameShell title="Color Change" description="Tap as soon as the screen turns green." onBack={goBack}><ColorChangeGame /></GameShell>} />
                        <Route path="/play/number" element={<GameShell title="Number Flash" description="Memorize the number and tap it instantly." onBack={goBack}><NumberFlashGame /></GameShell>} />
                        <Route path="/play/circle" element={<GameShell title="Circle Tap" description="Tap the circle as soon as it appears." onBack={goBack}><CircleTapGame /></GameShell>} />
                        <Route path="/play/stroop" element={<GameShell title="Stroop Test" description="Tap the color of the ink, not the word." onBack={goBack}><StroopGame /></GameShell>} />
                        <Route path="/play/color-grid" element={<GameShell title="Color Match" description="Find the color matching the word." onBack={goBack}><ColorGridGame /></GameShell>} />
                        <Route path="/play/number-word" element={<GameShell title="Number Match" description="Find the number matching the word." onBack={goBack}><NumberWordGame /></GameShell>} />
                        <Route path="/play/moving" element={<GameShell title="Moving Dot" description="Catch the moving dot as fast as possible." onBack={goBack}><MovingDotGame /></GameShell>} />
                        <Route path="/play/aim" element={<GameShell title="Aim Trainer" description="Hit the targets accurately." onBack={goBack}><AimTrainerGame /></GameShell>} />
                        <Route path="/play/arrow" element={<GameShell title="Arrow Keys" description="Press the matching arrow key." onBack={goBack}><ArrowGame /></GameShell>} />
                        <Route path="/play/grid" element={<GameShell title="Green Box" description="Tap the box that lights up green." onBack={goBack}><GridGame /></GameShell>} />
                        <Route path="/play/disappear" element={<GameShell title="Disappear Dot" description="Tap it before it's gone!" onBack={goBack}><DisappearingDotGame /></GameShell>} />
                        <Route path="/play/side" element={<GameShell title="Left / Right" description="Tap the side indicated by the text." onBack={goBack}><LeftRightGame /></GameShell>} />
                    </Routes>
                </Suspense>
            </div>
            <Footer />
            <CookieBanner />
        </div>
    );
};

// --- Main App ---

export default function App() {
  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
}