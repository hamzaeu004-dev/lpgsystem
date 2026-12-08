import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Modal, Field, inputCls } from '../common/ui';
import { milkAPI } from '../../features/milk/milkAPI';
import { FormButtons } from '../common/FormParts';
import { MILK_TYPES } from './milkHelpers';

/** Today's sale rates. Old bills keep their own rate. */
const MilkRatesForm = ({ onClose }) => {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    milkAPI.getRates().then((res) => setForm(res.data)).catch(() => {});
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await milkAPI.saveRates({ cow: Number(form.cow), buffalo: Number(form.buffalo) });
      toast.success(res.message);
      onClose();
    } catch {
      setSaving(false);
    }
  };

  return (
    <Modal title="Milk Sale Rates" subtitle="Used for new sales. Old bills do not change." onClose={onClose}>
      {!form ? (
        <p className="py-6 text-center text-sm text-slate-500">Loading...</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {MILK_TYPES.map((t) => (
              <Field key={t.value} label={`${t.label} milk (per kg)`} required>
                <input type="number" required min="0" step="0.01" inputMode="decimal" value={form[t.value]}
                  onChange={(e) => setForm({ ...form, [t.value]: e.target.value })} className={inputCls} />
              </Field>
            ))}
          </div>
          <FormButtons onCancel={onClose} saving={saving} label="Save Rates" />
        </form>
      )}
    </Modal>
  );
};

export default MilkRatesForm;
