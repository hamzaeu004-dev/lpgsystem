import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { gasSaleAPI } from './gasSaleAPI';

// Only the list lives in Redux. Create / update / delete call gasSaleAPI directly and then reload.
export const fetchGasSales = createAsyncThunk('gasSales/fetchAll', async (params, { rejectWithValue }) => {
  try {
    const res = await gasSaleAPI.getAll(params);
    return res.data; // { gas_sales: [...], summary: {...} }
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

const gasSaleSlice = createSlice({
  name: 'gasSales',
  initialState: {
    gasSales: [],
    summary: null,
    loading: true,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchGasSales.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchGasSales.fulfilled, (state, action) => {
        state.loading = false;
        state.gasSales = action.payload.gas_sales;
        state.summary = action.payload.summary;
      })
      .addCase(fetchGasSales.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export default gasSaleSlice.reducer;
