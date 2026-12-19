import api from '../../api/axiosConfig';

// Backend: /api/assets (what the business owns; cylinders and vehicles are counted automatically)
export const assetAPI = {
  getAll: () => api.get('/assets'),
  create: (data) => api.post('/assets/store', data),
  update: (id, data) => api.put(`/assets/update/${id}`, data),
  delete: (id) => api.delete(`/assets/delete/${id}`),
};
