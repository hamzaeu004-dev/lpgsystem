import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { cylinderUsageAPI } from './cylinderUsageAPI';

export const fetchCylinderUsages = createAsyncThunk('cylinderUsages/fetchAll', async (params, { rejectWithValue }) => {
  try {
    const res = await cylinderUsageAPI.getAll(params);
    return res.data; // { usages: [...], total_quantity }
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

const cylinderUsageSlice = createSlice({
  name: 'cylinderUsages',
  initialState: {
    usages: [],
    totalQuantity: 0,
    loading: true,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCylinderUsages.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCylinderUsages.fulfilled, (state, action) => {
        state.loading = false;
        state.usages = action.payload.usages;
        state.totalQuantity = action.payload.total_quantity;
      })
      .addCase(fetchCylinderUsages.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export default cylinderUsageSlice.reducer;
