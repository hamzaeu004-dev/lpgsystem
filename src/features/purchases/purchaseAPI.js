import api from '../../api/axiosConfig';

// Backend: /api/purchases (gas refill from the plant)
export const purchaseAPI = {
  getAll: () => api.get('/purchases'),
  create: (data) => api.post('/purchases/store', data),
  update: (id, data) => api.put(`/purchases/update/${id}`, data),
  delete: (id) => api.delete(`/purchases/delete/${id}`),
  // Admin sets the price of stock saved without a price
  setPrice: (id, data) => api.post(`/purchases/set-price/${id}`, data),

  // New cylinders bought (filled or empty): /api/cylinder-purchases
  getAllCylinder: () => api.get('/cylinder-purchases'),
  createCylinder: (data) => api.post('/cylinder-purchases/store', data),
  updateCylinder: (id, data) => api.put(`/cylinder-purchases/update/${id}`, data),
  deleteCylinder: (id) => api.delete(`/cylinder-purchases/delete/${id}`),
  setCylinderPrice: (id, data) => api.post(`/cylinder-purchases/set-price/${id}`, data),
};
