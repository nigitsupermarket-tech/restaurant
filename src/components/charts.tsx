"use client";
import { useState } from "react";
import { cx } from "@/components/ui";

/** Charts follow the dataviz rules: one hue for magnitude, thin rounded bars on a baseline, quiet grid, direct values on hover and in a table fallback. */
const INK = "#15803d"; // brand-700; validated as a lone series on white

export function Bars({ data, label, fmt = (n) => String(n), height = 150 }: { data: { key: string; value: number; tip?: string }[]; label: string; fmt?: (n: number) => string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value)); const w = 100 / Math.max(1, data.length);
  if (!data.length) return <p className="text-sm text-ink-variant">No data in this period.</p>;
  return (
    <figure aria-label={label}>
      <div className="relative" style={{ height }}>
        <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="h-full w-full" role="img" aria-label={label}>
          {[0.25, 0.5, 0.75].map((g) => <line key={g} x1="0" x2="100" y1={height - g * (height - 6)} y2={height - g * (height - 6)} stroke="#e5e7eb" strokeWidth="0.3" vectorEffect="non-scaling-stroke" />)}
          <line x1="0" x2="100" y1={height - 0.5} y2={height - 0.5} stroke="#9ca3af" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {data.map((d, i) => { const h = Math.max(d.value > 0 ? 2 : 0, (d.value / max) * (height - 8)); return <rect key={d.key} x={i * w + w * 0.18} width={w * 0.64} y={height - h - 1} height={h} rx={0.8} fill={INK} opacity={hover === null || hover === i ? 1 : 0.45} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}><title>{`${d.key}: ${d.tip ?? fmt(d.value)}`}</title></rect>; })}
        </svg>
        {hover !== null && <div className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2 rounded-md bg-ink px-2 py-1 text-xs text-white shadow">{data[hover].key}: <b>{data[hover].tip ?? fmt(data[hover].value)}</b></div>}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-outline"><span>{data[0].key}</span><span>{data[data.length - 1].key}</span></div>
    </figure>
  );
}

/** Ranked horizontal bars with the value written at the end of each (no legend needed: one series, direct labels). */
export function HBars({ rows, fmt = (n) => String(n), empty = "Nothing to show." }: { rows: { label: string; value: number; sub?: string }[]; fmt?: (n: number) => string; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="text-sm text-ink-variant">{empty}</p>;
  return (
    <ul className="space-y-2">{rows.map((r) => (
      <li key={r.label} className="text-sm">
        <div className="flex justify-between gap-3"><span className="truncate">{r.label}{r.sub && <span className="ml-1.5 text-xs text-outline">{r.sub}</span>}</span><b className="num shrink-0">{fmt(r.value)}</b></div>
        <div className="mt-1 h-2 rounded-full bg-gray-100"><div className={cx("h-2 rounded-full")} style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, background: INK }} /></div>
      </li>))}
    </ul>
  );
}
