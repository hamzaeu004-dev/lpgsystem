import api from '../../api/axiosConfig';

// Backend: /api/cylinder-sizes and /api/stocks
export const cylinderAPI = {
  // Cylinder sizes (11.8kg, 15kg, 45kg...)
  getSizes: () => api.get('/cylinder-sizes'),
  createSize: (data) => api.post('/cylinder-sizes/store', data),
  updateSize: (id, data) => api.put(`/cylinder-sizes/update/${id}`, data),
  deleteSize: (id) => api.delete(`/cylinder-sizes/delete/${id}`),

  // Stock per branch + size + regulator (branchId empty = all branches)
  getStock: (branchId) => api.get('/stocks', { params: branchId ? { branch_id: branchId } : {} }),
  saveOpeningStock: (data) => api.post('/stocks/opening', data),
  updateStock: (id, data) => api.put(`/stocks/update/${id}`, data), // fix a wrong count
  deleteStock: (id) => api.delete(`/stocks/delete/${id}`),
};