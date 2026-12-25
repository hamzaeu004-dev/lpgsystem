import React, { lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import MainLayout from './layouts/MainLayout';
import { DEFAULT_PURCHASE_PATH } from './config/purchaseCategories';
import { DEFAULT_SALES_PATH } from './config/salesCategories';
import { DEFAULT_MILK_PATH } from './config/milkCategories';

import Login from './components/pages/Login';
import { isLoggedIn } from './utils/authHelper';

// After a new version goes live, an open tab may ask for a page file that no longer exists: reload once to get the new files
const page = (load) =>
  lazy(() =>
    load()
      .then((module) => {
        sessionStorage.removeItem('page-reload');
        return module;
      })
      .catch((error) => {
        if (sessionStorage.getItem('page-reload')) throw error;
        sessionStorage.setItem('page-reload', '1');
        window.location.reload();
        return new Promise(() => {});
      })
  );

const Dashboard = page(() => import('./components/pages/Dashboard'));
const Shops = page(() => import('./components/pages/Shops'));
const Purchase = page(() => import('./components/pages/Purchase'));
const CylinderPurchase = page(() => import('./components/pages/CylinderPurchase'));
const CylinderSale = page(() => import('./components/pages/CylinderSale'));
const GasSale = page(() => import('./components/pages/GasSale'));
const MilkEntries = page(() => import('./components/milk/MilkEntries'));
const MilkParties = page(() => import('./components/milk/MilkParties'));
const MilkReport = page(() => import('./components/milk/MilkReport'));
const Expense = page(() => import('./components/pages/Expense'));
const CashEntries = page(() => import('./components/pages/CashEntries'));
const CommitteeCollection = page(() => import('./components/pages/CommitteeCollection'));
const OwnerLedgerPage = page(() => import('./components/pages/OwnerLedgerPage'));
const Payroll = page(() => import('./components/pages/Payroll'));
const Vehicles = page(() => import('./components/pages/Vehicles'));
const Assets = page(() => import('./components/pages/Assets'));
const Customers = page(() => import('./components/pages/Customers'));
const Suppliers = page(() => import('./components/pages/Suppliers'));
const Cylinders = page(() => import('./components/pages/Cylinders'));
const Products = page(() => import('./components/pages/Products'));
const Users = page(() => import('./components/pages/Users'));
const Reports = page(() => import('./components/pages/Reports'));
const Settings = page(() => import('./components/pages/Settings'));

// Checks the login every time the app part opens (right after login too),
// not only once when the browser first loads the app
const RequireLogin = () => (isLoggedIn() ? <MainLayout /> : <Navigate to="/login" replace />);

function App() {
  return (
    <>
      <Toaster
        position="top-right"
        // Above every modal / overlay (they use z-index 9999-10000)
        containerStyle={{ zIndex: 100000 }}
        toastOptions={{
          duration: 4000,
          style: {
            background: '#1e293b',
            color: '#fff',
            borderRadius: '12px',
          },
          success: {
            duration: 3000,
            iconTheme: {
              primary: '#22c55e',
              secondary: '#fff',
            },
          },
          error: {
            duration: 4000,
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fff',
            },
          },
        }}
      />
      
      <Routes>
        <Route path="/login" element={<Login />} />

        {/* All app pages need a login; without a token the user is sent to /login */}
        <Route path="/" element={<RequireLogin />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="shops" element={<Shops />} />
          <Route path="purchase">
            <Route index element={<Navigate to={DEFAULT_PURCHASE_PATH} replace />} />
            <Route path="lpg" element={<Purchase />} />
            <Route path="cylinders" element={<CylinderPurchase />} />
            <Route path="*" element={<Navigate to={DEFAULT_PURCHASE_PATH} replace />} />
          </Route>
          <Route path="sales">
            <Route index element={<Navigate to={DEFAULT_SALES_PATH} replace />} />
            <Route path="cylinder" element={<CylinderSale />} />
            <Route path="gas" element={<GasSale />} />
            <Route path="*" element={<Navigate to={DEFAULT_SALES_PATH} replace />} />
          </Route>
          {/* key: each page starts fresh, although two pages share a component */}
          <Route path="milk">
            <Route index element={<Navigate to={DEFAULT_MILK_PATH} replace />} />
            <Route path="sale" element={<MilkEntries key="sale" page="sale" />} />
            <Route path="purchase" element={<MilkEntries key="purchase" page="purchase" />} />
            <Route path="customers" element={<MilkParties key="customer" type="customer" />} />
            <Route path="suppliers" element={<MilkParties key="supplier" type="supplier" />} />
            <Route path="report" element={<MilkReport />} />
            <Route path="*" element={<Navigate to={DEFAULT_MILK_PATH} replace />} />
          </Route>
          <Route path="expense" element={<Expense />} />
          <Route path="cash" element={<CashEntries />} />
          <Route path="committee-collection" element={<CommitteeCollection />} />
          <Route path="owner-ledger" element={<OwnerLedgerPage />} />
          <Route path="payroll" element={<Payroll />} />
          <Route path="vehicles" element={<Vehicles />} />
          <Route path="assets" element={<Assets />} />
          <Route path="suppliers" element={<Suppliers />} />
          <Route path="customers" element={<Customers />} />
          <Route path="cylinders" element={<Cylinders />} />
          <Route path="products" element={<Products />} />
          <Route path="users" element={<Users />} />
          <Route path="reports" element={<Reports />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </>
  );
}

export default App;