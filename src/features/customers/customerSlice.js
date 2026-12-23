import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { customerAPI } from './customerAPI';

// Argument: a type string ('domestic' / 'commercial'), or { type, month, branch_id } for the Customers page
export const fetchCustomers = createAsyncThunk('customers/fetchAll', async (arg, { rejectWithValue }) => {
  try {
    const { type, month, branch_id: branchId } = typeof arg === 'object' && arg !== null ? arg : { type: arg };
    const res = await customerAPI.getAll(type, month, branchId);
    // each customer has "balance" (amount owed) and cylinders_home / cylinders_shop (taken in that month)
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const createCustomer = createAsyncThunk('customers/create', async (data, { rejectWithValue }) => {
  try {
    const res = await customerAPI.create(data);
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const updateCustomer = createAsyncThunk('customers/update', async ({ id, data }, { rejectWithValue }) => {
  try {
    const res = await customerAPI.update(id, data);
    return res.data;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

export const deleteCustomer = createAsyncThunk('customers/delete', async (id, { rejectWithValue }) => {
  try {
    await customerAPI.delete(id);
    return id;
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

const customerSlice = createSlice({
  name: 'customers',
  initialState: {
    customers: [],
    loading: true,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCustomers.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCustomers.fulfilled, (state, action) => {
        state.loading = false;
        state.customers = action.payload;
      })
      .addCase(fetchCustomers.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createCustomer.fulfilled, (state, action) => {
        // A new customer owes nothing yet
        if (action.payload) state.customers.unshift({ ...action.payload, balance: 0 }); // null = saved offline
      })
      .addCase(updateCustomer.fulfilled, (state, action) => {
        const index = state.customers.findIndex((c) => c.id === action.payload.id);
        if (index !== -1) {
          // Keep the balance, replace the customer fields
          state.customers[index] = { ...state.customers[index], ...action.payload };
        }
      })
      .addCase(deleteCustomer.fulfilled, (state, action) => {
        state.customers = state.customers.filter((c) => c.id !== action.payload);
      });
  },
});

export default customerSlice.reducer;