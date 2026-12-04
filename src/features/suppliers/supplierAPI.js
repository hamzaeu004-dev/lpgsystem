import api from '../../api/axiosConfig';

// Backend: /api/suppliers, /api/supplier-ledger, /api/supplier-payments
export const supplierAPI = {
  getAll: () => api.get('/suppliers'),
  create: (data) => api.post('/suppliers/store', data),
  update: (id, data) => api.put(`/suppliers/update/${id}`, data),
  delete: (id) => api.delete(`/suppliers/delete/${id}`),

  // Ledger (statement): params = { from, to } (both optional)
  getLedger: (id, params) => api.get(`/supplier-ledger/show/${id}`, { params }),
  // Payment we make to the supplier (plant)
  makePayment: (data) => api.post('/supplier-payments/store', data),
  // Remove a wrong payment (only payments not made with a purchase)
  deletePayment: (id) => api.delete(`/supplier-payments/delete/${id}`),
};
