import { useState } from 'react';

const DEFAULT_COLORS = ['#C81035', '#F4A27E', '#1D6F42', '#171717', '#9A3412', '#666666'];

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

/**
 * Pure SVG Donut/Pie chart with interactive hover legend.
 */
export function PieChart({ data = [], centerLabel = 'Total', emptyText = 'No data available yet' }) {
  const [hovered, setHovered] = useState(null);
  const items = data.filter((d) => Number(d.value) > 0);
  const total = items.reduce((sum, d) => sum + Number(d.value), 0);

  if (total === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-2xl bg-[#FFFDFC] text-xs font-medium text-[#888888] ring-1 ring-[#F2E9E5]">
        {emptyText}
      </div>
    );
  }

  let currentAngle = 0;
  const slices = items.map((item, idx) => {
    const val = Number(item.value);
    const sweep = (val / total) * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle;
    return {
      ...item,
      color: item.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
      pct: Math.round((val / total) * 100),
      startAngle,
      endAngle,
      idx,
    };
  });

  const activeSlice = hovered != null ? slices[hovered] : null;

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative h-44 w-44 shrink-0">
        <svg viewBox="0 0 160 160" className="h-full w-full">
          {slices.length === 1 ? (
            <circle
              cx="80"
              cy="80"
              r="70"
              fill={slices[0].color}
              onMouseEnter={() => setHovered(0)}
              onMouseLeave={() => setHovered(null)}
              className="edrive-pie-segment cursor-pointer transition-opacity"
            />
          ) : (
            slices.map((s) => (
              <path
                key={s.label}
                d={describeArc(80, 80, hovered === s.idx ? 75 : 70, s.startAngle, s.endAngle)}
                fill={s.color}
                stroke="#FFFFFF"
                strokeWidth="2"
                style={{ animationDelay: `${s.idx * 80}ms` }}
                onMouseEnter={() => setHovered(s.idx)}
                onMouseLeave={() => setHovered(null)}
                className="edrive-pie-segment cursor-pointer transition-all duration-150"
              />
            ))
          )}
          {/* Donut inner cutout */}
          <circle cx="80" cy="80" r="42" fill="#FFFFFF" />
        </svg>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-extrabold text-[#171717]">
            {activeSlice ? activeSlice.value : total}
          </span>
          <span className="max-w-[74px] truncate text-[10px] font-semibold uppercase tracking-wider text-[#666666]">
            {activeSlice ? activeSlice.label : centerLabel}
          </span>
        </div>
      </div>

      <ul className="w-full space-y-2 text-xs">
        {slices.map((s) => (
          <li
            key={s.label}
            onMouseEnter={() => setHovered(s.idx)}
            onMouseLeave={() => setHovered(null)}
            className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 transition ${
              hovered === s.idx ? 'bg-[#FCE6DC]/65' : 'bg-[#FFFDFC] ring-1 ring-[#F2E9E5]'
            }`}
          >
            <span className="flex items-center gap-2 font-semibold capitalize text-[#171717]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
              {s.label}
            </span>
            <span className="font-bold text-[#666666]">
              {s.value} <span className="font-normal text-[#888888]">({s.pct}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
