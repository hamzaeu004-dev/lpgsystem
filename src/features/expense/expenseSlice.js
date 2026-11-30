import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { expenseAPI } from './expenseAPI';

// Only the list lives in Redux. Create / update / delete call expenseAPI directly and then reload.
export const fetchExpenses = createAsyncThunk('expenses/fetchAll', async (params, { rejectWithValue }) => {
  try {
    const res = await expenseAPI.getAll(params);
    return res.data; // { expenses: [...], summary: {...}, categories: [...] }
  } catch (error) {
    return rejectWithValue(error.response?.data);
  }
});

const expenseSlice = createSlice({
  name: 'expenses',
  initialState: {
    expenses: [],
    summary: null,
    categories: [], // categories already used in the database
    loading: true,
    error: null,
  },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchExpenses.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchExpenses.fulfilled, (state, action) => {
        state.loading = false;
        state.expenses = action.payload.expenses;
        state.summary = action.payload.summary;
        state.categories = action.payload.categories;
      })
      .addCase(fetchExpenses.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export default expenseSlice.reducer;
