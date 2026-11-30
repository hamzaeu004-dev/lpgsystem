import api from '../../api/axiosConfig';

// Backend: /api/sales (filled cylinders sold to registered customers)
export const cylinderSaleAPI = {
  // params: { branch_id, customer_id, from, to } (all optional)
  getAll: (params) => api.get('/sales', { params }),
  create: (data) => api.post('/sales/store', data),
  update: (id, data) => api.put(`/sales/update/${id}`, data),
  delete: (id) => api.delete(`/sales/delete/${id}`),
};
