import React, { useEffect, useRef } from 'react';

/**
 * Normal table on desktop. On phones and tablets every row becomes a card (see .card-table in global.css).
 * The column headings are copied to each cell (data-label), so the card can show "Bill  Rs 500".
 * Use it exactly like <table>.
 */
const CardTable = ({ className = 'w-full', children }) => {
  const ref = useRef(null);

  // Runs after every render, so new rows get their labels too
  useEffect(() => {
    const table = ref.current;
    if (!table?.tHead) return;
    const heads = [...(table.tHead.rows[0]?.cells || [])].map((th) => th.textContent.trim());
    [...table.tBodies].forEach((body) =>
      [...body.rows].forEach((row) => {
        let col = 0;
        [...row.cells].forEach((cell) => {
          const wide = cell.colSpan > 1;
          const label = wide ? '' : heads[col] || '';
          const isActions = !wide && (!label || /^actions?$/i.test(label));
          cell.dataset.label = isActions ? '' : label;
          cell.dataset.cell = wide ? 'wide' : isActions ? 'actions' : 'value';
          col += cell.colSpan;
        });
      })
    );
  });

  return (
    <table ref={ref} className={`card-table ${className}`}>
      {children}
    </table>
  );
};

export default CardTable;
