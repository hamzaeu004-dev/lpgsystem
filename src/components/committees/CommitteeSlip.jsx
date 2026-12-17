import React from 'react';
import { BUSINESS_NAME } from '../../utils/constants';
import { Divider, Line, dateLabel, methodLabel, money } from '../sales/ReceiptSlip';

/** Paper slip of one committee installment (80mm). The total is what the member has paid up to now. */
const CommitteeSlip = ({ committee, member, payment, id, ref, className = '' }) => (
  <div id={id} ref={ref} className={`receipt-slip bg-white text-black w-[302px] px-3 py-4 font-mono text-[11.5px] leading-snug ${className}`}>
    <div className="text-center text-[17px] font-bold uppercase tracking-wide">{BUSINESS_NAME}</div>
    <Divider solid />
    <div className="text-center font-bold tracking-[0.15em]">COMMITTEE RECEIPT</div>
    <Divider solid />

    <Line label="Receipt No:" value={`COM-${payment.id}`} bold />
    <Line label="Date:" value={dateLabel(payment.payment_date)} />
    <Line label="Committee:" value={committee.name} />
    <Line label="Member:" value={member.name} />
    {member.phone && <Line label="Phone:" value={member.phone} />}

    <Divider />
    <Line label="RECEIVED" value={money(payment.amount)} bold big />
    <Line label="Paid by:" value={methodLabel(payment.payment_method)} />
    {payment.note && <div className="mt-1">Note: {payment.note}</div>}

    <Divider />
    <Line label={committee.round_days ? 'Daily installment' : 'Monthly installment'} value={money(committee.installment_amount)} />
    <Line label="Total paid till now" value={money(member.paid)} />
    <Line label="Left until the end" value={money(member.remaining)} bold />

    <Divider solid />
    <div className="text-center">
      <div className="font-bold">Thank you!</div>
      <div className="text-[10px] mt-0.5">Please keep this receipt for your record.</div>
    </div>
  </div>
);

export default CommitteeSlip;
