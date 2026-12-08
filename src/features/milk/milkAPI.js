import api from '../../api/axiosConfig';

// Backend: /api/milk
// kind: 'sale' | 'purchase' | 'waste'     type: 'customer' | 'supplier'
export const milkAPI = {
  // params: { branch_id, milk_type, from, to }
  getEntries: (kind, params) => api.get(`/milk/${kind}s`, { params }),
  createEntry: (kind, data) => api.post(`/milk/${kind}s/store`, data),
  updateEntry: (kind, id, data) => api.put(`/milk/${kind}s/update/${id}`, data),
  deleteEntry: (kind, id) => api.delete(`/milk/${kind}s/delete/${id}`),

  getParties: (type, params) => api.get(`/milk/${type}s`, { params }),
  createParty: (type, data) => api.post(`/milk/${type}s/store`, data),
  updateParty: (type, id, data) => api.put(`/milk/${type}s/update/${id}`, data),
  deleteParty: (type, id) => api.delete(`/milk/${type}s/delete/${id}`),

  // params: { from, to }
  getLedger: (type, id, params) => api.get(`/milk/${type}s/ledger/${id}`, { params }),
  addPayment: (type, partyId, data) => api.post(`/milk/${type}s/payment/${partyId}`, data),
  deletePayment: (type, paymentId) => api.delete(`/milk/${type}s/payment/${paymentId}`),

  getRates: () => api.get('/milk/rates'),
  saveRates: (data) => api.post('/milk/rates', data),
  getReport: (params) => api.get('/milk/report', { params }),
};
