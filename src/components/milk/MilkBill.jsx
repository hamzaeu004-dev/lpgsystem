import React from 'react';
import { createPortal } from 'react-dom';
import { format } from 'date-fns';
import { FaPrint, FaTimes } from 'react-icons/fa';
import { typeLabel } from './milkHelpers';
import { BUSINESS_NAME } from '../../utils/constants';

const amount = (n) => (Number(n) || 0).toLocaleString('en-PK', { maximumFractionDigits: 3 });
const money = (n) => `Rs ${amount(n)}`;

const Line = ({ label, value, bold }) => (
  <div className={`flex justify-between gap-2 ${bold ? 'font-bold' : ''}`}>
    <span>{label}</span>
    <span className="text-right whitespace-nowrap">{value}</span>
  </div>
);
const Divider = () => <div className="my-2 border-t border-black border-dashed" />;
const ROW = 'grid grid-cols-[46px_1fr_44px_44px_62px] gap-1';

/**
 * Monthly milk bill for an 80mm thermal printer (data = ledger response of the period).
 * Only the slip is printed (see "THERMAL POS PRINTER" in styles/global.css).
 */
const MilkBill = ({ type, data, period, onClose }) => {
  const { party, rows, summary: s } = data;
  const milk = rows.filter((r) => r.milk_type);

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="my-auto flex flex-col items-center gap-3">
        <div id="thermal-receipt-printable" className="bg-white text-black w-[302px] px-3 py-4 shadow-2xl font-mono text-[11.5px] leading-snug">
          <div className="text-center">
            <div className="text-[17px] font-bold uppercase tracking-wide">{BUSINESS_NAME}</div>
            <div className="mt-1">{party.branch?.name}</div>
            {party.branch?.address && <div>{party.branch.address}</div>}
            {party.branch?.phone && <div>Tel: {party.branch.phone}</div>}
          </div>
          <Divider />
          <div className="text-center font-bold tracking-[0.2em]">{type === 'customer' ? 'MILK BILL' : 'MILK SUPPLIER'}</div>
          <Divider />
          <Line label="Name:" value={party.name} bold />
          {party.phone && <Line label="Phone:" value={party.phone} />}
          <Line label="Period:" value={period} />
          <Divider />

          <div className={`${ROW} font-bold`}>
            <span>Date</span>
            <span>Milk</span>
            <span className="text-right">Kg</span>
            <span className="text-right">Rate</span>
            <span className="text-right">Amount</span>
          </div>
          {milk.map((r) => (
            <div key={r.key} className={ROW}>
              <span>{format(new Date(`${r.date}T00:00:00`), 'dd MMM')}</span>
              <span>{typeLabel(r.milk_type)}</span>
              <span className="text-right">{amount(r.quantity_kg)}</span>
              <span className="text-right">{amount(r.rate)}</span>
              <span className="text-right">{amount(r.bill)}</span>
            </div>
          ))}
          {milk.length === 0 && <div className="text-center">No milk in this period</div>}
          <Divider />

          {s.cow_kg > 0 && <Line label="Cow milk" value={`${amount(s.cow_kg)} kg`} />}
          {s.buffalo_kg > 0 && <Line label="Buffalo milk" value={`${amount(s.buffalo_kg)} kg`} />}
          <Line label="Milk bill" value={money(s.total_bill)} bold />
          <Line label="Old balance" value={money(s.opening_balance)} />
          <Line label="Paid" value={money(s.total_paid)} />
          <Divider />
          <div className="text-[14px]">
            <Line label={type === 'customer' ? 'TOTAL DUE' : 'PAYABLE'} value={money(s.closing_balance)} bold />
          </div>
          <Divider />
          <div className="text-center font-bold">Thank you!</div>
        </div>

        <div className="flex gap-3">
          <button onClick={onClose} className="px-5 py-2.5 rounded-xl bg-white text-slate-700 text-sm font-semibold flex items-center gap-2 cursor-pointer">
            <FaTimes /> Close
          </button>
          <button onClick={() => window.print()} className="btn-primary flex items-center gap-2 text-sm cursor-pointer">
            <FaPrint /> Print
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default MilkBill;
