import { formatCurrency } from './helpers';
import { BUSINESS_NAME } from './constants';
import { receiptNo } from '../components/common/slipParts';

// The app only opens WhatsApp / SMS with the text ready; the user presses Send there. Nothing is sent from the server.

/** "0300-1234567", "+92 300 1234567" or "3001234567" -> "923001234567". null when it is not a mobile number. */
export const toMobileNumber = (phone) => {
  const raw = String(phone || '').trim();
  const digits = raw.replace(/\D/g, '').replace(/^00/, '');
  const pakistani = digits.match(/^(?:92)?0?(3\d{9})$/);
  if (pakistani) return `92${pakistani[1]}`;
  // A number of another country must be written with its code: +971...
  return /^(\+|00)/.test(raw) && !digits.startsWith('92') && /^\d{10,15}$/.test(digits) ? digits : null;
};

export const whatsAppChat = (number) => `https://wa.me/${number}`;
export const whatsAppLink = (number, text) => `${whatsAppChat(number)}?text=${encodeURIComponent(text)}`;
// "?&body=" works on both Android and iPhone
export const smsLink = (number, text) => `sms:+${number}?&body=${encodeURIComponent(text)}`;

const money = (n) => formatCurrency(n).replace(/ /g, ' ');
const signature = (branch) => `Thank you,\n${BUSINESS_NAME}${branch ? ` (${branch})` : ''}`;
const lines = (...list) => list.filter(Boolean).join('\n');

/** bill: what loadSaleBill returns */
export const billMessage = ({ type, sale, items, paid, balance, pendingEmpties }) =>
  lines(
    `Dear ${sale.customer.name},`,
    `Bill ${receiptNo(type, sale.invoice_number)} (${sale.sale_date})`,
    // "2 x 15kg Cylinder", but "5kg LPG Gas"
    ...items.map((i) => `${i.qty}${String(i.qty).endsWith('kg') ? '' : ' x'} ${i.name}: ${money(i.total)}`),
    Number(sale.discount) > 0 && `Discount: ${money(sale.discount)}`,
    `Total: ${money(sale.total_amount)}`,
    `Paid: ${money(paid)}`,
    balance !== null && balance !== undefined && `Your total balance: ${money(balance)}`,
    Number(pendingEmpties) > 0 && `Empty cylinders to return: ${pendingEmpties}`,
    signature(sale.branch?.name)
  );

export const paymentMessage = ({ customer, amount, date, balance }) =>
  lines(
    `Dear ${customer.name},`,
    `We received your payment of ${money(amount)} (${date}).`,
    `Your total balance: ${money(balance)}`,
    signature(customer.branch?.name)
  );

/** Reminder: what the customer still has to pay and the empty cylinders still to return */
export const reminderMessage = ({ customer, balance, pendingEmpties }) =>
  lines(
    `Dear ${customer.name},`,
    balance > 0 && `Your balance is ${money(balance)}. Please pay it soon.`,
    pendingEmpties > 0 && `Empty cylinders to return: ${pendingEmpties}`,
    signature(customer.branch?.name)
  );

/** committee, member: as in the committee API. paid: the installment just received */
export const committeePaymentMessage = ({ committee, member, paid, date }) =>
  lines(
    `Dear ${member.name},`,
    `We received ${money(paid)} for ${committee.name} (${date}).`,
    `Total paid: ${money(member.paid)} of ${money(member.share)}`,
    member.due_now > 0 && `Still due: ${money(member.due_now)}`,
    signature()
  );

/** Purchase from a supplier. purchase: as in the purchase list; showPrice: false hides the amounts */
export const purchaseMessage = ({ purchase, showPrice, kind }) => {
  const priced = showPrice && purchase.status !== 'pending_price';
  return lines(
    `Dear ${purchase.supplier?.name || 'Sir'},`,
    `Purchase invoice ${receiptNo(kind, purchase.invoice_number)} (${purchase.purchase_date}).`,
    `Total gas: ${Number(purchase.total_kg).toFixed(2)} kg`,
    priced && `Bill: ${money(purchase.total_amount)}`,
    priced && `Paid: ${money(purchase.paid_amount)}`,
    priced && Number(purchase.due_amount) > 0 && `Balance due: ${money(purchase.due_amount)}`,
    signature(purchase.branch?.name)
  );
};

/** One owner ledger entry. text: what happened, party: { name, type }, entry: { amount, date, balance } */
export const ownerEntryMessage = ({ party, text, entry }) =>
  lines(
    `Dear ${party.name},`,
    `${text} ${money(entry.amount)} (${entry.date}).`,
    // Below zero = an advance
    entry.balance === 0
      ? 'Account is clear.'
      : `${entry.balance < 0 ? 'Advance' : party.type === 'Borrowed' ? 'Still to pay' : 'Still to receive'}: ${money(Math.abs(entry.balance))}`,
    signature()
  );

/** Committee money given to a member */
export const committeePayoutMessage = ({ committee, member, given, date }) =>
  lines(
    `Dear ${member.name},`,
    `${money(given)} of ${committee.name} has been given to you (${date}).`,
    `Total given: ${money(member.given)}, left: ${money(member.to_give)}`,
    signature()
  );

/** One message for everything the member is short, not one per installment */
export const committeeReminderMessage = ({ committee, member }) => {
  const count = member.shorts.length;
  return lines(
    `Dear ${member.name},`,
    `Your total pending amount for ${committee.name} is ${money(member.due_now)} (${count} ${committee.round_days ? 'day' : 'month'}${count === 1 ? '' : 's'}).`,
    'Please clear it soon.',
    signature()
  );
};
