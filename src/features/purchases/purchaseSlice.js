import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { purchaseAPI } from './purchaseAPI';

// Only the lists live in Redux. Create / update / delete call purchaseAPI directly
// and then reload the list, because they also change stock and the supplier ledger.
export const fetchPurchases = createAsyncThunk('purchases/fetchAll', async (_, { rejectWithValue }) => {
  try {
    const res = await purchaseAPI.getAll();
    return res.data; // gas refills: each has supplier, branch, items, paid_amount
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const fetchCylinderPurchases = createAsyncThunk('purchases/fetchCylinder', async (_, { rejectWithValue }) => {
  try {
    const res = await purchaseAPI.getAllCylinder();
    return res.data; // new cylinder purchases: items have condition, cylinder_price, gas_price
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

const purchaseSlice = createSlice({
  name: 'purchases',
  initialState: {
    purchases: [],
    loading: true,
    cylinderPurchases: [],
    loadingCylinder: true,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchPurchases.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchPurchases.fulfilled, (state, action) => {
        state.loading = false;
        state.purchases = action.payload;
      })
      .addCase(fetchPurchases.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchCylinderPurchases.pending, (state) => {
        state.loadingCylinder = true;
        state.error = null;
      })
      .addCase(fetchCylinderPurchases.fulfilled, (state, action) => {
        state.loadingCylinder = false;
        state.cylinderPurchases = action.payload;
      })
      .addCase(fetchCylinderPurchases.rejected, (state, action) => {
        state.loadingCylinder = false;
        state.error = action.payload;
      });
  },
});

export default purchaseSlice.reducer;
