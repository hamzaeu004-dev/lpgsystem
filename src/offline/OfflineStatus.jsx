import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaCloudUploadAlt, FaTrash } from 'react-icons/fa';
import { Modal, fmt } from '../components/common/ui';
import { customerAPI } from '../features/customers/customerAPI';
import { cylinderAPI } from '../features/cylinders/cylinderAPI';
import { productAPI } from '../features/products/productAPI';
import { salePriceAPI } from '../features/salePrices/salePriceAPI';
import { shopAPI } from '../features/shops/shopAPI';
import { onQueueChange, queueItems, removeFromQueue, updateInQueue } from './queue';
import { sendQueue } from './sync';

// Lists the sale forms need, loaded once so they are there without internet
const prepareOffline = () => {
  [customerAPI.getAll, shopAPI.getAll, cylinderAPI.getSizes, cylinderAPI.getStock, salePriceAPI.getAll, productAPI.getAll]
    .forEach((load) => load?.().catch(() => {}));
};

const amountOf = (item) => {
  try {
    const body = JSON.parse(item.body);
    return body.amount ?? body.total_amount ?? body.paid_amount;
  } catch {
    return undefined;
  }
};

/** Header button: "Offline" and the entries waiting to be sent */
const OfflineStatus = () => {
  const [online, setOnline] = useState(navigator.onLine);
  const [items, setItems] = useState(queueItems);
  const [open, setOpen] = useState(false);

  const send = useCallback(async () => {
    const sent = await sendQueue();
    if (sent) toast.success(`${sent} offline ${sent > 1 ? 'entries' : 'entry'} sent to the server.`);
  }, []);

  useEffect(() => {
    const stop = onQueueChange(() => setItems(queueItems()));
    const up = () => {
      setOnline(true);
      send();
    };
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    const timer = setInterval(send, 30000);
    if (navigator.onLine) prepareOffline();
    send();
    return () => {
      stop();
      clearInterval(timer);
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, [send]);

  if (online && !items.length) return null;

  const retry = (item) => {
    updateInQueue(item.id, { error: null });
    send();
  };
  const discard = (item) => {
    if (window.confirm(`Delete this ${item.label.toLowerCase()}? It was never saved on the server.`)) removeFromQueue(item.id);
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Entries waiting to be sent"
        className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 cursor-pointer whitespace-nowrap">
        <FaCloudUploadAlt /> {online ? '' : 'Offline'}{items.length > 0 && ` ${items.length} pending`}
      </button>
      {open && (
        <Modal title="Waiting entries" subtitle="Saved on this device, not on the server yet" icon={FaCloudUploadAlt} onClose={() => setOpen(false)} maxWidth="max-w-lg">
          {items.length === 0 ? (
            <p className="text-sm text-center text-slate-500">Nothing is waiting.</p>
          ) : (
            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {items.map((item) => (
                <div key={item.id} className="flex items-start justify-between gap-3 px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700">
                  <div className="min-w-0">
                    <p className="text-sm font-bold">{item.label}{amountOf(item) ? ` · ${fmt(amountOf(item))}` : ''}</p>
                    <p className="text-[11px] text-slate-500">{new Date(item.savedAt).toLocaleString('en-GB')}</p>
                    {item.error && <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{item.error}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.error && (
                      <button type="button" onClick={() => retry(item)} className="text-xs font-bold text-emerald-600 underline cursor-pointer">Retry</button>
                    )}
                    <button type="button" onClick={() => discard(item)} title="Delete" className="p-1.5 text-rose-600 cursor-pointer"><FaTrash /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-end pt-4">
            <button type="button" onClick={send} disabled={!online || !items.length} className="btn-primary !text-xs cursor-pointer disabled:opacity-50">Send now</button>
          </div>
        </Modal>
      )}
    </>
  );
};

export default OfflineStatus;
