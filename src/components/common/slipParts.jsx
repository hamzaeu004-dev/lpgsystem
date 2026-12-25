import React from 'react';
import { useSelector } from 'react-redux';
import { BUSINESS_NAME } from '../../utils/constants';

// Shared look of every 80mm paper slip. Only black and white, so it prints well on a thermal printer.
// Lines, boxes and black bars are plain borders / backgrounds: utils/receiptPicture.js draws the same ones.

export const TAGLINE = 'LPG Gas & Cylinders';
// The company that made this software, printed at the bottom of every receipt
const SOFTWARE_BY = 'RNC Technology';

/** The letters in front of a receipt number say which receipt it is */
export const RECEIPTS = {
  cylinder: { code: 'CYL', title: 'CYLINDER SALE' },
  gas: { code: 'GAS', title: 'GAS SALE' },
  product: { code: 'PRD', title: 'PRODUCT SALE' },
  purchaseGas: { code: 'LPG', title: 'GAS PURCHASE' },
  purchaseCylinder: { code: 'NCY', title: 'CYLINDER PURCHASE' },
  committeeIn: { code: 'COM', title: 'COMMITTEE RECEIVED' },
  committeeOut: { code: 'COP', title: 'COMMITTEE GIVEN' },
  owner: { code: 'OWN', title: 'PERSONAL LEDGER' },
};

/** "CYL-MAIN-0001": the saved number stays inside it, so it can still be searched */
export const receiptNo = (kind, number) => `${RECEIPTS[kind].code}-${number}`;

export const Slip = ({ id, ref, className = '', children }) => (
  <div id={id} ref={ref}
    className={`receipt-slip bg-white text-black w-[302px] px-3 py-4 font-mono text-[11.5px] leading-snug [-webkit-print-color-adjust:exact] [print-color-adjust:exact] ${className}`}>
    {children}
  </div>
);

/** Business name, the black bar with the kind of receipt, and the number in a box */
export const SlipHead = ({ kind, number, branch }) => (
  <>
    <div className="text-center">
      <div className="text-[19px] font-bold uppercase tracking-wide leading-tight">{BUSINESS_NAME}</div>
      <div className="text-[10px] uppercase tracking-[0.2em] mt-0.5">{TAGLINE}</div>
      {branch?.name && <div className="mt-1 font-bold">{branch.name}</div>}
      {branch?.address && <div className="text-[10px]">{branch.address}</div>}
      {branch?.phone && <div className="text-[10px]">Tel: {branch.phone}</div>}
    </div>
    <div className="slip-bar mt-2 text-center font-bold text-[13px] tracking-[0.2em] py-1.5">{RECEIPTS[kind].title}</div>
    <div className="border-2 border-black border-t-0 text-center py-1.5 mb-2">
      <div className="text-[9px] uppercase tracking-[0.25em]">Receipt No</div>
      <div className="text-[18px] font-bold leading-tight">{receiptNo(kind, number)}</div>
    </div>
  </>
);

/** The important amount, in a heavy box */
export const Total = ({ label, value }) => (
  <div className="my-2 border-2 border-black px-2 py-1.5 flex justify-between items-center gap-2 font-bold">
    <span className="text-[12px]">{label}</span>
    <span className="text-[18px] whitespace-nowrap">{value}</span>
  </div>
);

/** PAID / BALANCE DUE mark */
export const Stamp = ({ children }) => (
  <div className="my-2 text-center">
    <span className="inline-block border-2 border-black px-4 py-0.5 font-bold tracking-[0.25em] text-[12px]">{children}</span>
  </div>
);

/** Who made the software, with the main branch's phone number (from the Branches page) */
const Maker = () => {
  const phone = useSelector((state) => state.shops.shops.find((b) => b.is_main)?.phone);
  return (
    <div className="mt-2 border-t border-dashed border-black pt-1 text-[9.5px]">
      Software by <span className="font-bold">{SOFTWARE_BY}</span>{phone ? ` · ${phone}` : ''}
    </div>
  );
};

export const SlipFoot = ({ thanks = 'Thank you!', note = 'Please keep this receipt for your record.' }) => (
  <div className="mt-3 border-t-2 border-black pt-2 text-center">
    <div className="font-bold text-[12px]">{thanks}</div>
    <div className="text-[10px] mt-0.5">{note}</div>
    <Maker />
  </div>
);
