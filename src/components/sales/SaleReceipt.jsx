import React, { useEffect, useState } from 'react';
import { billMessage } from '../../utils/messages';
import ReceiptWindow from '../common/ReceiptWindow';
import ReceiptSlip from './ReceiptSlip';
import { loadSaleBill } from './saleBill';

/**
 * Simple black-and-white invoice for an 80mm thermal printer.
 * type: 'cylinder' (cylinder sale), 'gas' (gas sale) or 'product' (products-only sale). Loads the bill from the server.
 */
const SaleReceipt = ({ type, saleId, onClose }) => {
  const [bill, setBill] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadSaleBill(type, saleId)
      .then((b) => active && setBill(b))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [type, saleId]);

  return (
    <ReceiptWindow
      slip={{ name: `Bill-${bill?.sale.invoice_number}`, render: (props) => <ReceiptSlip bill={bill} failed={failed} {...props} /> }}
      ready={Boolean(bill)}
      customer={bill?.sale.customer}
      text={bill?.sale.customer ? billMessage(bill) : ''}
      onClose={onClose}
    />
  );
};

export default SaleReceipt;
