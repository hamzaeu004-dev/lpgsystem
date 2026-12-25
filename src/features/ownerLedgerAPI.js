import api from '../api/axiosConfig';

// Backend: /api/owner-ledger (owner only)
export const ownerLedgerAPI = {
  getAll: () => api.get('/owner-ledger'),
  addParty: (data) => api.post('/owner-ledger/parties', data),
  addEntry: (partyId, data) => api.post(`/owner-ledger/parties/${partyId}/entries`, data),
  savePhone: (partyId, phone) => api.put(`/owner-ledger/parties/${partyId}/phone`, { phone }),
  deleteParty: (partyId) => api.delete(`/owner-ledger/parties/${partyId}`),
  import: (data) => api.post('/owner-ledger/import', data),
};
