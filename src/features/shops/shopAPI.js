import api from '../../api/axiosConfig';

// Backend: Laravel /api/branches (a "shop" in the frontend = a branch in the backend)
export const shopAPI = {
  getAll: () => api.get('/branches'),
  getById: (id) => api.get(`/branches/show/${id}`),
  create: (data) => api.post('/branches/store', data),
  update: (id, data) => api.put(`/branches/update/${id}`, data),
  delete: (id) => api.delete(`/branches/delete/${id}`),
  // Stock of all branches, used to show cylinder counts on each shop card
  getStock: () => api.get('/stocks'),
};