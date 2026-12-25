import React from 'react';
import { Slip, SlipFoot, SlipHead, Total } from '../common/slipParts';
import { Divider, Line, dateLabel, methodLabel, money } from '../sales/ReceiptSlip';

/**
 * Paper slip of committee money (80mm). payment = an installment the member paid,
 * payout = committee money given to the member. Totals are as of today.
 */
const CommitteeSlip = ({ committee, member, payment, payout, id, ref, className = '' }) => {
  const entry = payout || payment;
  return (
  <Slip id={id} ref={ref} className={className}>
    <SlipHead kind={payout ? 'committeeOut' : 'committeeIn'} number={entry.id} />

    <Line label="Date:" value={dateLabel(payout ? payout.paid_on : payment.payment_date)} />
    <Line label="Committee:" value={committee.name} />
    <Line label="Member:" value={member.name} />
    {member.phone && <Line label="Phone:" value={member.phone} />}

    <Divider />
    {payout?.round && <Line label="Committee No:" value={payout.round} />}
    <Total label={payout ? 'GIVEN' : 'RECEIVED'} value={money(entry.amount)} />
    <Line label="Paid by:" value={methodLabel(entry.payment_method)} />
    {entry.note && <div className="mt-1">Note: {entry.note}</div>}

    <Divider />
    <Line label={committee.round_days ? 'Daily installment' : 'Monthly installment'} value={money(member.installment)} />
    <Line label="Total paid till now" value={money(member.paid)} />
    <Line label="Left until the end" value={money(member.remaining)} bold />
    {payout && <Line label="Total committee given" value={money(member.given)} />}
    {payout && <Line label="Committee left to give" value={money(member.to_give)} bold />}

    <SlipFoot />
    {payout && <div className="mt-8 border-t border-black pt-1 text-center text-[10px]">Member signature</div>}
  </Slip>
  );
};

export default CommitteeSlip;
