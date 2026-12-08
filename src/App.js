import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import MainLayout from './layouts/MainLayout';
import Dashboard from './components/pages/Dashboard';
import Shops from './components/pages/Shops';
import Purchase from './components/pages/Purchase';
import CylinderPurchase from './components/pages/CylinderPurchase';
import { DEFAULT_PURCHASE_PATH } from './config/purchaseCategories';
import CylinderSale from './components/pages/CylinderSale';
import GasSale from './components/pages/GasSale';
import { DEFAULT_SALES_PATH } from './config/salesCategories';
import MilkEntries from './components/milk/MilkEntries';
import MilkParties from './components/milk/MilkParties';
import MilkReport from './components/milk/MilkReport';
import { DEFAULT_MILK_PATH } from './config/milkCategories';
import Expense from './components/pages/Expense';
import CommitteeCollection from './components/pages/CommitteeCollection';
import Customers from './components/pages/Customers';
import Suppliers from './components/pages/Suppliers';
import Cylinders from './components/pages/Cylinders';
import Products from './components/pages/Products';
import Users from './components/pages/Users';
import Reports from './components/pages/Reports';
import Settings from './components/pages/Settings';

import Login from './components/pages/Login';
import { isLoggedIn } from './utils/authHelper';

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
          <Route path="committee-collection" element={<CommitteeCollection />} />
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