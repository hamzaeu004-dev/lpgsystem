import React from 'react';
import { Slip, SlipFoot, SlipHead, Stamp, Total } from '../common/slipParts';
import { Divider, Line, dateLabel, methodLabel, money } from '../sales/ReceiptSlip';

const amount = (n) => (Number(n) || 0).toLocaleString('en-PK', { maximumFractionDigits: 2 });
const ROW = 'grid grid-cols-[1fr_36px_60px_66px] gap-1';
const ROW_NO_PRICE = 'grid grid-cols-[1fr_44px_70px] gap-1';

/** What one purchase row is called on the paper */
const rowOf = (purchase, item, kind) => {
  const size = item.cylinder_size?.name || item.cylinder_size || 'Cylinder';
  const qty = Number(item.quantity) || 0;
  const total = Number(item.total_price) || 0;
  if (kind === 'cylinder') {
    return {
      key: item.id, name: `${size} ${item.condition === 'empty' ? 'Empty' : 'Filled'}`, qty, kg: Number(item.total_kg) || 0,
      rate: qty ? total / qty : 0, total, note: item.regulator_number ? `Reg ${item.regulator_number}` : '',
    };
  }
  const kg = Number(item.total_kg) || 0;
  const perKg = purchase.rate_type !== 'per_cylinder' && Number(purchase.rate_per_kg) > 0;
  return {
    key: item.id, name: `${size} Refill`, qty, kg, rate: qty ? total / qty : 0, total,
    note: [`Reg ${item.regulator_number}`, `${amount(kg)} kg`, perKg && `@ ${amount(purchase.rate_per_kg)}/kg`].filter(Boolean).join(' · '),
  };
};

/**
 * Paper slip of one purchase from a supplier (80mm, black and white), like the sale slip.
 * kind: 'gas' (refill from the plant) or 'cylinder' (new cylinders).
 * showPrice: false for a user who may not see prices, or while the price is not set: only the quantities are printed.
 */
const PurchaseSlip = ({ purchase, kind = 'gas', showPrice = true, id, ref, className = '' }) => {
  const priced = showPrice && purchase?.status !== 'pending_price';
  const rows = (purchase?.items || []).map((item) => rowOf(purchase, item, kind));
  const totalKg = rows.reduce((sum, r) => sum + r.kg, 0);
  const paid = Number(purchase?.paid_amount) || 0;
  const method = purchase?.payment?.payment_method;
  const grid = priced ? ROW : ROW_NO_PRICE;

  return (
    <Slip id={id} ref={ref} className={className}>
      {!purchase ? (
        <p className="text-center py-6">Loading...</p>
      ) : (
        <>
          <SlipHead kind={kind === 'cylinder' ? 'purchaseCylinder' : 'purchaseGas'} number={purchase.invoice_number} branch={{ name: purchase.branch?.name }} />

          <Line label="Date:" value={dateLabel(purchase.purchase_date)} />
          <Line label="Supplier:" value={purchase.supplier?.name || '-'} />
          {purchase.supplier?.phone && <Line label="Phone:" value={purchase.supplier.phone} />}

          <Divider />
          <div className={`${grid} font-bold`}>
            <span>Item</span>
            <span className="text-right">Qty</span>
            {priced && <span className="text-right">Rate</span>}
            <span className="text-right">{priced ? 'Amount' : 'Gas kg'}</span>
          </div>
          <Divider />
          <div className="space-y-1.5">
            {rows.map((r) => (
              <div key={r.key}>
                <div className={grid}>
                  <span className="font-bold">{r.name}</span>
                  <span className="text-right">{r.qty}</span>
                  {priced && <span className="text-right">{amount(r.rate)}</span>}
                  <span className="text-right">{priced ? amount(r.total) : amount(r.kg)}</span>
                </div>
                {r.note && <div className="text-[10px]">{r.note}</div>}
              </div>
            ))}
          </div>

          <Divider />
          <Line label="Total gas" value={`${amount(totalKg)} kg`} />
          {priced ? (
            <>
              <Total label="TOTAL" value={money(purchase.total_amount)} />
              <Line label={`Paid${paid > 0 && method ? ` (${methodLabel(method)})` : ''}`} value={money(paid)} />
              <Line label="Balance Due" value={money(purchase.due_amount)} bold />
              <Stamp>{Number(purchase.due_amount) > 0 ? 'BALANCE DUE' : 'PAID'}</Stamp>
            </>
          ) : (
            <div className="mt-1 text-center text-[10px]">Price is not set yet.</div>
          )}

          {purchase.description && <div className="mt-2">Note: {purchase.description}</div>}

          <SlipFoot thanks="Purchase record" note="Please keep this invoice for your record." />
        </>
      )}
    </Slip>
  );
};

export default PurchaseSlip;
