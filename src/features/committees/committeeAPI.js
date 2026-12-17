import { addDays, addMonths, format, parseISO } from 'date-fns';
import api from '../../api/axiosConfig';

// Backend: /api/committees (the owner's committees, not shop cash)
export const committeeAPI = {
  getAll: () => api.get('/committees'),
  getById: (id) => api.get(`/committees/show/${id}`),
  create: (data) => api.post('/committees/store', data),
  update: (id, data) => api.put(`/committees/update/${id}`, data),
  delete: (id) => api.delete(`/committees/delete/${id}`),
  // data: { amount, date, payment_method, note }
  collect: (memberId, data) => api.post(`/committees/collect/${memberId}`, data),
  // The amount is always the full pot: { date, payment_method, note }
  payOut: (memberId, data) => api.post(`/committees/pay-out/${memberId}`, data),
  undoPayOut: (memberId) => api.delete(`/committees/pay-out/${memberId}`),
  deletePayment: (id) => api.delete(`/committees/payment/${id}`),
};

// c = a committee of the API. c.round_days is empty for a monthly committee.
// Round = the time of one pot: a month, or round_days days.

const dayLabel = (date) => format(date, 'd MMM yyyy');

/** Round 1 -> "Dec 2026" (monthly) or "Parchi 1 (14 Jan 2027)" (daily, its last day) */
export const roundLabel = (c, round) => {
  const start = parseISO(c.start_date);
  return c.round_days
    ? `Parchi ${round} (${dayLabel(addDays(start, round * c.round_days - 1))})`
    : format(addMonths(start, round - 1), 'MMM yyyy');
};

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
  if (c.completed) return 'Completed';
  if (now === 0) return `Starts ${c.round_days ? dayLabel(parseISO(c.start_date)) : roundLabel(c, 1)}`;
  return c.round_days ? `Day ${now} of ${c.installments}` : `Month ${now} of ${c.installments} · ${roundLabel(c, now)}`;
};

/** "From 14 Jan 2027": when the next pot can be given */
export const nextPotLabel = (c) => (c.next_pot_date ? `From ${dayLabel(parseISO(c.next_pot_date))}` : '');

/** Who took the last pot: "Dec 2026: parchi not drawn yet", "Dec 2026: given to Ali" */
export const potLabel = (c) => {
  const round = c.pot_round || c.open_rounds;
  if (!round) return `First parchi on ${dayLabel(parseISO(c.next_pot_date))}`;
  const taker = !c.pot_round && c.members.find((m) => m.turn === round);
  return `${roundLabel(c, round)}: ${taker ? `given to ${taker.name}` : 'parchi not drawn yet'}`;
};
