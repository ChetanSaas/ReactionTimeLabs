import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [mode, setMode] = useState<'LOGIN' | 'REGISTER' | 'FORGOT'>('LOGIN');
  const [formData, setFormData] = useState({ id: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  // Reset state whenever modal opens
  useEffect(() => {
    if (isOpen) {
        setFormData({ id: '', email: '', password: '' });
        setError(null);
        setMsg(null);
        setLoading(false);
        setMode('LOGIN');
        setShowPassword(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMsg(null);

    try {
      if (mode === 'LOGIN') {
        await api.login(formData.id, formData.password);
        onSuccess();
        onClose();
      } else if (mode === 'REGISTER') {
        await api.register(formData.id, formData.email, formData.password);
        onSuccess();
        onClose();
      } else if (mode === 'FORGOT') {
        await api.resetPassword(formData.email);
        setMsg("Password reset link sent to your email!");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleAdminAccess = () => {
    onClose();
    navigate('/admin');
  };

  const SocialButton = ({ icon, label, onClick }: { icon: string, label: string, onClick: () => void }) => (
    <button 
      type="button"
      onClick={onClick}
      className="flex items-center justify-center gap-3 w-full bg-white border border-blue-100 hover:bg-blue-50 text-slate-600 font-medium py-3 rounded-xl transition-all shadow-sm hover:shadow-md active:scale-[0.98]"
    >
      <img src={icon} alt="" className="w-5 h-5" />
      <span>{label}</span>
    </button>
  );

  const mockSocialLogin = () => {
    alert("Social Login integration would happen here via OAuth.");
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="bg-white rounded-3xl shadow-2xl shadow-blue-900/20 max-w-md w-full p-8 relative overflow-hidden border border-white animate-in zoom-in-95 duration-200" 
        onClick={(e) => e.stopPropagation()}
      >
        {/* Decorative background blob */}
        <div className="absolute -top-20 -right-20 w-40 h-40 bg-blue-50 rounded-full blur-3xl pointer-events-none"></div>

        {/* Improved Close Button */}
        <button 
            onClick={onClose} 
            className="absolute top-2 right-2 p-3 text-slate-400 hover:text-slate-700 bg-white/50 hover:bg-slate-100 rounded-full transition-all z-50 focus:outline-none active:scale-90"
            aria-label="Close"
        >
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>

        <div className="text-center mb-8 relative z-10 mt-2">
          <h2 className="text-3xl font-extrabold text-slate-900 mb-2 tracking-tight">
            {mode === 'LOGIN' && 'Welcome Back'}
            {mode === 'REGISTER' && 'Create Account'}
            {mode === 'FORGOT' && 'Reset Password'}
          </h2>
          <p className="text-slate-500">
            {mode === 'LOGIN' && 'Access your stats and leaderboard.'}
            {mode === 'REGISTER' && 'Join the reaction time elite.'}
            {mode === 'FORGOT' && 'We will send you a recovery link.'}
          </p>
        </div>

        {error && <div className="mb-6 p-4 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100 flex items-center gap-2 animate-in slide-in-from-top-2">⚠️ {error}</div>}
        {msg && <div className="mb-6 p-4 bg-green-50 text-green-600 text-sm rounded-xl border border-green-100 flex items-center gap-2 animate-in slide-in-from-top-2">✅ {msg}</div>}

        <form onSubmit={handleSubmit} className="space-y-4 relative z-10">
          {mode === 'REGISTER' && (
             <div>
               <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5 ml-1">User ID</label>
               <input name="id" type="text" required className="w-full px-4 py-3.5 bg-slate-50 border border-blue-100 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all" placeholder="unique_username" value={formData.id} onChange={handleChange} />
             </div>
          )}
          
          {(mode === 'REGISTER' || mode === 'FORGOT') && (
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5 ml-1">Email</label>
              <input name="email" type="email" required className="w-full px-4 py-3.5 bg-slate-50 border border-blue-100 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all" placeholder="you@example.com" value={formData.email} onChange={handleChange} />
            </div>
          )}

          {mode === 'LOGIN' && (
            <div>
               <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5 ml-1">Email or User ID</label>
               <input name="id" type="text" required className="w-full px-4 py-3.5 bg-slate-50 border border-blue-100 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all" placeholder="Enter your ID or Email" value={formData.id} onChange={handleChange} />
             </div>
          )}

          {mode !== 'FORGOT' && (
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wide mb-1.5 ml-1">Password</label>
              <div className="relative">
                <input 
                    name="password" 
                    type={showPassword ? "text" : "password"} 
                    required 
                    className="w-full px-4 py-3.5 bg-slate-50 border border-blue-100 rounded-xl text-slate-900 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all pr-12" 
                    placeholder="••••••••" 
                    value={formData.password} 
                    onChange={handleChange} 
                />
                <button 
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
                >
                    {showPassword ? (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" /></svg>
                    ) : (
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                    )}
                </button>
              </div>
              {mode === 'LOGIN' && (
                <div className="text-right mt-2">
                  <button type="button" onClick={() => setMode('FORGOT')} className="text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors">Forgot password?</button>
                </div>
              )}
            </div>
          )}

          <button type="submit" disabled={loading} className="w-full bg-blue-600 text-white font-bold py-4 rounded-xl hover:bg-blue-700 active:scale-[0.98] transition-all shadow-lg shadow-blue-600/20 disabled:opacity-70 disabled:cursor-not-allowed mt-2">
            {loading ? 'Processing...' : (mode === 'LOGIN' ? 'Log In' : mode === 'REGISTER' ? 'Create Account' : 'Send Link')}
          </button>
        </form>

        {mode === 'LOGIN' && (
            <div className="mt-8">
                <div className="relative mb-6">
                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-100"></div></div>
                    <div className="relative flex justify-center text-sm"><span className="px-4 bg-white text-slate-400">Or continue with</span></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <SocialButton icon="https://cdn.jsdelivr.net/gh/devicons/devicon/icons/google/google-original.svg" label="Google" onClick={mockSocialLogin} />
                    <SocialButton icon="https://upload.wikimedia.org/wikipedia/commons/4/44/Microsoft_logo.svg" label="Microsoft" onClick={mockSocialLogin} />
                </div>
            </div>
        )}

        <div className="mt-8 text-center text-sm flex flex-col gap-2">
          {mode === 'LOGIN' ? (
            <span className="text-slate-500">New here? <button onClick={() => setMode('REGISTER')} className="text-blue-600 font-bold hover:underline ml-1">Create Account</button></span>
          ) : (
            <span className="text-slate-500">Already a member? <button onClick={() => setMode('LOGIN')} className="text-blue-600 font-bold hover:underline ml-1">Log In</button></span>
          )}
          
          <button onClick={handleAdminAccess} className="text-xs text-slate-300 hover:text-slate-500 mt-2">
              Admin Access
          </button>
        </div>
      </div>
    </div>
  );
};