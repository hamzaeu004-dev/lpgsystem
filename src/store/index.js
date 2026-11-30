import { configureStore } from '@reduxjs/toolkit';

import shopReducer from '../features/shops/shopSlice';
import inventoryReducer from '../features/inventory/inventorySlice';
import customerReducer from '../features/customers/customerSlice';
import salesReducer from '../features/sales/salesSlice';
import expenseReducer from '../features/expense/expenseSlice';
import cylinderReducer from '../features/cylinders/cylinderSlice';
import supplierReducer from '../features/suppliers/supplierSlice';
import purchaseReducer from '../features/purchases/purchaseSlice';
import cylinderSaleReducer from '../features/cylinderSales/cylinderSaleSlice';
import gasSaleReducer from '../features/gasSales/gasSaleSlice';
import cylinderUsageReducer from '../features/cylinderUsages/cylinderUsageSlice';

export const store = configureStore({
  reducer: {
    shops: shopReducer,
    inventory: inventoryReducer,
    customers: customerReducer,
    sales: salesReducer,
    expenses: expenseReducer,
    cylinders: cylinderReducer,
    suppliers: supplierReducer,
    purchases: purchaseReducer,
    cylinderSales: cylinderSaleReducer,
    gasSales: gasSaleReducer,
    cylinderUsages: cylinderUsageReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
  devTools: process.env.NODE_ENV !== 'production',
});