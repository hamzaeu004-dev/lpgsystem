import React from 'react';
import { Slip, SlipFoot, SlipHead, Total } from '../common/slipParts';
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

/** What a balance means. Below zero = more was paid back than was taken or given: an advance. */
export const standing = (type, balance) => {
  const borrowed = type === 'Borrowed';
  const amount = Math.abs(Math.round(balance * 100) / 100);
  if (!amount) return { amount: 0, short: 'Cleared', label: borrowed ? 'Still to pay' : 'Still to receive' };
  if (balance > 0) return { amount, short: borrowed ? 'To pay' : 'To receive', label: borrowed ? 'Still to pay' : 'Still to receive' };
  return { amount, advance: true, short: borrowed ? 'Advance, to receive' : 'Advance, to return', label: borrowed ? 'Advance (to receive)' : 'Advance (to return)' };
};

/**
 * Paper slip of one owner ledger entry (80mm).
 * entry comes from ledgerOf() in OwnerLedger: it has the totals as they were after this entry.
 */
const OwnerSlip = ({ party, entry, id, ref, className = '' }) => {
  const type = ENTRY_TYPES[entry.txnType];
  const borrowed = party.type === 'Borrowed';
  return (
    <Slip id={id} ref={ref} className={className}>
      {/* The saved id already starts with letters (OLB- / OLD-): only its number is printed */}
      <SlipHead kind="owner" number={String(entry.id).replace(/^[A-Z]+-/, '')} />

      <Line label="Date:" value={dateLabel(entry.date)} />
      <Line label={borrowed ? 'Taken from:' : 'Given to:'} value={party.name} />
      {party.phone && party.phone !== 'N/A' && <Line label="Phone:" value={party.phone} />}

      <Divider />
      <Total label={type.big} value={money(entry.amount)} />
      {entry.paymentMode && <Line label="Mode:" value={entry.paymentMode} />}
      {entry.notes && <div className="mt-1">Note: {entry.notes}</div>}

      <Divider />
      <Line label={borrowed ? 'Total taken' : 'Total given'} value={money(entry.total)} />
      <Line label={borrowed ? 'Paid back' : 'Received back'} value={money(entry.settled)} />
      <Line label={standing(party.type, entry.balance).label} value={money(standing(party.type, entry.balance).amount)} bold />

      <div className="mt-8 grid grid-cols-2 gap-4 text-center text-[10px]">
        <div className="border-t border-black pt-1">Owner</div>
        <div className="border-t border-black pt-1">{party.name}</div>
      </div>
      <SlipFoot />
    </Slip>
  );
};

export default OwnerSlip;
