import api from '../../api/axiosConfig';

// Backend: /api/sales (filled cylinders sold to registered customers)
export const cylinderSaleAPI = {
  // params: { branch_id, customer_id, from, to } (all optional)
  getAll: (params) => api.get('/sales', { params }),
  // One bill with branch phone/address and the customer's total balance (for the printed receipt)
  getById: (id) => api.get(`/sales/show/${id}`),
  create: (data) => api.post('/sales/store', data),
  update: (id, data) => api.put(`/sales/update/${id}`, data),
  delete: (id) => api.delete(`/sales/delete/${id}`),
};
