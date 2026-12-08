import api from '../../api/axiosConfig';

// Backend: /api/customers, /api/customer-ledger, /api/customer-payments, /api/cylinder-returns
export const customerAPI = {
  // type: '' (all) | 'domestic' | 'commercial'
  // month: 'YYYY-MM' for the monthly cylinder counts (default: current month)
  // branchId: one branch's customers (admin filter). A branch user always gets only their own branch.
  getAll: (type, month, branchId) =>
    api.get('/customers', { params: { ...(type ? { type } : {}), ...(month ? { month } : {}), ...(branchId ? { branch_id: branchId } : {}) } }),
  getById: (id) => api.get(`/customers/show/${id}`),
  create: (data) => api.post('/customers/store', data),
  update: (id, data) => api.put(`/customers/update/${id}`, data),
  delete: (id) => api.delete(`/customers/delete/${id}`),

  // Ledger (statement): params = { from, to } (both optional)
  getLedger: (id, params) => api.get(`/customer-ledger/show/${id}`, { params }),
  // Receive customer payment
  receivePayment: (data) => api.post('/customer-payments/store', data),
  // Customer brings back pending empty cylinders
  returnCylinders: (data) => api.post('/cylinder-returns/store', data),
  // Remove a wrong payment (only payments not taken with a sale)
  deletePayment: (id) => api.delete(`/customer-payments/delete/${id}`),
  // Empty cylinder returns of one customer, and removing a wrong one
  getReturns: (customerId) => api.get('/cylinder-returns', { params: { customer_id: customerId } }),
  deleteReturn: (id) => api.delete(`/cylinder-returns/delete/${id}`),
};