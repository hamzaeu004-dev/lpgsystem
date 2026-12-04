import api from '../../api/axiosConfig';

// Backend: /api/users and /api/roles
export const userAPI = {
  getAll: () => api.get('/users'),
  create: (data) => api.post('/users/store', data),
  update: (id, data) => api.put(`/users/update/${id}`, data),
  delete: (id) => api.delete(`/users/delete/${id}`),

  getRoles: () => api.get('/roles'),
  getRole: (id) => api.get(`/roles/show/${id}`),
  // Every permission grouped by page (for the checkbox table)
  getPermissions: () => api.get('/roles/permissions'),
  createRole: (data) => api.post('/roles/store', data),
  updateRole: (id, data) => api.put(`/roles/update/${id}`, data),
  deleteRole: (id) => api.delete(`/roles/delete/${id}`),
};
