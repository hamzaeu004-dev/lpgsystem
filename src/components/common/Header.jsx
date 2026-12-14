import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FaBell, FaSun, FaMoon, FaCheckCircle, FaBars, FaSignOutAlt, FaChevronDown } from 'react-icons/fa';
import { format } from 'date-fns';
import { canAny } from '../../utils/permissions';
import { DAY_BOOK_CHANGED, dayBookAPI } from '../../features/dayBook/dayBookAPI';
import { TRANSFER_CHANGED, stockTransferAPI, transferLabel } from '../../features/stockTransfers/stockTransferAPI';
import DayBookModal from '../dayBook/DayBookModal';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '../../context/ThemeContext';
import { getCurrentUser, logoutUser } from '../../utils/authHelper';
import PURCHASE_CATEGORIES from '../../config/purchaseCategories';
import SALES_CATEGORIES from '../../config/salesCategories';
import MILK_CATEGORIES from '../../config/milkCategories';
import toast from 'react-hot-toast';

const PAGE_TITLES = {
  '/dashboard': 'Dashboard',
  '/expense': 'Expense',
  '/cash': 'Cash In / Out',
  '/suppliers': 'Suppliers',
  '/committee-collection': 'Committee Collection',
  '/shops': 'Branches',
  '/customers': 'Customers',
  '/cylinders': 'Assets & Stock',
  '/products': 'Products',
  '/reports': 'Reports',
  '/users': 'Users & Roles',
  '/settings': 'Settings'
};

const pageTitleFor = (pathname) => {
  const purchase = PURCHASE_CATEGORIES.find((c) => pathname.startsWith(c.path));
  if (purchase) return ['Purchase', purchase.label];
  const sale = SALES_CATEGORIES.find((c) => pathname.startsWith(c.path));
  if (sale) return ['Sales & Billing', sale.label];
  const milk = MILK_CATEGORIES.find((c) => pathname.startsWith(c.path));
  if (milk) return ['Milk', milk.label];
  return [PAGE_TITLES[pathname] || 'Binsuleman LPG ERP'];
};

