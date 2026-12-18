import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FaChevronDown, FaSearch } from 'react-icons/fa';

// Every word typed must be found anywhere in the name or the phone: "ali 0301" or "1112" both work
const matches = (customer, query) => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const text = `${customer.name || ''} ${customer.phone || ''}`.toLowerCase();
  return words.every((w) => text.includes(w));
};

/**
 * Customer picker with a search box (replaces the plain dropdown, which only jumps by the first letter).
 * customers: [{ id, name, phone }]. value: customer id as text. onChange gets the id as text.
 * className: look of the closed box (pass the form's input class).
 */
const CustomerSelect = ({ customers, value, onChange, disabled = false, required = false, className = '' }) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);
  const searchRef = useRef(null);

  const selected = customers.find((c) => String(c.id) === String(value));
  const list = useMemo(() => customers.filter((c) => matches(c, query)), [customers, query]);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const pick = (customer) => {
    onChange(String(customer.id));
    close();
  };

  // Close on an outside click
  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) close();
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open]);

  // Keep the highlighted row in view while using the arrow keys
  useEffect(() => {
    if (!open) return;
    boxRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active, open]);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, list.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault(); // do not send the form
      if (list[active]) pick(list[active]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  return (
    <div className="relative" ref={boxRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${className} w-full flex items-center justify-between gap-2 text-left ${disabled ? '' : 'cursor-pointer'}`}
      >
        <span className={`truncate ${selected ? '' : 'text-slate-400 dark:text-slate-500'}`}>
          {selected ? `${selected.name} · ${selected.phone}` : 'Select customer'}
        </span>
        <FaChevronDown size={10} className="shrink-0 text-slate-400" />
      </button>

      {/* Lets the browser stop the form when no customer is chosen */}
      {required && <input tabIndex={-1} aria-hidden="true" required value={value || ''} onChange={() => {}} className="absolute left-0 bottom-0 w-full h-px opacity-0 pointer-events-none" />}

      {open && (
        <div className="absolute z-50 left-0 right-0 mt-1 min-w-[240px] bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-slate-100 dark:border-slate-800">
            <FaSearch size={12} className="text-slate-400 shrink-0" />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Search name or phone"
              className="w-full bg-transparent outline-none text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400"
            />
          </div>
          <ul role="listbox" className="max-h-56 overflow-y-auto py-1">
            {list.length === 0 && <li className="px-3 py-3 text-xs text-center text-slate-500 dark:text-slate-400">No customer found.</li>}
            {list.map((c, i) => (
              <li
                key={c.id}
                role="option"
                aria-selected={String(c.id) === String(value)}
                data-active={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(c)}
                className={`px-3 py-2 text-sm cursor-pointer flex justify-between gap-3 ${
                  i === active ? 'bg-slate-100 dark:bg-slate-800' : ''
                } ${String(c.id) === String(value) ? 'font-bold text-[#9B1C1C] dark:text-red-400' : 'text-slate-700 dark:text-slate-200'}`}
              >
                <span className="truncate">{c.name}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">{c.phone}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default CustomerSelect;
