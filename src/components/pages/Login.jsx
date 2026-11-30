import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { FaFire, FaEnvelope, FaLock, FaEye, FaEyeSlash, FaSignInAlt } from 'react-icons/fa';
import toast from 'react-hot-toast';
import { loginUser, isLoggedIn } from '../../utils/authHelper';

const inputClass =
  'w-full pl-10 pr-4 py-3 bg-slate-900/90 border border-slate-700/80 rounded-xl text-sm font-semibold text-white placeholder-slate-500 outline-none focus:ring-2 focus:ring-[#9B1C1C]/40 focus:border-[#9B1C1C]';

/**
 * Login with the admin email + password (checked by the backend).
 * The first admin is created on the server with: php artisan app:create-admin
 */
const Login = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Already logged in: go straight to the app
  if (isLoggedIn()) return <Navigate to="/dashboard" replace />;

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const user = await loginUser(email, password);
      toast.success(`Welcome, ${user.name}!`);
      navigate('/dashboard', { replace: true });
    } catch {
      // "Wrong email or password." is shown by the axios interceptor
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="app-frame min-h-screen w-full flex items-center justify-center text-white p-4">
      <div className="w-full max-w-md bg-[#111827]/95 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#9B1C1C] text-white flex items-center justify-center text-2xl border border-red-800/50">
            <FaFire className="text-rose-300" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white uppercase">Binsuleman Enterprise</h1>
          <p className="text-xs font-bold text-rose-400/90 uppercase tracking-widest">LPG ERP</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5">Email</label>
            <div className="relative">
              <FaEnvelope className="absolute left-3.5 top-3.5 text-slate-400 text-xs" />
              <input type="email" required autoComplete="username" placeholder="Enter your email"
                value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-300 uppercase mb-1.5">Password</label>
            <div className="relative">
              <FaLock className="absolute left-3.5 top-3.5 text-slate-400 text-xs" />
              <input type={showPassword ? 'text' : 'password'} required autoComplete="current-password" placeholder="Enter your password"
                value={password} onChange={(e) => setPassword(e.target.value)} className={`${inputClass} pr-10`} />
              <button type="button" onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-3.5 text-slate-400 hover:text-white" title={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <FaEyeSlash size={14} /> : <FaEye size={14} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={isLoading}
            className="btn-primary w-full py-3.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
            <FaSignInAlt className="text-sm" />
            <span>{isLoading ? 'Signing in...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="text-center text-[10px] text-slate-500">Binsuleman LPG ERP</div>
      </div>
    </div>
  );
};

export default Login;
