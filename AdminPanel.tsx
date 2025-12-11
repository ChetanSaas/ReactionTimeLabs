import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import { User, Score, SiteContent, AnalyticsEvent, SystemLog } from '../types';

const AdminLogin = ({ onLogin }: { onLogin: () => void }) => {
    const [id, setId] = useState('');
    const [pass, setPass] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const success = await api.adminLogin(id, pass);
            if (success) onLogin();
            else setError('Invalid Admin credentials');
        } catch (e) {
            setError('System error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <div className="bg-white p-10 rounded-3xl shadow-xl shadow-blue-900/5 w-full max-w-md border border-slate-100 animate-in zoom-in-95 duration-300">
                <div className="flex justify-center mb-6">
                    <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center text-3xl shadow-sm">🛡️</div>
                </div>
                <h2 className="text-3xl font-bold text-slate-900 text-center mb-2">Admin Portal</h2>
                <p className="text-slate-500 text-center mb-8">Secure access required.</p>
                
                {error && <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-6 text-sm font-medium flex items-center gap-2 animate-pulse">⚠️ {error}</div>}
                
                <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5 ml-1">Admin ID</label>
                        <input value={id} onChange={e=>setId(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all" required />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5 ml-1">Password</label>
                        <input type="password" value={pass} onChange={e=>setPass(e.target.value)} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-all" required />
                    </div>
                    <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white font-bold py-4 rounded-xl hover:bg-blue-700 active:scale-[0.98] transition-all shadow-lg shadow-blue-600/20 mt-4">
                        {loading ? 'Verifying...' : 'Access Dashboard'}
                    </button>
                </form>
            </div>
        </div>
    );
};

// --- Sub Components ---

const Dashboard = () => {
    const [users, setUsers] = useState<User[]>([]);
    const [scores, setScores] = useState<Score[]>([]);
    const [analytics, setAnalytics] = useState<AnalyticsEvent[]>([]);
    const [loading, setLoading] = useState(true);
    const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

    const fetchAll = useCallback(async () => {
        try {
            const [u, s, a] = await Promise.all([
                api.getAllUsers(),
                api.getAllScores(),
                api.getAnalytics()
            ]);
            setUsers(u);
            setScores(s);
            setAnalytics(a);
            setLastUpdated(new Date());
        } catch(e) { console.error(e); }
        setLoading(false);
    }, []);

    useEffect(() => {
        // Initial Fetch
        fetchAll();

        // Real-time Polling (Every 5 seconds)
        const interval = setInterval(() => {
            fetchAll();
        }, 5000);

        return () => clearInterval(interval);
    }, [fetchAll]);
    
    // Stats
    const totalUsers = users.length;
    const activeUsers = users.filter(u => u.status === 'ACTIVE').length;
    const totalTests = scores.length;
    const avgReaction = scores.length > 0 ? (scores.reduce((a,b) => a + b.score, 0) / scores.length).toFixed(0) : 0;
    const fastestReaction = scores.length > 0 ? Math.min(...scores.map(s => s.score)).toFixed(0) : 0;

    // Calculate Device Usage dynamically
    const mobileCount = analytics.filter(a => /Mobi|Android/i.test(a.device?.userAgent || '')).length;
    const desktopCount = analytics.length - mobileCount;
    const mobilePct = analytics.length > 0 ? (mobileCount / analytics.length) * 100 : 0;
    const desktopPct = analytics.length > 0 ? (desktopCount / analytics.length) * 100 : 0;

    if (loading) return (
        <div className="flex flex-col items-center justify-center h-96 gap-4">
            <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <div className="text-slate-400 font-bold">Loading dashboard data...</div>
        </div>
    );

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div className="flex justify-between items-end">
                <div>
                    <h2 className="text-3xl font-bold text-slate-900">Dashboard</h2>
                    <div className="flex items-center gap-2 mt-1">
                        <span className="relative flex h-2.5 w-2.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                        </span>
                        <p className="text-slate-500 text-sm">Live System Overview • Updated {lastUpdated.toLocaleTimeString()}</p>
                    </div>
                </div>
                <button onClick={fetchAll} className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-blue-600 transition-colors" title="Refresh Now">
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                </button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <StatCard label="Total Users" value={totalUsers} icon="👥" color="text-blue-600" bg="bg-blue-50" />
                <StatCard label="Active Users" value={activeUsers} icon="🟢" color="text-green-600" bg="bg-green-50" />
                <StatCard label="Tests Run" value={totalTests} icon="⚡" color="text-amber-500" bg="bg-amber-50" />
                <StatCard label="Avg Reaction" value={`${avgReaction}ms`} icon="⏱️" color="text-purple-600" bg="bg-purple-50" />
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
                    <h3 className="font-bold text-slate-900 text-lg mb-6">Device Usage (Last 500 Events)</h3>
                    <div className="space-y-4">
                        <BarChart label="Mobile" pct={mobilePct} color="bg-blue-500" />
                        <BarChart label="Desktop" pct={desktopPct} color="bg-indigo-500" />
                        {analytics.length === 0 && <div className="text-sm text-slate-400 italic text-center py-4">Waiting for analytics data...</div>}
                    </div>
                </div>
                <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
                     <h3 className="font-bold text-slate-900 text-lg mb-6">System Health</h3>
                     <ul className="space-y-4 text-sm">
                        <li className="flex justify-between items-center p-3 bg-slate-50 rounded-xl">
                            <span className="text-slate-600 font-medium">API Latency</span>
                            <span className="text-green-600 font-bold bg-green-100 px-2 py-1 rounded">~24ms</span>
                        </li>
                        <li className="flex justify-between items-center p-3 bg-slate-50 rounded-xl">
                            <span className="text-slate-600 font-medium">DB Status</span>
                            <span className="text-green-600 font-bold bg-green-100 px-2 py-1 rounded">Healthy</span>
                        </li>
                        <li className="flex justify-between items-center p-3 bg-slate-50 rounded-xl">
                            <span className="text-slate-600 font-medium">Fastest Record</span>
                            <span className="text-blue-600 font-bold bg-blue-100 px-2 py-1 rounded">{fastestReaction}ms</span>
                        </li>
                     </ul>
                </div>
            </div>
        </div>
    );
};

const StatCard = ({ label, value, icon, color, bg }: any) => (
    <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex items-center gap-5 transition-transform hover:-translate-y-1">
        <div className={`w-14 h-14 ${bg} rounded-2xl flex items-center justify-center text-2xl shadow-inner`}>{icon}</div>
        <div>
            <div className={`text-3xl font-black ${color}`}>{value}</div>
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wide">{label}</div>
        </div>
    </div>
);

const BarChart = ({ label, pct, color }: any) => (
    <div>
        <div className="flex justify-between text-xs font-bold text-slate-500 mb-2">
            <span>{label}</span>
            <span>{Math.round(pct)}%</span>
        </div>
        <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
            <div className={`h-full ${color} rounded-full transition-all duration-1000 ease-out`} style={{ width: `${pct}%` }}></div>
        </div>
    </div>
);

const UserManagement = () => {
    const [users, setUsers] = useState<User[]>([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadUsers();
    }, []);

    const loadUsers = async () => {
        setLoading(true);
        const data = await api.getAllUsers();
        setUsers(data);
        setLoading(false);
    }

    const toggleSuspend = async (id: string) => {
        // Optimistic UI update for immediate feedback
        setUsers(users.map(u => u.id === id ? { ...u, status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' } : u));
        
        await api.suspendUser(id);
        // Background refresh to ensure consistency
        const fresh = await api.getAllUsers();
        setUsers(fresh);
    };

    const filtered = users.filter(u => u.username.toLowerCase().includes(search.toLowerCase()) || u.email.toLowerCase().includes(search.toLowerCase()));

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
             <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-3xl font-bold text-slate-900">Users</h2>
                    <p className="text-slate-500">Manage registered accounts.</p>
                </div>
                <input 
                    placeholder="Search users..." 
                    className="border border-slate-200 bg-white px-4 py-2 rounded-xl text-sm w-full sm:w-64 focus:ring-2 focus:ring-blue-500 outline-none"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                />
             </div>
             <div className="bg-white rounded-3xl shadow-sm border border-slate-100 overflow-hidden">
                 <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 border-b border-slate-100">
                            <tr>
                                <th className="p-5 font-semibold text-slate-500">User</th>
                                <th className="p-5 font-semibold text-slate-500">Status</th>
                                <th className="p-5 font-semibold text-slate-500">Device</th>
                                <th className="p-5 font-semibold text-slate-500 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {loading ? (
                                <tr><td colSpan={4} className="p-8 text-center text-slate-400">Loading users...</td></tr>
                            ) : filtered.length === 0 ? (
                                <tr><td colSpan={4} className="p-8 text-center text-slate-400">No users found.</td></tr>
                            ) : (
                                filtered.map(u => (
                                    <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="p-5">
                                            <div className="font-bold text-slate-900">{u.username}</div>
                                            <div className="text-slate-400 text-xs">{u.email}</div>
                                        </td>
                                        <td className="p-5">
                                            <span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${u.status === 'ACTIVE' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                                                {u.status}
                                            </span>
                                        </td>
                                        <td className="p-5 text-slate-500 max-w-xs truncate">{u.deviceInfo || 'Unknown'}</td>
                                        <td className="p-5 text-right">
                                            <button 
                                                onClick={() => toggleSuspend(u.id)}
                                                className="text-blue-600 hover:text-blue-800 font-bold text-xs bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition-colors"
                                            >
                                                {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                 </div>
             </div>
        </div>
    );
};

const ContentManager = () => {
    const [content, setContent] = useState<SiteContent>({ privacy: '', tos: '', contact: '', security: '' });

    useEffect(() => {
        setContent(api.getContent());
    }, []);

    const handleSave = () => {
        api.updateContent(content);
        alert('Content updated successfully!');
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
             <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-bold text-slate-900">Content</h2>
                    <p className="text-slate-500">Edit legal and support text.</p>
                </div>
                <button onClick={handleSave} className="bg-slate-900 text-white px-6 py-2.5 rounded-xl font-bold hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/10">Save Changes</button>
             </div>
             
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 {['Privacy Policy', 'Terms of Service', 'Contact Info', 'Security Policy'].map((label, i) => {
                     const key = ['privacy', 'tos', 'contact', 'security'][i] as keyof SiteContent;
                     return (
                        <div key={key} className="space-y-2">
                            <label className="font-bold text-slate-700 text-sm ml-1">{label}</label>
                            <textarea 
                                className="w-full h-48 border border-slate-200 bg-white rounded-2xl p-4 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none shadow-sm"
                                value={content[key]} 
                                onChange={e => setContent({...content, [key]: e.target.value})} 
                            />
                        </div>
                     );
                 })}
             </div>
        </div>
    );
};

const SystemTools = () => {
    const [logs, setLogs] = useState<SystemLog[]>([]);
    const [timeframe, setTimeframe] = useState<'1M' | '3M' | '6M' | '1Y' | 'ALL'>('ALL');

    useEffect(() => {
        api.getLogs().then(setLogs);
    }, []);

    const handleDownload = async () => {
        const now = Date.now();
        const msMap: Record<string, number> = {
            '1M': 30 * 24 * 60 * 60 * 1000,
            '3M': 90 * 24 * 60 * 60 * 1000,
            '6M': 180 * 24 * 60 * 60 * 1000,
            '1Y': 365 * 24 * 60 * 60 * 1000,
            'ALL': 0
        };
        const cutoff = timeframe === 'ALL' ? 0 : now - msMap[timeframe];

        const [users, scores, analytics, sysLogs] = await Promise.all([
            api.getAllUsers(),
            api.getAllScores(),
            api.getAnalytics(),
            api.getLogs()
        ]);

        const fUsers = users.filter(u => (u.createdAt || 0) >= cutoff);
        const fScores = scores.filter(s => s.timestamp >= cutoff);
        const fAnalytics = analytics.filter(a => a.timestamp >= cutoff);
        const fLogs = sysLogs.filter(l => l.timestamp >= cutoff);

        const data = {
            exportDate: new Date().toISOString(),
            timeframe,
            records: {
                users: fUsers.length,
                scores: fScores.length,
                analytics: fAnalytics.length
            },
            data: { users: fUsers, scores: fScores, analytics: fAnalytics, logs: fLogs }
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `rtl_export_${timeframe}_${Date.now()}.json`;
        a.click();
    };

    const clearCache = () => {
        if(confirm("Are you sure? This deletes LOGS only.")) {
            api.clearSystemData('LOGS');
            setLogs([]); // UI Update
            alert('Logs cleared');
        }
    };

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            <div>
                <h2 className="text-3xl font-bold text-slate-900">System Tools</h2>
                <p className="text-slate-500">Maintenance and data export.</p>
            </div>

            {/* Data Export Section */}
            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
                <h3 className="text-xl font-bold text-slate-900 mb-4">📦 Data Export</h3>
                <div className="flex flex-col md:flex-row gap-4 items-end">
                    <div className="flex-1 w-full">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-2">Time Period</label>
                        <div className="flex bg-slate-50 p-1 rounded-xl">
                            {['1M', '3M', '6M', '1Y', 'ALL'].map((t) => (
                                <button
                                    key={t}
                                    onClick={() => setTimeframe(t as any)}
                                    className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${timeframe === t ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>
                    </div>
                    <button onClick={handleDownload} className="w-full md:w-auto bg-blue-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2">
                        <span>Download JSON</span>
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Logs Viewer */}
                <div className="bg-slate-900 text-slate-300 p-6 rounded-3xl font-mono text-xs overflow-hidden h-96 flex flex-col">
                    <div className="flex justify-between items-center mb-4 pb-4 border-b border-slate-700">
                        <span className="font-bold text-white">System Logs</span>
                        <button onClick={clearCache} className="text-red-400 hover:text-red-300">Clear Logs</button>
                    </div>
                    <div className="overflow-y-auto flex-1 space-y-2 pr-2 custom-scrollbar">
                        {logs.length === 0 && <div className="text-slate-600 italic">No logs recorded.</div>}
                        {logs.map((l) => (
                            <div key={l.id} className="flex gap-2">
                                <span className="text-slate-500">[{new Date(l.timestamp).toLocaleTimeString()}]</span>
                                <span className={l.level === 'ERROR' ? 'text-red-400' : l.level === 'WARN' ? 'text-yellow-400' : 'text-blue-400'}>
                                    {l.level}
                                </span>
                                <span>{l.message}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export const AdminPanel = () => {
    const [view, setView] = useState('DASHBOARD');
    const [isLoggedIn, setIsLoggedIn] = useState(api.isAdminLoggedIn());

    if (!isLoggedIn) return <AdminLogin onLogin={() => setIsLoggedIn(true)} />;

    const menu = [
        { id: 'DASHBOARD', label: 'Dashboard', icon: '📊' },
        { id: 'USERS', label: 'User Management', icon: '👥' },
        { id: 'CONTENT', label: 'Site Content', icon: '📝' },
        { id: 'SYSTEM', label: 'System Tools', icon: '⚙️' },
    ];

    const handleLogout = () => {
        api.adminLogout();
        setIsLoggedIn(false);
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
            {/* Sidebar */}
            <aside className="w-full md:w-72 bg-white border-r border-slate-200 flex flex-col h-auto md:h-screen sticky top-0 z-20 shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
                <div className="p-8">
                    <div className="text-xl font-black text-slate-900 flex items-center gap-2">
                        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white text-sm shadow-lg shadow-blue-600/30">🛡️</div>
                        RTL Admin
                    </div>
                </div>
                
                <nav className="flex-1 px-4 space-y-2 overflow-x-auto md:overflow-visible flex md:block pb-4">
                    {menu.map(item => (
                        <button 
                            key={item.id}
                            onClick={() => setView(item.id)}
                            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all text-sm whitespace-nowrap ${
                                view === item.id ? 'bg-blue-50 text-blue-600 shadow-sm' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                            }`}
                        >
                            <span className="text-lg">{item.icon}</span>
                            {item.label}
                        </button>
                    ))}
                </nav>

                <div className="p-4 border-t border-slate-100">
                    <button onClick={handleLogout} className="w-full flex items-center justify-center gap-2 text-slate-400 hover:text-red-500 font-bold text-sm py-3 transition-colors">
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 p-6 md:p-12 overflow-y-auto bg-[#F8FAFC]">
                <div className="max-w-6xl mx-auto">
                    {view === 'DASHBOARD' && <Dashboard />}
                    {view === 'USERS' && <UserManagement />}
                    {view === 'CONTENT' && <ContentManager />}
                    {view === 'SYSTEM' && <SystemTools />}
                </div>
            </main>
        </div>
    );
};