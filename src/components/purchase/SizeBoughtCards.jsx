import React from 'react';
import { CYLINDER_COLORS, CylinderPicture } from '../stock/SizeStockCards';
import { formatCurrency } from '../../utils/helpers';

const sum = (list, key) => list.reduce((total, i) => total + Number(i[key] || 0), 0);

/**
 * One card per cylinder weight for the purchases shown on the page, so the page's filters apply.
 * caption names the big count, detail(rows of that weight) is the line under it.
 */
const SizeBoughtCards = ({ sizes, purchases, caption, detail, showMoney }) => {
  const rows = purchases.flatMap((p) => p.items);
  const cards = [...sizes]
    .sort((a, b) => Number(a.weight) - Number(b.weight))
    .map((size) => ({ size, mine: rows.filter((i) => Number(i.cylinder_size_id) === size.id) }))
    .filter((card) => card.size.status || card.mine.length);

  if (!cards.length) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {cards.map(({ size, mine }, i) => (
        <div key={size.id} className="card-premium flex items-center gap-4">
          <div className="h-[212px] w-24 shrink-0 flex items-end justify-center">
            <CylinderPicture color={CYLINDER_COLORS[i % CYLINDER_COLORS.length]} weight={Number(size.weight)} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black text-slate-900 dark:text-white">{Number(size.weight)} KG</p>
            <p className="text-xs font-bold text-slate-400 truncate">{size.name}</p>
            <p className="text-3xl font-black mt-2 text-slate-900 dark:text-white">{sum(mine, 'quantity')}</p>
            <p className="text-xs font-bold text-slate-500">{caption}</p>
            <p className="mt-2 text-xs font-bold">{detail(mine)}</p>
            {showMoney && <p className="mt-1 text-sm font-black text-slate-700 dark:text-slate-200">{formatCurrency(sum(mine, 'total_price'))}</p>}
          </div>
        </div>
      ))}
    </div>
  );
};

export default SizeBoughtCards;
