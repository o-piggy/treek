"use client";

import { useState } from "react";

export type MonthPoint = {
  key: string; // "2026-12"
  label: string; // "Des"
  longLabel: string; // "Desember 2026"
  omzet: number;
  unit: number;
};

const W = 640;
const H = 240;
const PAD = { top: 24, right: 12, bottom: 28, left: 56 };
const PLOT_W = W - PAD.left - PAD.right;
const PLOT_H = H - PAD.top - PAD.bottom;
const BAR_MAX = 24;

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

/** Batas atas sumbu yang "bulat": 1, 2, 2.5, 5 × 10^n. */
function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** Kolom dengan ujung data membulat 4px dan pangkal persegi di baseline. */
function columnPath(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, h / 2, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

export function SalesChart({ data }: { data: MonthPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.omzet)));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const band = PLOT_W / data.length;
  const barW = Math.min(BAR_MAX, band * 0.5);
  const y = (v: number) => PAD.top + PLOT_H - (v / max) * PLOT_H;
  const last = data.length - 1;
  const cur = active === null ? null : data[active];

  return (
    <div>
      <div className="relative">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="block h-auto w-full"
          role="img"
          aria-label={`Omzet penjualan per bulan: ${data.map((d) => `${d.longLabel} ${rupiah.format(d.omzet)}`).join(", ")}`}
          onPointerLeave={() => setActive(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? "var(--viz-baseline)" : "var(--viz-grid)"}
                strokeWidth={1}
                shapeRendering="crispEdges"
              />
              <text
                x={PAD.left - 8}
                y={y(t)}
                textAnchor="end"
                dominantBaseline="middle"
                fontSize={11}
                fill="var(--viz-ink-2)"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {t === 0 ? "0" : compact.format(t)}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const cx = PAD.left + band * i + band / 2;
            const h = (d.omzet / max) * PLOT_H;
            const isActive = active === i;
            return (
              <g key={d.key}>
                {d.omzet > 0 && (
                  <path
                    d={columnPath(cx - barW / 2, y(d.omzet), barW, h)}
                    fill="var(--viz-series-1)"
                    opacity={active === null || isActive ? 1 : 0.55}
                  />
                )}
                {i === last && d.omzet > 0 && (
                  <text x={cx} y={y(d.omzet) - 6} textAnchor="middle" fontSize={11} fontWeight={600} fill="var(--viz-ink-1)">
                    {compact.format(d.omzet)}
                  </text>
                )}
                <text x={cx} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--viz-ink-2)">
                  {d.label}
                </text>
                {/* Area sentuh selebar pita, lebih besar dari batangnya */}
                <rect
                  x={PAD.left + band * i}
                  y={PAD.top}
                  width={band}
                  height={PLOT_H}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${d.longLabel}: ${rupiah.format(d.omzet)}, ${d.unit} unit`}
                  onPointerEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  onBlur={() => setActive(null)}
                  className="cursor-default outline-none focus-visible:stroke-slate-400"
                />
              </g>
            );
          })}
        </svg>

        {cur && active !== null && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-md border border-black/10 bg-surface px-3 py-2 text-xs shadow-sm"
            style={{
              left: `${((PAD.left + band * active + band / 2) / W) * 100}%`,
              top: 0,
            }}
          >
            <p className="text-sm font-semibold text-slate-900">{rupiah.format(cur.omzet)}</p>
            <p className="text-slate-500">
              {cur.longLabel} · {cur.unit} unit
            </p>
          </div>
        )}
      </div>

      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-slate-500 hover:text-slate-700">Lihat tabel</summary>
        <table className="mt-2 w-full text-left" style={{ fontVariantNumeric: "tabular-nums" }}>
          <thead className="text-xs text-slate-500">
            <tr>
              <th className="py-1 font-medium">Bulan</th>
              <th className="py-1 text-right font-medium">Unit</th>
              <th className="py-1 text-right font-medium">Omzet</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key} className="border-t border-slate-100">
                <td className="py-1">{d.longLabel}</td>
                <td className="py-1 text-right">{d.unit}</td>
                <td className="py-1 text-right">{rupiah.format(d.omzet)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
