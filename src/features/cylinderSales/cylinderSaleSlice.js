import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { cylinderSaleAPI } from './cylinderSaleAPI';

// Only the list lives in Redux. Create / update / delete call cylinderSaleAPI directly
// and then reload, because they also change stock and the customer ledger.
export const fetchCylinderSales = createAsyncThunk('cylinderSales/fetchAll', async (params, { rejectWithValue }) => {
  try {
    const res = await cylinderSaleAPI.getAll(params);
    return res.data; // { sales: [...], summary: {...} }
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

const cylinderSaleSlice = createSlice({
  name: 'cylinderSales',
  initialState: {
    sales: [],
    summary: null,
    loading: true,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCylinderSales.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCylinderSales.fulfilled, (state, action) => {
        state.loading = false;
        state.sales = action.payload.sales;
        state.summary = action.payload.summary;
      })
      .addCase(fetchCylinderSales.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export default cylinderSaleSlice.reducer;
