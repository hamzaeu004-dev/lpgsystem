import React from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FaUserShield, FaSignOutAlt, FaKey } from 'react-icons/fa';
import { getCurrentUser, logoutUser } from '../../utils/authHelper';

/**
 * Account settings: who is logged in, and logout.
 * Users and passwords are managed on the server for now (roles and a users page come later).
 */
const Settings = () => {
  const navigate = useNavigate();
  const user = getCurrentUser();

  const handleLogout = async () => {
    await logoutUser();
    toast.success('Logged out successfully');
    navigate('/login', { replace: true });
  };

  return (
    <div className="space-y-6 fade-in-up max-w-3xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">Settings</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1 text-xs sm:text-sm font-medium">Your account</p>
      </div>

      {/* Logged-in user */}
      <div className="card-premium">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#9B1C1C] flex items-center justify-center text-white font-black text-lg shrink-0">
            {(user.name || 'U').substring(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-lg font-bold text-slate-900 dark:text-white">{user.name}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">{user.email}</p>
            <span className="badge-premium badge-success mt-1 inline-flex items-center gap-1">
              <FaUserShield size={10} /> {user.role}
            </span>
          </div>
        </div>
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button onClick={handleLogout} className="btn-primary flex items-center gap-2 text-sm cursor-pointer">
            <FaSignOutAlt /> Log out
          </button>
        </div>
      </div>

      {/* How passwords are changed for now */}
      <div className="card-premium">
        <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FaKey className="text-[#9B1C1C]" /> Change password / add a login
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
          Logins are managed on the server. Run this command in the backend folder
          (same email = change that user's password, new email = new login):
        </p>
        <pre className="mt-3 p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200 overflow-x-auto">php artisan app:create-admin</pre>
      </div>
    </div>
  );
};

export default Settings;
