import React from 'react';
import { BUSINESS_NAME, PAYMENT_METHODS } from '../../utils/constants';

// These small parts are also used by the committee slip
export const BUSINESS_TAGLINE = 'LPG Gas & Cylinders';

// 4500 -> "4,500" (amounts in the item table)
const amount = (n) => (Number(n) || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 });
// 4500 -> "Rs 4,500" (for the totals)
export const money = (n) => `Rs ${amount(n)}`;

export const methodLabel = (value) => PAYMENT_METHODS.find((m) => m.value === value)?.label || value;

// "2026-12-03" -> "03 Dec 2026"
export const dateLabel = (value) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

// ISO time -> "11:56 AM"
const timeLabel = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
};

// Label on the left, value on the right (one receipt line)
export const Line = ({ label, value, bold, big }) => (
  <div className={`flex justify-between gap-2 ${bold ? 'font-bold' : ''} ${big ? 'text-[14px]' : ''}`}>
    <span>{label}</span>
    <span className="text-right whitespace-nowrap">{value}</span>
  </div>
);

export const Divider = ({ solid }) => <div className={`my-2 border-t border-black ${solid ? '' : 'border-dashed'}`} />;

// Item table columns: item | qty | rate | amount
const ROW = 'grid grid-cols-[1fr_44px_52px_60px] gap-1';

/**
 * The paper slip of one bill (black and white, 80mm). bill: what loadSaleBill returns, null while loading.
 * Used for printing (SaleReceipt) and for the picture sent on WhatsApp (SendMessageModal).
 */
const ReceiptSlip = ({ bill, failed = false, id, ref, className = '' }) => {
  const sale = bill?.sale;
  const paid = Number(bill?.paid) || 0;
  const due = Number(bill?.due) || 0;
  // A registered customer has an account: old pending + this bill = total outstanding
  const hasAccount = Boolean(sale?.customer) && bill.balance !== null && bill.balance !== undefined;
  const previous = hasAccount ? Math.max(0, Math.round((Number(bill.balance) - due) * 100) / 100) : 0;

  return (
    <div id={id} ref={ref} className={`receipt-slip bg-white text-black w-[302px] px-3 py-4 font-mono text-[11.5px] leading-snug ${className}`}>
      {failed ? (
        <p className="text-center py-6">Could not load this invoice.</p>
      ) : !sale ? (
        <p className="text-center py-6">Loading...</p>
      ) : (
        <>
          {/* Business */}
          <div className="text-center">
            <div className="text-[17px] font-bold uppercase tracking-wide">{BUSINESS_NAME}</div>
            <div className="text-[10.5px]">{BUSINESS_TAGLINE}</div>
            <div className="mt-1">{sale.branch?.name}</div>
            {sale.branch?.address && <div>{sale.branch.address}</div>}
            {sale.branch?.phone && <div>Tel: {sale.branch.phone}</div>}
          </div>

          <Divider solid />
          <div className="text-center font-bold tracking-[0.25em]">SALES INVOICE</div>
          <Divider solid />

          {/* Invoice details */}
          <Line label="Invoice No:" value={sale.invoice_number} bold />
          <Line label="Date:" value={dateLabel(sale.sale_date)} />
          {timeLabel(sale.created_at) && <Line label="Time:" value={timeLabel(sale.created_at)} />}
          <Line label="Customer:" value={sale.customer?.name || 'Walk-in Customer'} />
          {sale.customer?.phone && <Line label="Phone:" value={sale.customer.phone} />}

          <Divider />

          {/* Items */}
          <div className={`${ROW} font-bold`}>
            <span>Item</span>
            <span className="text-right">Qty</span>
            <span className="text-right">Rate</span>
            <span className="text-right">Amount</span>
          </div>
          <Divider />
          <div className="space-y-1.5">
            {bill.items.map((item) => (
              <div key={item.key}>
                <div className={ROW}>
                  <span className="font-bold">{item.name}</span>
                  <span className="text-right">{item.qty}</span>
                  <span className="text-right">{amount(item.rate)}</span>
                  <span className="text-right">{amount(item.total)}</span>
                </div>
                {item.note && <div className="text-[10px]">{item.note}</div>}
              </div>
            ))}
          </div>

          <Divider />

          {/* Totals */}
          {Number(sale.discount) > 0 && (
            <>
              <Line label="Subtotal" value={money(Number(sale.total_amount) + Number(sale.discount))} />
              <Line label="Discount" value={`- ${money(sale.discount)}`} />
            </>
          )}
          <Line label="TOTAL" value={money(sale.total_amount)} bold big />
          <Line label={`Paid${paid > 0 && bill.method ? ` (${methodLabel(bill.method)})` : ''}`} value={money(paid)} />
          {hasAccount ? (
            <>
              <Line label="Previous Balance" value={money(previous)} bold />
              <Divider />
              <Line label="Total Outstanding" value={money(bill.balance)} bold big />
              {bill.pendingEmpties > 0 && <Line label="Empty Cylinders Pending" value={bill.pendingEmpties} bold />}
            </>
          ) : (
            <Line label="Balance Due" value={money(due)} bold />
          )}

          {sale.description && <div className="mt-2">Note: {sale.description}</div>}

          <Divider solid />
          <div className="text-center">
            <div className="font-bold">Thank you for your business!</div>
            <div className="text-[10px] mt-0.5">Please keep this receipt for your record.</div>
          </div>
        </>
      )}
    </div>
  );
};

export default ReceiptSlip;
