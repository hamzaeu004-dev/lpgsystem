import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { FaPrint, FaTimes, FaWhatsapp } from 'react-icons/fa';
import { BUSINESS_NAME, PAYMENT_METHODS } from '../../utils/constants';
import { billMessage } from '../../utils/messages';
import SendMessageModal from '../common/SendMessageModal';
import { loadSaleBill } from './saleBill';

const BUSINESS_TAGLINE = 'LPG Gas & Cylinders';

// 4500 -> "4,500" (amounts in the item table)
const amount = (n) => (Number(n) || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 });
// 4500 -> "Rs 4,500" (for the totals)
const money = (n) => `Rs ${amount(n)}`;

const methodLabel = (value) => PAYMENT_METHODS.find((m) => m.value === value)?.label || value;

// "2026-12-03" -> "03 Dec 2026"
const dateLabel = (value) => {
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
const Line = ({ label, value, bold, big }) => (
  <div className={`flex justify-between gap-2 ${bold ? 'font-bold' : ''} ${big ? 'text-[14px]' : ''}`}>
    <span>{label}</span>
    <span className="text-right whitespace-nowrap">{value}</span>
  </div>
);

const Divider = ({ solid }) => <div className={`my-2 border-t border-black ${solid ? '' : 'border-dashed'}`} />;

// Item table columns: item | qty | rate | amount
const ROW = 'grid grid-cols-[1fr_44px_52px_60px] gap-1';

/**
 * Simple black-and-white invoice for an 80mm thermal printer.
 * type: 'cylinder' (cylinder sale), 'gas' (gas sale) or 'product' (products-only sale). Loads the bill from the server.
 * Only the slip is printed (see "THERMAL POS PRINTER" in styles/global.css).
 */
const SaleReceipt = ({ type, saleId, onClose }) => {
  const [bill, setBill] = useState(null);
  const [failed, setFailed] = useState(false);
  const [messaging, setMessaging] = useState(false); // message window open

  useEffect(() => {
    let active = true;
    loadSaleBill(type, saleId)
      .then((b) => active && setBill(b))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [type, saleId]);

  const sale = bill?.sale;
  const paid = Number(bill?.paid) || 0;
  const due = Number(bill?.due) || 0;

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="my-auto flex flex-col items-center gap-3">
        {/* The paper slip (only this is printed) */}
        <div
          id="thermal-receipt-printable"
          className="bg-white text-black w-[302px] px-3 py-4 shadow-2xl font-mono text-[11.5px] leading-snug"
        >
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
              <Line label="Balance Due" value={money(due)} bold />

              {/* Customer account */}
              {sale.customer && bill.balance !== null && bill.balance !== undefined && (
                <>
                  <Divider />
                  <Line label="Total Outstanding" value={money(bill.balance)} bold />
                  {bill.pendingEmpties > 0 && <Line label="Empty Cylinders Pending" value={bill.pendingEmpties} bold />}
                </>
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

        {/* Buttons (not printed) */}
        <div className="flex gap-3">
          <button onClick={onClose} className="px-5 py-2.5 rounded-xl bg-white text-slate-700 text-sm font-semibold flex items-center gap-2 cursor-pointer">
            <FaTimes /> Close
          </button>
          {sale?.customer && (
            <button onClick={() => setMessaging(true)} title="Send this bill to the customer"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer">
              <FaWhatsapp /> Send
            </button>
          )}
          <button onClick={() => window.print()} disabled={!sale} className="btn-primary flex items-center gap-2 text-sm cursor-pointer disabled:opacity-60">
            <FaPrint /> Print
          </button>
        </div>
      </div>
      {messaging && (
        <SendMessageModal title="Send Bill" customer={sale.customer} text={billMessage(bill)} zClass="z-[10001]" onClose={() => setMessaging(false)} />
      )}
    </div>,
    document.body
  );
};

export default SaleReceipt;
