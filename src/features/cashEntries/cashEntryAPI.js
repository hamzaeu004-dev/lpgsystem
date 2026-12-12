import api from '../../api/axiosConfig';

// Backend: /api/cash-entries (cash from / to people, home, bank and other branches)
export const cashEntryAPI = {
  // params: { branch_id, from, to }
  getAll: (params) => api.get('/cash-entries', { params }),
  create: (data) => api.post('/cash-entries/store', data),
  update: (id, data) => api.put(`/cash-entries/update/${id}`, data),
  delete: (id) => api.delete(`/cash-entries/delete/${id}`),
};

// Who the cash came from or went to
export const PARTY_LABELS = { person: 'Person', home: 'Home', bank: 'Bank' };
export const partyName = (entry) => entry.person_name || PARTY_LABELS[entry.party] || '-';