const Header = ({ toggleSidebar }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const titleParts = pageTitleFor(pathname);
  const [showNotifications, setShowNotifications] = useState(false);
  const { isDark, toggleTheme } = useTheme();
  const notifRef = useRef(null);
  const [showProfile, setShowProfile] = useState(false);
  const profileRef = useRef(null);

  const currentUser = getCurrentUser();

  // Cancel the token on the server first, then open the login page
  const handleLogout = async () => {
    await logoutUser();
    toast.success('Logged out successfully');
    navigate('/login', { replace: true });
  };

  // Day Book notifications: the manager gets day books waiting for approval,
  // the branch user gets day books sent back for review. Checked every minute.
  const [notifications, setNotifications] = useState([]);
  const [openBookId, setOpenBookId] = useState(null);
  const usesDayBook = canAny('day-book.approve', 'day-book.close');
  const isApprover = canAny('day-book.approve');

  useEffect(() => {
    if (!usesDayBook) return undefined;
    let active = true;
    const load = () =>
      dayBookAPI.getNotifications()
        .then((res) => active && setNotifications(res.data.notifications || []))
        .catch(() => {});
    load();
    const timer = setInterval(load, 60000);
    window.addEventListener(DAY_BOOK_CHANGED, load);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener(DAY_BOOK_CHANGED, load);
    };
  }, [usesDayBook]);

  // Cylinders sent by another branch, waiting for "Received". Checked every minute.
  const [transfers, setTransfers] = useState([]);
  const usesTransfers = canAny('stock.transfer');

  useEffect(() => {
    if (!usesTransfers) return undefined;
    let active = true;
    const load = () =>
      stockTransferAPI.getAll({ waiting: 1 })
        .then((res) => active && setTransfers(res.data.transfers || []))
        .catch(() => {});
    load();
    const timer = setInterval(load, 60000);
    window.addEventListener(TRANSFER_CHANGED, load);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener(TRANSFER_CHANGED, load);
    };
  }, [usesTransfers]);

  const allNotifications = [
    ...transfers.map((t) => ({
      id: `transfer-${t.id}`,
      isTransfer: true,
      title: `${t.from_branch?.name} sent cylinders to ${t.to_branch?.name}`,
      message: transferLabel(t),
      at: t.created_at,
    })),
    ...notifications,
  ];
  const unreadCount = allNotifications.length;

  // Handle outside click dismiss for notifications popover
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };

    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  // Close the profile menu on an outside click or the Escape key
  useEffect(() => {
    if (!showProfile) return undefined;
    const onClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setShowProfile(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setShowProfile(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [showProfile]);

  // Manager opens the day book right here; the branch user goes to the dashboard to fix and send again
  const handleNotificationClick = (n) => {
    setShowNotifications(false);
    if (n.isTransfer) navigate('/cylinders?tab=transfers');
    else if (isApprover) setOpenBookId(n.id);
    else navigate('/dashboard');
  };

  return (
    <header className="relative z-30 mx-3 sm:mx-6 lg:mx-8 py-2.5 sm:py-4 flex items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={toggleSidebar}
          className="lg:hidden p-2 -ml-2 rounded-xl text-slate-700 dark:text-slate-200 cursor-pointer"
          title="Toggle Navigation Menu"
          aria-label="Toggle Navigation Menu"
        >
          <FaBars size={18} />
        </button>
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 min-w-0 text-[15px] sm:text-base">
          {titleParts.map((part, i) => (
            <React.Fragment key={part}>
              {i > 0 && <span className="hidden sm:inline text-slate-300 dark:text-slate-600">/</span>}
              <span
                className={`truncate ${
                  i === titleParts.length - 1 ? 'font-semibold text-slate-700 dark:text-slate-100' : 'hidden sm:inline text-slate-400 dark:text-slate-500'
                }`}
              >
                {part}
              </span>
            </React.Fragment>
          ))}
        </nav>
      </div>

      <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
        {/* Single Global Theme Toggle */}
        <button
          onClick={toggleTheme}
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          className="px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center space-x-1.5 transition-all cursor-pointer border shadow-xs bg-white dark:bg-slate-800 text-slate-700 dark:text-amber-300 border-slate-200 dark:border-slate-700"
        >
          {isDark ? (
            <>
              <FaSun className="text-amber-400 text-sm" />
              <span className="hidden sm:inline">Light</span>
            </>
          ) : (
            <>
              <FaMoon className="text-indigo-600 dark:text-indigo-400 text-sm" />
              <span className="hidden sm:inline">Dark</span>
            </>
          )}
        </button>

        {/* Notifications Dropdown Container */}
        {(usesDayBook || usesTransfers) && (<div className="relative" ref={notifRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
            title="Notifications"
          >
            <FaBell size={18} />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white dark:border-[#111827]"></span>
            )}
          </button>

          <AnimatePresence>
            {showNotifications && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-80 bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-50"
              >
                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
                  <div className="flex items-center space-x-2">
                    <h3 className="font-bold text-slate-800 dark:text-white text-sm">Notifications</h3>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 text-[10px] font-extrabold rounded-full bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400">
                        {unreadCount} {isApprover || transfers.length > 0 ? 'waiting' : 'to fix'}
                      </span>
                    )}
                  </div>
                  {unreadCount === 0 && (
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <FaCheckCircle size={10} /> All clear
                    </span>
                  )}
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {allNotifications.length === 0 && (
                    <p className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">No new notifications.</p>
                  )}
                  {allNotifications.map((notif, index) => (
                    <motion.div
                      key={notif.id}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.05 }}
                      onClick={() => handleNotificationClick(notif)}
                      title={notif.isTransfer ? 'Open transfers' : 'Open day book'}
                      className="px-4 py-3 border-b border-slate-100 dark:border-slate-800/60 last:border-0 transition-colors cursor-pointer flex items-start space-x-3 bg-slate-50/80 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                    >
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-slate-800 dark:text-white">{notif.title}</p>
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${notif.status === 'review' ? 'bg-rose-500' : 'bg-amber-500'}`}></span>
                        </div>
                        {notif.message && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{notif.message}</p>}
                        {notif.at && <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">{format(new Date(notif.at), 'dd MMM, hh:mm a')}</p>}
                      </div>
                    </motion.div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>)}

        {/* Vertical Divider */}
        <div className="w-px h-6 bg-slate-200 dark:bg-slate-800"></div>

        {/* Profile: click the name or circle to open the menu with Logout */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setShowProfile(!showProfile)}
            aria-haspopup="menu"
            aria-expanded={showProfile}
            aria-label="Open profile menu"
            title="Profile menu"
            className="flex items-center gap-2 p-1 sm:pl-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
          >
            <span className="text-right hidden sm:block">
              <span className="block text-xs font-extrabold text-slate-800 dark:text-white truncate max-w-[120px]">{currentUser.name}</span>
              <span className="block text-[10px] text-[#9B1C1C] dark:text-red-400 font-extrabold">{currentUser.role}</span>
            </span>
            <span className="w-9 h-9 bg-[#9B1C1C] text-white rounded-full flex items-center justify-center font-bold text-xs shadow-sm ring-2 ring-white dark:ring-slate-900 uppercase shrink-0">
              {currentUser.name ? currentUser.name.substring(0, 2) : 'AU'}
            </span>
            <FaChevronDown size={10} className={`text-slate-500 dark:text-slate-400 transition-transform ${showProfile ? 'rotate-180' : ''}`} />
          </button>

          {showProfile && (
            <div role="menu" className="absolute right-0 mt-2 w-48 p-1.5 bg-white dark:bg-[#111827] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50">
              {/* The name is hidden next to the circle on phones, so show it here */}
              <div className="sm:hidden px-3 py-2 mb-1 border-b border-slate-100 dark:border-slate-800">
                <p className="text-xs font-extrabold text-slate-800 dark:text-white truncate">{currentUser.name}</p>
                <p className="text-[10px] text-[#9B1C1C] dark:text-red-400 font-extrabold">{currentUser.role}</p>
              </div>
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60 transition-all cursor-pointer"
              >
                <FaSignOutAlt size={14} /> Logout
              </button>
            </div>
          )}
        </div>
      </div>
      {openBookId && <DayBookModal bookId={openBookId} onClose={() => setOpenBookId(null)} />}
    </header>
  );
};

export default Header;