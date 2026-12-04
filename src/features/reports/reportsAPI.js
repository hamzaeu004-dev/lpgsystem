import api from '../../api/axiosConfig';

// Backend: /api/dashboard and /api/reports (read only)
export const reportsAPI = {
  // params: { period: 'today' | 'month' | 'year', branch_id }
  getDashboard: (params) => api.get('/dashboard', { params }),
  // params: { from, to, branch_id }
  getReport: (params) => api.get('/reports', { params }),
};
