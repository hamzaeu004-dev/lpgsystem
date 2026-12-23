import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { FaPrint, FaTimes, FaWhatsapp } from 'react-icons/fa';
import SendMessageModal from './SendMessageModal';

/**
 * Shows a paper slip with Close, Send and Print.
 * Only the slip is printed (see "THERMAL POS PRINTER" in styles/global.css).
 * slip: { name, render(props) }, see SendMessageModal. customer: { name, phone }, empty = no Send button.
 * askNumber / onNumber: see SendMessageModal (a number can be typed when the customer has none).
 */
const ReceiptWindow = ({ slip, ready = true, customer, text, askNumber, onNumber, onClose }) => {
  const [messaging, setMessaging] = useState(false); // message window open

  return createPortal(
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto">
      <div className="my-auto flex flex-col items-center gap-3">
        {slip.render({ id: 'thermal-receipt-printable', className: 'shadow-2xl' })}

        {/* Buttons (not printed) */}
        <div className="flex gap-3">
          <button onClick={onClose} className="px-5 py-2.5 rounded-xl bg-white text-slate-700 text-sm font-semibold flex items-center gap-2 cursor-pointer">
            <FaTimes /> Close
          </button>
          {ready && customer && (
            <button onClick={() => setMessaging(true)} title="Send this receipt"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer">
              <FaWhatsapp /> Send
            </button>
          )}
          <button onClick={() => window.print()} disabled={!ready} className="btn-primary flex items-center gap-2 text-sm cursor-pointer disabled:opacity-60">
            <FaPrint /> Print
          </button>
        </div>
      </div>
      {messaging && (
        <SendMessageModal title="Send Receipt" customer={customer} text={text} slip={slip} zClass="z-[10001]" askNumber={askNumber} onNumber={onNumber} onClose={() => setMessaging(false)} />
      )}
    </div>,
    document.body
  );
};

export default ReceiptWindow;
