import api from '../../api/axiosConfig';

// Backend: /api/cylinder-usages (a shop cylinder emptied for loose gas: filled -1, empty +1)
export const cylinderUsageAPI = {
  // params: { branch_id, from, to } (all optional)
  getAll: (params) => api.get('/cylinder-usages', { params }),
  create: (data) => api.post('/cylinder-usages/store', data),
  delete: (id) => api.delete(`/cylinder-usages/delete/${id}`),
};
