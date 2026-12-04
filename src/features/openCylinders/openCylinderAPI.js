import api from '../../api/axiosConfig';

// Backend: /api/open-cylinders (shop cylinders opened to sell loose gas)
export const openCylinderAPI = {
  // params: { branch_id, status: 'open' (default) | 'empty' | 'all' }
  getAll: (params) => api.get('/open-cylinders', { params }),
  open: (data) => api.post('/open-cylinders/store', data),
  markEmpty: (id) => api.post(`/open-cylinders/empty/${id}`),
  delete: (id) => api.delete(`/open-cylinders/delete/${id}`),
};
