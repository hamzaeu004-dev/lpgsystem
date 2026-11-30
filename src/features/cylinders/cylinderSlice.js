import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { cylinderAPI } from './cylinderAPI';

// ---------- Cylinder sizes ----------
export const fetchSizes = createAsyncThunk('cylinders/fetchSizes', async (_, { rejectWithValue }) => {
  try {
    const res = await cylinderAPI.getSizes();
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const createSize = createAsyncThunk('cylinders/createSize', async (data, { rejectWithValue }) => {
  try {
    const res = await cylinderAPI.createSize(data);
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const updateSize = createAsyncThunk('cylinders/updateSize', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await cylinderAPI.updateSize(id, data);
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const deleteSize = createAsyncThunk('cylinders/deleteSize', async (id, { rejectWithValue }) => {
  try {
    await cylinderAPI.deleteSize(id);
    return id;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

// ---------- Stock ----------
export const fetchStock = createAsyncThunk('cylinders/fetchStock', async (branchId, { rejectWithValue }) => {
  try {
    const res = await cylinderAPI.getStock(branchId);
    return res.data; // { stocks: [...], summary: {...} }
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const saveOpeningStock = createAsyncThunk('cylinders/saveOpeningStock', async (data, { rejectWithValue }) => {
  try {
    const res = await cylinderAPI.saveOpeningStock(data);
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

const cylinderSlice = createSlice({
  name: 'cylinders',
  initialState: {
    sizes: [],
    stocks: [],
    stockSummary: { total_filled: 0, total_empty: 0, total_cylinders: 0 },
    loadingSizes: true,
    loadingStock: true,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      // Sizes
      .addCase(fetchSizes.pending, (state) => {
        state.loadingSizes = true;
      })
      .addCase(fetchSizes.fulfilled, (state, action) => {
        state.loadingSizes = false;
        state.sizes = action.payload;
      })
      .addCase(fetchSizes.rejected, (state) => {
        state.loadingSizes = false;
      })
      .addCase(createSize.fulfilled, (state, action) => {
        state.sizes.push(action.payload);
        state.sizes.sort((a, b) => Number(a.weight) - Number(b.weight));
      })
      .addCase(updateSize.fulfilled, (state, action) => {
        const index = state.sizes.findIndex((s) => s.id === action.payload.id);
        if (index !== -1) state.sizes[index] = action.payload;
      })
      .addCase(deleteSize.fulfilled, (state, action) => {
        state.sizes = state.sizes.filter((s) => s.id !== action.payload);
      })
      // Stock
      .addCase(fetchStock.pending, (state) => {
        state.loadingStock = true;
      })
      .addCase(fetchStock.fulfilled, (state, action) => {
        state.loadingStock = false;
        state.stocks = action.payload.stocks;
        state.stockSummary = action.payload.summary;
      })
      .addCase(fetchStock.rejected, (state) => {
        state.loadingStock = false;
      });
  },
});

export default cylinderSlice.reducer;