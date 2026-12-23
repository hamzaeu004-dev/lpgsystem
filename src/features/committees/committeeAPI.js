import { addMonths, format, parseISO } from 'date-fns';
import api from '../../api/axiosConfig';

// Backend: /api/committees (the owner's committees, not shop cash)
export const committeeAPI = {
  getAll: () => api.get('/committees'),
  getById: (id) => api.get(`/committees/show/${id}`),
  create: (data) => api.post('/committees/store', data),
  update: (id, data) => api.put(`/committees/update/${id}`, data),
  // confirmName is needed when the committee already has payments
  delete: (id, confirmName) => api.delete(`/committees/delete/${id}`, { data: { confirm_name: confirmName } }),
  // Tick sheet: { date, members: { [memberId]: { due, paid } } }
  getSheet: (id, date) => api.get(`/committees/sheet/${id}`, { params: date ? { date } : {} }),
  // data: { date, payment_method, member_ids }
  collectMany: (id, data) => api.post(`/committees/collect-many/${id}`, data),
  // data: { amount, date, payment_method, note }
  collect: (memberId, data) => api.post(`/committees/collect/${memberId}`, data),
  // Committee money to a member (whole or part): { amount, date, payment_method, note }
  payOut: (memberId, data) => api.post(`/committees/pay-out/${memberId}`, data),
  undoPayOut: (payoutId) => api.delete(`/committees/pay-out/${payoutId}`),
  deletePayment: (id) => api.delete(`/committees/payment/${id}`),
};

// c = a committee of the API. c.round_days is empty for a monthly committee.
// Round = the time after which a committee comes out: a month, or round_days days.

const dayLabel = (date) => format(date, 'd MMM yyyy');

/** Row of member.periods: "Dec 2026" (monthly) or "1 · 1 Dec - 30 Dec" (daily) */
export const periodLabel = (c, p) => (c.round_days
  ? `${p.round} · ${format(parseISO(p.from), 'd MMM')} - ${format(parseISO(p.to), 'd MMM yy')}`
  : format(parseISO(p.from), 'MMM yyyy'));

/** Date of a short installment: "14 Dec" (daily) or "Dec 2026" (monthly) */
export const shortDate = (c, short) => format(parseISO(short.date), c.round_days ? 'd MMM' : 'MMM yyyy');

/** The first short dates of a member: "14 Dec, 15 Dec +3 more" */
export const shortDates = (c, member) => {
  const more = member.shorts.length - 2;
  return member.shorts.slice(0, 2).map((s) => shortDate(c, s)).join(', ') + (more > 0 ? ` +${more} more` : '');
};

/** "Month 3 of 10 · Dec 2026" or "Day 12 of 300" */
export const progressLabel = (c) => {
  const now = c.current_installment;
  const start = parseISO(c.start_date);
  if (c.completed) return 'Completed';
  if (now === 0) return `Starts ${c.round_days ? dayLabel(start) : format(start, 'MMM yyyy')}`;
  return c.round_days ? `Day ${now} of ${c.installments}` : `Month ${now} of ${c.installments} · ${format(addMonths(start, now - 1), 'MMM yyyy')}`;
};

/** "Next committee: 14 Jan 2027" */
export const nextPotLabel = (c) => (c.next_pot_date ? `Next committee: ${dayLabel(parseISO(c.next_pot_date))}` : 'No committee date left');
