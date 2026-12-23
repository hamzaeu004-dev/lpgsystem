import React, { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { FaSms, FaWhatsapp } from 'react-icons/fa';
import { Field, Modal, inputCls } from './ui';
import { smsLink, toMobileNumber, whatsAppChat, whatsAppLink } from '../../utils/messages';
import { canSharePicture, copyPicture, downloadPicture, slipToPicture } from '../../utils/receiptPicture';

const linkClass = 'flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-60 disabled:cursor-wait';
const whatsAppClass = `${linkClass} bg-emerald-600 hover:bg-emerald-700`;

/**
 * Message to a customer. SMS always sends the text (it can be changed here).
 * WhatsApp sends the receipt picture when there is a slip, otherwise the text.
 * The user presses Send in WhatsApp / SMS; nothing is sent from here.
 * slip: { name, render(props) } - picture file name, and the paper slip (it must pass ref and className on).
 * zClass: needed only when opened on top of the receipt.
 * askNumber: the customer may have no number, so a box to type one is shown (onNumber gets it when a message is sent).
 */
const SendMessageModal = ({ customer, text, slip = null, title = 'Send Message', zClass, askNumber = false, onNumber, onClose }) => {
  const [phone, setPhone] = useState(customer.phone && customer.phone !== 'N/A' ? customer.phone : '');
  const [message, setMessage] = useState(text);
  const [picture, setPicture] = useState(null); // File, made before the click
  const [pictureFailed, setPictureFailed] = useState(false); // then WhatsApp gets the text
  const [nextStep, setNextStep] = useState('');
  const slipRef = useRef(null);
  const number = toMobileNumber(askNumber ? phone : customer.phone);
  const empty = !message.trim();
  const sendsReceipt = Boolean(slip) && !pictureFailed;

  const slipName = slip?.name;
  useEffect(() => {
    if (!slipName) return undefined;
    let active = true;
    slipToPicture(slipRef.current, slipName)
      .then((file) => active && setPicture(file))
      .catch(() => active && setPictureFailed(true));
    return () => {
      active = false;
    };
  }, [slipName]);

  const sendReceipt = async () => {
    onNumber?.(phone);
    if (canSharePicture(picture)) {
      try {
        await navigator.share({ files: [picture] });
      } catch (e) {
        // AbortError: the user closed the share window
        if (e.name !== 'AbortError') toast.error('Could not open the share window. Please try again.');
      }
      return;
    }

    // Copy first: the browser refuses to copy once the WhatsApp tab is in front
    const copied = await copyPicture(picture);
    if (!copied) downloadPicture(picture);
    setNextStep(copied
      ? 'Receipt copied. In the WhatsApp chat press Ctrl + V, then Send.'
      : 'Receipt downloaded. In the WhatsApp chat attach it from Downloads, then press Send.');
    window.open(whatsAppChat(number), '_blank', 'noopener');
  };

  return (
    <Modal title={title} subtitle={`${customer.name} · ${(askNumber ? phone : customer.phone) || 'no number'}`} icon={FaWhatsapp} zClass={zClass} onClose={onClose}>
      <div className="space-y-4">
        {askNumber && (
          <Field label="WhatsApp / mobile number">
            <input type="tel" inputMode="tel" placeholder="e.g. 03001234567" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
          </Field>
        )}

        {slip && (
          <div>
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">Receipt (WhatsApp)</p>
            <div className="max-h-60 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-3">
              {slip.render({ ref: slipRef, className: 'mx-auto' })}
            </div>
          </div>
        )}

        <Field label={sendsReceipt ? 'Text (SMS)' : 'Message'}>
          <textarea rows={slip ? 4 : 9} value={message} onChange={(e) => setMessage(e.target.value)} className={`${inputCls} resize-y`} />
        </Field>

        {!number ? (
          <p role="alert" className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-bold text-amber-700 dark:text-amber-300">
            {askNumber ? 'Write a valid mobile number above, like 03001234567.' : 'This is not a valid mobile number. Edit the customer and write it like 03001234567.'}
          </p>
        ) : nextStep ? (
          <p role="status" className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            {nextStep}
          </p>
        ) : (
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {sendsReceipt ? 'WhatsApp sends the receipt, SMS sends the text.' : 'The app opens with this message. Press Send there.'}
          </p>
        )}

        <div className="form-actions flex flex-wrap justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <button type="button" onClick={onClose}
            className="px-4 py-2.5 text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            {number && !nextStep ? 'Skip' : 'Close'}
          </button>
          {/* SMS needs a phone (or a computer linked to one) */}
          {number && !empty && (
            <a href={smsLink(number, message)} onClick={() => onNumber?.(phone)} className={`${linkClass} bg-blue-600 hover:bg-blue-700`}>
              <FaSms /> SMS
            </a>
          )}
          {number && sendsReceipt && (
            <button type="button" onClick={sendReceipt} disabled={!picture} className={whatsAppClass}>
              <FaWhatsapp /> {picture ? 'WhatsApp Receipt' : 'Preparing...'}
            </button>
          )}
          {number && !sendsReceipt && !empty && (
            <a href={whatsAppLink(number, message)} onClick={() => onNumber?.(phone)} target="_blank" rel="noopener noreferrer" className={whatsAppClass}>
              <FaWhatsapp /> WhatsApp
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
};

export default SendMessageModal;
