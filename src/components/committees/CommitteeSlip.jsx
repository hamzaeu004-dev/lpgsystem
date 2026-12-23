import React from 'react';
import { BUSINESS_NAME } from '../../utils/constants';
import { Divider, Line, dateLabel, methodLabel, money } from '../sales/ReceiptSlip';

/**
 * Paper slip of committee money (80mm). payment = an installment the member paid,
 * payout = committee money given to the member. Totals are as of today.
 */
const CommitteeSlip = ({ committee, member, payment, payout, id, ref, className = '' }) => {
  const entry = payout || payment;
  return (
  <div id={id} ref={ref} className={`receipt-slip bg-white text-black w-[302px] px-3 py-4 font-mono text-[11.5px] leading-snug ${className}`}>
    <div className="text-center text-[17px] font-bold uppercase tracking-wide">{BUSINESS_NAME}</div>
    <Divider solid />
    <div className="text-center font-bold tracking-[0.15em]">{payout ? 'COMMITTEE PAYMENT' : 'COMMITTEE RECEIPT'}</div>
    <Divider solid />

    <Line label="Receipt No:" value={`${payout ? 'COP' : 'COM'}-${entry.id}`} bold />
    <Line label="Date:" value={dateLabel(payout ? payout.paid_on : payment.payment_date)} />
    <Line label="Committee:" value={committee.name} />
    <Line label="Member:" value={member.name} />
    {member.phone && <Line label="Phone:" value={member.phone} />}

    <Divider />
    {payout?.round && <Line label="Committee No:" value={payout.round} />}
    <Line label={payout ? 'GIVEN' : 'RECEIVED'} value={money(entry.amount)} bold big />
    <Line label="Paid by:" value={methodLabel(entry.payment_method)} />
    {entry.note && <div className="mt-1">Note: {entry.note}</div>}

    <Divider />
    <Line label={committee.round_days ? 'Daily installment' : 'Monthly installment'} value={money(member.installment)} />
    <Line label="Total paid till now" value={money(member.paid)} />
    <Line label="Left until the end" value={money(member.remaining)} bold />
    {payout && <Line label="Total committee given" value={money(member.given)} />}
    {payout && <Line label="Committee left to give" value={money(member.to_give)} bold />}

    <Divider solid />
    <div className="text-center">
      <div className="font-bold">Thank you!</div>
      <div className="text-[10px] mt-0.5">Please keep this receipt for your record.</div>
    </div>
    {payout && <div className="mt-8 border-t border-black pt-1 text-center text-[10px]">Member signature</div>}
  </div>
  );
};

export default CommitteeSlip;
