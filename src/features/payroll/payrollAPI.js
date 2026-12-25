import api from '../../api/axiosConfig';

// Backend: /api/payroll (staff, salary and advance)
export const payrollAPI = {
  getAll: (month) => api.get('/payroll', { params: { month } }),
  getById: (id) => api.get(`/payroll/show/${id}`),
  create: (data) => api.post('/payroll/staff/store', data),
  update: (id, data) => api.put(`/payroll/staff/update/${id}`, data),
  delete: (id) => api.delete(`/payroll/staff/delete/${id}`),
  pay: (staffId, data) => api.post(`/payroll/pay/${staffId}`, data),
  deletePayment: (id) => api.delete(`/payroll/payments/delete/${id}`),
};
