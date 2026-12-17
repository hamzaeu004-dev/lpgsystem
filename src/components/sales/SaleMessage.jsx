import React, { useEffect, useState } from 'react';
import SendMessageModal from '../common/SendMessageModal';
import ReceiptSlip from './ReceiptSlip';
import { loadSaleBill } from './saleBill';
import { billMessage } from '../../utils/messages';

/** Opens after a sale to a registered customer is saved: send them the bill. type: as in SaleReceipt. */
const SaleMessage = ({ type, saleId, onClose }) => {
  const [bill, setBill] = useState(null);

  useEffect(() => {
    let active = true;
    loadSaleBill(type, saleId)
      .then((b) => active && setBill(b))
      .catch(() => {}); // The sale is saved; the message can still be sent from its receipt
    return () => {
      active = false;
    };
  }, [type, saleId]);

  if (!bill?.sale.customer) return null;
  return (
    <SendMessageModal title="Sale saved: send the bill" customer={bill.sale.customer} text={billMessage(bill)}
      slip={{ name: `Bill-${bill.sale.invoice_number}`, render: (props) => <ReceiptSlip bill={bill} {...props} /> }} onClose={onClose} />
  );
};

export default SaleMessage;
