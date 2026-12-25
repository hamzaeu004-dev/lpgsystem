import React, { useId } from 'react';

export const CYLINDER_COLORS = ['#1d4ed8', '#b91c1c', '#166534', '#7c3aed', '#c2410c'];

// Level = share of this weight's cylinders that are filled
const levelOf = (percent, total) => {
  if (!total) return { label: 'No Stock', color: '#94a3b8' };
  if (percent === 0) return { label: 'All Empty', color: '#dc2626' };
  if (percent >= 75) return { label: 'Full Stock', color: '#16a34a' };
  if (percent >= 40) return { label: 'Half Stock', color: '#2563eb' };
  return { label: 'Low Stock', color: '#ea580c' };
};

/** Drawing size by weight: a heavier cylinder looks bigger. `body` is the height of the steel shell. */
const shapeOf = (weight) => {
  if (weight >= 30) return { body: 200, width: 74 };  // 45.4 kg: tall
  if (weight >= 14) return { body: 108, width: 86 };  // 15 kg
  if (weight >= 10) return { body: 90, width: 74 };   // 11.8 kg
  return { body: 66, width: 62 };                     // small ones
};

/** A realistic LPG cylinder: round steel body, handle ring, brass valve and foot ring */
export const CylinderPicture = ({ color, weight }) => {
  const id = useId().replace(/:/g, '');
  const { body, width } = shapeOf(weight);
  const top = 30;                   // where the shoulder dome starts
  const bottom = top + body + 36;   // end of the lower dome
  const height = bottom + 20;
  const shell = `M8 ${top + 30} C8 ${top + 8} 26 ${top} 50 ${top} C74 ${top} 92 ${top + 8} 92 ${top + 30} V${bottom - 18} C92 ${bottom - 4} 74 ${bottom} 50 ${bottom} C26 ${bottom} 8 ${bottom - 4} 8 ${bottom - 18} Z`;
  const collar = 'M25 40 L27 12 Q28 6 36 5 Q50 2 64 5 Q72 6 73 12 L75 40 Q50 32 25 40 Z M33 13 Q50 9 67 13 L68 25 Q50 21 32 25 Z';
  const foot = `M20 ${bottom - 7} Q50 ${bottom + 1} 80 ${bottom - 7} L82 ${bottom + 12} Q50 ${bottom + 20} 18 ${bottom + 12} Z`;
  const seam = (y) => (
    <g fill="none">
      <path d={`M8 ${y} Q50 ${y + 9} 92 ${y}`} stroke="#000" strokeOpacity="0.35" strokeWidth="1.6" />
      <path d={`M8 ${y + 2} Q50 ${y + 11} 92 ${y + 2}`} stroke="#fff" strokeOpacity="0.25" strokeWidth="1" />
    </g>
  );

  return (
    <svg viewBox={`0 0 100 ${height}`} width={width} height={(width * height) / 100} className="shrink-0" role="img" aria-label={`${weight} kg cylinder`}>
      <defs>
        {/* Light from the left: dark edges and a shine make the steel look round */}
        <linearGradient id={`${id}s`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#000" stopOpacity="0.5" />
          <stop offset="0.14" stopColor="#000" stopOpacity="0.1" />
          <stop offset="0.3" stopColor="#fff" stopOpacity="0.45" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="0.72" stopColor="#000" stopOpacity="0.1" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#7c5a10" />
          <stop offset="0.35" stopColor="#fde68a" />
          <stop offset="1" stopColor="#8a6212" />
        </linearGradient>
      </defs>

      {/* Shadow on the floor */}
      <ellipse cx="50" cy={bottom + 14} rx="44" ry="5" fill="#000" opacity="0.18" />

      <path d={foot} fill={color} />
      <path d={foot} fill={`url(#${id}s)`} />
      <path d={foot} fill="#000" opacity="0.18" />
      <ellipse cx="34" cy={bottom + 6} rx="5" ry="3" fill="#000" opacity="0.4" />
      <ellipse cx="66" cy={bottom + 6} rx="5" ry="3" fill="#000" opacity="0.4" />

      <path d={shell} fill={color} />
      <path d={shell} fill={`url(#${id}s)`} />
      {seam(top + 30)}
      {seam(bottom - 26)}

      {/* Brass valve inside the handle ring */}
      <rect x="44" y="24" width="12" height="10" fill={`url(#${id}b)`} />
      <rect x="41" y="18" width="18" height="7" rx="1.5" fill={`url(#${id}b)`} />
      <rect x="55" y="26" width="8" height="5" rx="1" fill={`url(#${id}b)`} />
      <rect x="46" y="12" width="8" height="6" rx="2" fill="#374151" />

      <path d={collar} fill={color} fillRule="evenodd" />
      <path d={collar} fill={`url(#${id}s)`} fillRule="evenodd" />
      <path d="M27 12 Q28 6 36 5 Q50 2 64 5 Q72 6 73 12" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.5" />

      <text x="50" y={top + 30 + (body - 26) / 2} textAnchor="middle" fill="#fff" fontSize="19" fontWeight="900" letterSpacing="1">LPG</text>
      <text x="50" y={top + 47 + (body - 26) / 2} textAnchor="middle" fill="#fff" fillOpacity="0.85" fontSize="12" fontWeight="700">{weight} KG</text>
    </svg>
  );
};

const Ring = ({ percent, level }) => {
  const length = 2 * Math.PI * 50;
  return (
    <div className="relative w-32 h-32 shrink-0">
      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
        <circle cx="60" cy="60" r="50" fill="none" strokeWidth="11" className="stroke-slate-200 dark:stroke-slate-700" />
        {percent > 0 && (
          <circle cx="60" cy="60" r="50" fill="none" stroke={level.color} strokeWidth="11"
            strokeDasharray={`${(length * percent) / 100} ${length}`} />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-black text-slate-900 dark:text-white">{percent}%</span>
        <span className="text-[11px] font-bold" style={{ color: level.color }}>{level.label}</span>
      </div>
    </div>
  );
};

/** One card per cylinder weight: how many are filled and how many are empty. */
const SizeStockCards = ({ sizes, stocks }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
    {sizes.map((size, i) => {
      const rows = stocks.filter((s) => s.cylinder_size_id === size.id);
      const sum = (key) => rows.reduce((total, s) => total + Number(s[key] || 0), 0);
      const filled = sum('filled_quantity');
      const empty = sum('empty_quantity');
      const total = filled + empty;
      // Never show 0% or 100% while some cylinders of the other kind are there
      const percent = !filled ? 0 : !empty ? 100 : Math.min(99, Math.max(1, Math.round((filled / total) * 100)));

      return (
        <div key={size.id} className="card-premium flex flex-col items-center">
          <span className="px-4 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-sm font-black text-slate-800 dark:text-white">
            {Number(size.weight)} KG
          </span>
          <span className="text-xs font-bold text-slate-400 mt-1">{size.name}</span>
          {/* Same height on every card, so the cylinders stand on one line and their sizes can be compared */}
          <div className="flex items-center justify-center gap-4 mt-3 w-full">
            <div className="h-[208px] w-24 flex items-end justify-center">
              <CylinderPicture color={CYLINDER_COLORS[i % CYLINDER_COLORS.length]} weight={Number(size.weight)} />
            </div>
            <Ring percent={percent} level={levelOf(percent, total)} />
          </div>
          <div className="grid grid-cols-3 w-full mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
            <div>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{filled}</p>
              <p className="text-xs font-bold text-slate-500">Filled</p>
            </div>
            <div>
              <p className="text-2xl font-black text-rose-600 dark:text-rose-400">{empty}</p>
              <p className="text-xs font-bold text-slate-500">Empty</p>
            </div>
            <div>
              <p className="text-2xl font-black text-slate-900 dark:text-white">{total}</p>
              <p className="text-xs font-bold text-slate-500">Total</p>
            </div>
          </div>
        </div>
      );
    })}
  </div>
);

export default SizeStockCards;
