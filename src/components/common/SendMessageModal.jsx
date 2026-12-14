import React, { useState } from 'react';
import { FaSms, FaWhatsapp } from 'react-icons/fa';
import { Field, Modal, inputCls } from './ui';
import { smsLink, toMobileNumber, whatsAppLink } from '../../utils/messages';

const linkClass = 'flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer';

/**
 * Message to a customer. The text can be changed, then WhatsApp or the phone's SMS app opens with it
 * and the user presses Send there.
 * zClass: needed only when opened on top of the receipt.
 */
const SendMessageModal = ({ customer, text, title = 'Send Message', zClass, onClose }) => {
  const [message, setMessage] = useState(text);
  const number = toMobileNumber(customer.phone);
  const empty = !message.trim();

  return (
    <Modal title={title} subtitle={`${customer.name} · ${customer.phone || 'no number'}`} icon={FaWhatsapp} zClass={zClass} onClose={onClose}>
      <div className="space-y-4">
        <Field label="Message">
          <textarea rows={9} value={message} onChange={(e) => setMessage(e.target.value)} className={`${inputCls} resize-y`} />
        </Field>

        {number ? (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">The app opens with this message. Press Send there.</p>
        ) : (
          <p role="alert" className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-bold text-amber-700 dark:text-amber-300">
            This is not a valid mobile number. Edit the customer and write it like 03001234567.
          </p>
        )}

        <div className="form-actions flex flex-wrap justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose}
            className="px-4 py-2.5 text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            {number ? 'Skip' : 'Close'}
          </button>
          {number && !empty && (
            <>
              {/* SMS needs a phone (or a computer linked to one) */}
              <a href={smsLink(number, message)} className={`${linkClass} bg-blue-600 hover:bg-blue-700`}>
                <FaSms /> SMS
              </a>
              <a href={whatsAppLink(number, message)} target="_blank" rel="noopener noreferrer" className={`${linkClass} bg-emerald-600 hover:bg-emerald-700`}>
                <FaWhatsapp /> WhatsApp
              </a>
            </>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default SendMessageModal;
