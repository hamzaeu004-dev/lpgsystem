import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { shopAPI } from './shopAPI';

// Load branches + stock, and add stock totals to each branch
export const fetchShops = createAsyncThunk('shops/fetchAll', async (_, { rejectWithValue }) => {
  try {
    // Stock totals are extra: a user without stock permission still gets the branch list
    const [branchRes, stockRes] = await Promise.all([shopAPI.getAll(), shopAPI.getStock().catch(() => null)]);
    const stocks = stockRes?.data?.stocks || [];

    return branchRes.data.map((branch) => {
      const rows = stocks.filter((s) => s.branch_id === branch.id);
      const filled = rows.reduce((sum, s) => sum + s.filled_quantity, 0);
      const empty = rows.reduce((sum, s) => sum + s.empty_quantity, 0);
      return { ...branch, filled, empty, totalCylinders: filled + empty };
    });
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const createShop = createAsyncThunk('shops/create', async (data, { rejectWithValue }) => {
  try {
    const res = await shopAPI.create(data);
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const updateShop = createAsyncThunk('shops/update', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await shopAPI.update(id, data);
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const deleteShop = createAsyncThunk('shops/delete', async (id, { rejectWithValue }) => {
  try {
    await shopAPI.delete(id);
    return id;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

const shopSlice = createSlice({
  name: 'shops',
  initialState: {
    shops: [],
    loading: true,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchShops.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchShops.fulfilled, (state, action) => {
        state.loading = false;
        state.shops = action.payload;
      })
      .addCase(fetchShops.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createShop.fulfilled, (state, action) => {
        // New branch has no stock yet
        state.shops.push({ ...action.payload, filled: 0, empty: 0, totalCylinders: 0 });
      })
      .addCase(updateShop.fulfilled, (state, action) => {
        const index = state.shops.findIndex((s) => s.id === action.payload.id);
        if (index !== -1) {
          // Keep the stock numbers, replace the branch fields
          state.shops[index] = { ...state.shops[index], ...action.payload };
        }
      })
      .addCase(deleteShop.fulfilled, (state, action) => {
        state.shops = state.shops.filter((s) => s.id !== action.payload);
      });
  },
});

export default shopSlice.reducer;