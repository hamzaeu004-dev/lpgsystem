import React, { Suspense, useState, useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/common/Sidebar';
import Header from '../components/common/Header';
import { useDispatch } from 'react-redux';
import { fetchShops } from '../features/shops/shopSlice';
import { fetchCustomers } from '../features/customers/customerSlice';
import { refreshCurrentUser } from '../utils/authHelper';
import { canAny, canOpen, firstAllowedPath } from '../utils/permissions';

const MainLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth >= 1024);
  // Pages wait until the latest permissions are loaded from the server
  const [userReady, setUserReady] = useState(false);

  const dispatch = useDispatch();
  const { pathname } = useLocation();

  // Fresh role and permissions first, then the shared lists (branches, customers)
  useEffect(() => {
    let active = true;
    refreshCurrentUser()
      .catch(() => {}) // 401 is handled by axios (goes to login); otherwise keep the saved user
      .finally(() => {
        if (!active) return;
        setUserReady(true);
        dispatch(fetchShops());
        if (canAny('customers.view', 'cylinder-sales.create', 'gas-sales.create')) {
          dispatch(fetchCustomers());
        }
      });
    return () => {
      active = false;
    };
  }, [dispatch]);

  useEffect(() => {
    // Only when the screen goes from small to big or back (a phone keyboard also fires "resize")
    const bigScreen = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e) => setSidebarOpen(e.matches);

    bigScreen.addEventListener('change', handleChange);
    return () => bigScreen.removeEventListener('change', handleChange);
  }, []);

  const spinner = (frame) => <div className={`border-4 rounded-full animate-spin ${frame}`} aria-label="Loading" />;

  if (!userReady) {
    return (
      <div className="app-frame app-shell flex w-full items-center justify-center">
        {spinner('w-10 h-10 border-white/30 border-t-white')}
      </div>
    );
  }

  return (
    // Green frame; the sidebar sits directly on it and the page lives in a rounded panel
    <div className="app-frame app-shell flex w-full overflow-hidden relative">
      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />

      <div className="flex-1 min-w-0 h-full p-1.5 sm:p-3 lg:pl-0 lg:py-4 lg:pr-4">
        <div className="app-panel h-full flex flex-col overflow-hidden rounded-[22px] lg:rounded-[30px] shadow-2xl shadow-black/20">
          <Header toggleSidebar={() => setSidebarOpen(!sidebarOpen)} />

          <main className="flex-1 overflow-y-auto px-3 sm:px-6 lg:px-8 pb-6 pt-2 space-y-6">
            {/* A page this role may not open goes to the first page it can open */}
            {canOpen(pathname) ? (
              // Shown for a moment while a page's code downloads the first time
              <Suspense fallback={<div className="flex justify-center py-20">{spinner('w-8 h-8 border-slate-300 dark:border-slate-700 border-t-[#9B1C1C]')}</div>}>
                <Outlet />
              </Suspense>
            ) : (
              <Navigate to={firstAllowedPath()} replace />
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

export default MainLayout;
