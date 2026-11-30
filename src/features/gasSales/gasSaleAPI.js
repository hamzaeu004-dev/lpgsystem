import api from '../../api/axiosConfig';

// Backend: /api/gas-sales (loose gas sold by kg)
export const gasSaleAPI = {
  // params: { branch_id, customer_id, walk_in, from, to } (all optional)
  getAll: (params) => api.get('/gas-sales', { params }),
  create: (data) => api.post('/gas-sales/store', data),
  update: (id, data) => api.put(`/gas-sales/update/${id}`, data),
  delete: (id) => api.delete(`/gas-sales/delete/${id}`),
};
