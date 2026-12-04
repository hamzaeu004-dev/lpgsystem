import { configureStore } from '@reduxjs/toolkit';

import shopReducer from '../features/shops/shopSlice';
import customerReducer from '../features/customers/customerSlice';
import expenseReducer from '../features/expense/expenseSlice';
import cylinderReducer from '../features/cylinders/cylinderSlice';
import supplierReducer from '../features/suppliers/supplierSlice';
import purchaseReducer from '../features/purchases/purchaseSlice';
import cylinderSaleReducer from '../features/cylinderSales/cylinderSaleSlice';
import gasSaleReducer from '../features/gasSales/gasSaleSlice';

export const store = configureStore({
  reducer: {
    shops: shopReducer,
    customers: customerReducer,
    expenses: expenseReducer,
    cylinders: cylinderReducer,
    suppliers: supplierReducer,
    purchases: purchaseReducer,
    cylinderSales: cylinderSaleReducer,
    gasSales: gasSaleReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false,
    }),
  devTools: process.env.NODE_ENV !== 'production',
});