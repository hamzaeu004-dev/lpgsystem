import api from '../../api/axiosConfig';

// Backend: /api/expenses
export const expenseAPI = {
  // params: { branch_id (id or "general"), category, from, to } (all optional)
  getAll: (params) => api.get('/expenses', { params }),
  create: (data) => api.post('/expenses/store', data),
  update: (id, data) => api.put(`/expenses/update/${id}`, data),
  delete: (id) => api.delete(`/expenses/delete/${id}`),
};
