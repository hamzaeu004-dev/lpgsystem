import api from '../../api/axiosConfig';

// Backend: /api/products and /api/categories
export const productAPI = {
  // params = { branch_id } (optional): stock of one branch only
  getAll: (params) => api.get('/products', { params }),
  create: (data) => api.post('/products/store', data),
  update: (id, data) => api.put(`/products/update/${id}`, data),
  delete: (id) => api.delete(`/products/delete/${id}`),

  // Branch-wise stock: data = { branch_id, type: 'in' | 'out', quantity, movement_date, note }
  moveStock: (id, data) => api.post(`/products/stock/${id}`, data),
  stockHistory: (id, params) => api.get(`/products/stock-history/${id}`, { params }),

  getCategories: () => api.get('/categories'),
  createCategory: (data) => api.post('/categories/store', data),
  updateCategory: (id, data) => api.put(`/categories/update/${id}`, data),
  deleteCategory: (id) => api.delete(`/categories/delete/${id}`),
};
