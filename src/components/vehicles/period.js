import { endOfMonth, format, startOfMonth, subMonths } from 'date-fns';

export const PERIODS = [
  { id: 'all', label: 'All time' },
  { id: 'today', label: 'Today' },
  { id: 'month', label: 'This month' },
  { id: 'last', label: 'Last month' },
  { id: 'custom', label: 'From - to' },
];

const day = (date) => format(date, 'yyyy-MM-dd');

/** First and last day of the chosen period, '' = no limit */
export const rangeOf = (period, from, to) => {
  const now = new Date();
  if (period === 'today') return { from: day(now), to: day(now) };
  if (period === 'month') return { from: day(startOfMonth(now)), to: day(endOfMonth(now)) };
  if (period === 'last') return { from: day(startOfMonth(subMonths(now, 1))), to: day(endOfMonth(subMonths(now, 1))) };
  if (period === 'custom') return { from, to };
  return { from: '', to: '' };
};

export const inRange = (date, { from, to }) => (!from || date >= from) && (!to || date <= to);

const sum = (list, value) => list.reduce((total, item) => total + Number(value(item)), 0);
const round = (n) => Math.round(n * 100) / 100;

/** Average of the fills of the period: km since the fill before each one, divided by its litres */
const fuelOf = (expenses, range) => {
  const fills = expenses.filter((x) => x.kind === 'fuel' && x.meter_reading !== null)
    .sort((a, b) => a.meter_reading - b.meter_reading || a.id - b.id);
  let km = 0;
  let litres = 0;
  let cost = 0;
  fills.forEach((x, n) => {
    if (n && inRange(x.expense_date, range)) {
      km += x.meter_reading - fills[n - 1].meter_reading;
      litres += Number(x.litres);
      cost += Number(x.amount);
    }
  });
  return km > 0 && litres > 0 ? { average: round(km / litres), cost_per_km: round(cost / km) } : { average: null, cost_per_km: null };
};

/** The card numbers of a vehicle for one period (worked out the same way as the server does for all time) */
export const totalsOf = (vehicle, trips, expenses, range) => {
  const earned = sum(trips, (i) => i.total_amount);
  const received = sum(trips, (i) => sum(i.receipts, (r) => r.amount));
  const spent = sum(expenses, (x) => x.amount);
  const cashIn = sum(vehicle.incomes, (i) => sum(i.receipts.filter((r) => inRange(r.payment_date, range)), (r) => r.amount));
  const byKind = {};
  Object.keys(vehicle.by_kind).forEach((kind) => {
    byKind[kind] = sum(expenses.filter((x) => x.kind === kind), (x) => x.amount);
  });
  return {
    earned: round(earned),
    received: round(received),
    udhaar: round(earned - received),
    total_spent: round(spent),
    profit: round(earned - spent),
    cash_balance: round(cashIn - spent),
    by_kind: byKind,
    fuel: fuelOf(vehicle.expenses, range),
  };
};
