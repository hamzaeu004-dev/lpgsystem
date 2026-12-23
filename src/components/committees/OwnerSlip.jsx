import React from 'react';
import { BUSINESS_NAME } from '../../utils/constants';
import { Divider, Line, dateLabel, money } from '../sales/ReceiptSlip';

/**
 * What each ledger row means. kind: money moves to (in) or from (out) the owner,
 * adds = it makes the amount bigger, otherwise it settles part of it.
 */
export const ENTRY_TYPES = {
  Borrow: { label: 'Money taken', big: 'TAKEN', in: true, adds: true },
  Borrow_More: { label: 'Taken more', big: 'TAKEN MORE', in: true, adds: true },
  Pay_Back: { label: 'Paid back', big: 'PAID BACK', in: false, adds: false },
  Lend: { label: 'Money given', big: 'GIVEN', in: false, adds: true },
  Lend_More: { label: 'Given more', big: 'GIVEN MORE', in: false, adds: true },
  Receive_Back: { label: 'Received back', big: 'RECEIVED BACK', in: true, adds: false },
};

/**
 * Paper slip of one owner ledger entry (80mm).
 * entry comes from ledgerOf() in OwnerLedger: it has the totals as they were after this entry.
 */
const OwnerSlip = ({ party, entry, id, ref, className = '' }) => {
  const type = ENTRY_TYPES[entry.txnType];
  const borrowed = party.type === 'Borrowed';
  return (
    <div id={id} ref={ref} className={`receipt-slip bg-white text-black w-[302px] px-3 py-4 font-mono text-[11.5px] leading-snug ${className}`}>
      <div className="text-center text-[17px] font-bold uppercase tracking-wide">{BUSINESS_NAME}</div>
      <Divider solid />
      <div className="text-center font-bold tracking-[0.15em]">PERSONAL LEDGER</div>
      <Divider solid />

      <Line label="Receipt No:" value={entry.id} bold />
      <Line label="Date:" value={dateLabel(entry.date)} />
      <Line label={borrowed ? 'Taken from:' : 'Given to:'} value={party.name} />
      {party.phone && party.phone !== 'N/A' && <Line label="Phone:" value={party.phone} />}

      <Divider />
      <Line label={type.big} value={money(entry.amount)} bold big />
      {entry.paymentMode && <Line label="Mode:" value={entry.paymentMode} />}
      {entry.notes && <div className="mt-1">Note: {entry.notes}</div>}

      <Divider />
      <Line label={borrowed ? 'Total taken' : 'Total given'} value={money(entry.total)} />
      <Line label={borrowed ? 'Paid back' : 'Received back'} value={money(entry.settled)} />
      <Line label={borrowed ? 'Still to pay' : 'Still to receive'} value={money(entry.balance)} bold />

      <Divider solid />
      <div className="mt-8 grid grid-cols-2 gap-4 text-center text-[10px]">
        <div className="border-t border-black pt-1">Owner</div>
        <div className="border-t border-black pt-1">{party.name}</div>
      </div>
      <div className="text-center mt-3 text-[10px]">Please keep this receipt for your record.</div>
    </div>
  );
};

export default OwnerSlip;
