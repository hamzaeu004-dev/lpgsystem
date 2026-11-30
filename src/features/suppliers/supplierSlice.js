import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { supplierAPI } from './supplierAPI';

export const fetchSuppliers = createAsyncThunk('suppliers/fetchAll', async (_, { rejectWithValue }) => {
  try {
    const res = await supplierAPI.getAll();
    return res.data; // each supplier has a "balance" (amount we owe them)
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const createSupplier = createAsyncThunk('suppliers/create', async (data, { rejectWithValue }) => {
  try {
    const res = await supplierAPI.create(data);
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const updateSupplier = createAsyncThunk('suppliers/update', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await supplierAPI.update(id, data);
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const deleteSupplier = createAsyncThunk('suppliers/delete', async (id, { rejectWithValue }) => {
  try {
    await supplierAPI.delete(id);
    return id;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

const supplierSlice = createSlice({
  name: 'suppliers',
  initialState: {
    suppliers: [],
    loading: true,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchSuppliers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSuppliers.fulfilled, (state, action) => {
        state.loading = false;
        state.suppliers = action.payload;
      })
      .addCase(fetchSuppliers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createSupplier.fulfilled, (state, action) => {
        // A new supplier has no bills yet
        state.suppliers.unshift({ ...action.payload, balance: 0 });
      })
      .addCase(updateSupplier.fulfilled, (state, action) => {
        const index = state.suppliers.findIndex((s) => s.id === action.payload.id);
        if (index !== -1) {
          // Keep the balance, replace the supplier fields
          state.suppliers[index] = { ...state.suppliers[index], ...action.payload };
        }
      })
      .addCase(deleteSupplier.fulfilled, (state, action) => {
        state.suppliers = state.suppliers.filter((s) => s.id !== action.payload);
      });
  },
});

export default supplierSlice.reducer;
