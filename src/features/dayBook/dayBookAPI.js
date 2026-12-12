import api from '../../api/axiosConfig';

// Backend: /api/day-book (branch closes the day, the manager approves or sends it back)
export const dayBookAPI = {
  // One branch's day: entries, totals and the day book if sent. params: { branch_id, date }
  getDay: (params) => api.get('/day-book', { params }),
  send: (data) => api.post('/day-book/send', data),
  // Manager list. params: { status, branch_id, from, to }
  getList: (params) => api.get('/day-book/list', { params }),
  getById: (id) => api.get(`/day-book/show/${id}`),
  // date = today for the user: the handed over cash goes into the main branch Cash in of that day
  approve: (id, date) => api.post(`/day-book/approve/${id}`, { date }),
  review: (id, reviewNote) => api.post(`/day-book/review/${id}`, { review_note: reviewNote }),
  // Main branch only: open a closed day again
  reopen: (id) => api.post(`/day-book/reopen/${id}`),
  getNotifications: () => api.get('/day-book/notifications'),
};

// Tell the dashboard and the bell to reload after a day book changes
export const DAY_BOOK_CHANGED = 'daybook:changed';
export const notifyDayBookChanged = () => window.dispatchEvent(new Event(DAY_BOOK_CHANGED));
