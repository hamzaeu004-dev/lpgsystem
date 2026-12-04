import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { FaUserShield, FaSignOutAlt, FaKey } from 'react-icons/fa';
import { getCurrentUser, logoutUser } from '../../utils/authHelper';
import { canOpen } from '../../utils/permissions';

/**
 * Account settings: who is logged in, and logout.
 * Logins, passwords and roles are managed on the Users & Roles page.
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

      {/* Where logins and passwords are managed */}
      <div className="card-premium">
        <h2 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FaKey className="text-[#9B1C1C]" /> Change password / add a login
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
          {canOpen('/users') ? (
            <>Open <Link to="/users" className="font-bold text-[#9B1C1C] dark:text-red-400 hover:underline">Users &amp; Roles</Link> to add staff logins, change passwords and set what each role can do.</>
          ) : (
            'Ask the owner to change your password or your access.'
          )}
        </p>
        {user.branch_name && (
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
            You work in <span className="font-bold">{user.branch_name}</span> only.
          </p>
        )}
      </div>
    </div>
  );
};

export default Settings;
