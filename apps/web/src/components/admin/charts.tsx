"use client";

import Link from "next/link";
import { useState } from "react";

export function SalesChart({ series, metric }: { series: { date: string; revenuePaise: number; orders: number; earningsPaise?: number }[]; metric: "revenue" | "orders" | "earnings" }) {
  const [hover, setHover] = useState<number | null>(null);
  const values = series.map((point) => metric === "orders" ? point.orders : metric === "earnings" ? (point.earningsPaise || 0) / 100 : point.revenuePaise / 100);
  const peak = Math.max(...values, 1);
  const quiet = values.every((value) => value === 0);
  const width = 640;
  const height = 200;
  const step = series.length > 1 ? width / (series.length - 1) : width;
  const points = values.map((value, index) => `${index * step},${height - (value / peak) * (height - 28) - 12}`);
  const line = points.join(" ");
  const area = series.length ? `0,${height} ${line} ${(series.length - 1) * step},${height}` : "";
  const active = hover === null ? null : series[hover];
  const ticks = [series[0], series[Math.floor((series.length - 1) / 2)], series[series.length - 1]].filter(Boolean);
  const money = metric !== "orders";
  const axis = (value: number) => money ? `₹${Math.round(value).toLocaleString("en-IN")}` : String(Math.round(value));
  return (
    <div className="min-w-0">
      <div className="flex min-w-0 gap-2">
        <div className="flex h-52 w-20 shrink-0 flex-col justify-between py-1 text-right text-[10px] leading-none text-[#8a8172]">
          <span>{axis(peak)}</span>
          <span>{axis(peak / 2)}</span>
          <span>{money ? "₹0" : "0"}</span>
        </div>
      <div className="relative min-w-0 flex-1">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-52 w-full max-w-full" role="img" aria-label="Sales trend">
          <line x1="0" y1="12" x2={width} y2="12" stroke="#f6f1e4" />
          <line x1="0" y1={height / 2} x2={width} y2={height / 2} stroke="#f6f1e4" />
          <line x1="0" y1={height - 1} x2={width} y2={height - 1} stroke="#f0eadc" />
          {area ? <polygon points={area} fill="#FFE58A" opacity="0.9" /> : null}
          {line ? <polyline className="kracs-line" points={line} fill="none" stroke="#1a1a1a" strokeWidth="2.5" /> : null}
          {series.map((point, index) => (
            <rect key={point.date} x={Math.max(0, index * step - step / 2)} y="0" width={Math.max(step, 8)} height={height} fill="transparent" onMouseEnter={() => setHover(index)} onMouseLeave={() => setHover(null)}>
              <title>{point.date}</title>
            </rect>
          ))}
        </svg>
        {quiet ? <p className="absolute inset-x-0 top-6 text-center text-sm text-[#8a8172]">No {metric === "orders" ? "orders" : metric === "earnings" ? "earnings" : "sales"} in this period.</p> : null}
        {active && hover !== null ? (
          <div className="kracs-pop pointer-events-none absolute z-10 rounded-xl border border-[#ece7dc] bg-white px-3 py-2 text-xs shadow-lg" style={{ left: `min(${(hover / Math.max(series.length - 1, 1)) * 80}%, calc(100% - 8rem))`, top: 4 }}>
            <p className="font-bold">{active.date}</p>
            <p>{metric === "orders" ? `${active.orders} orders` : `₹${Math.round((metric === "earnings" ? active.earningsPaise || 0 : active.revenuePaise) / 100).toLocaleString("en-IN")}`}</p>
          </div>
        ) : null}
      </div>
      </div>
      <p className="mt-1 truncate pl-24 text-center text-[11px] text-[#8a8172]">{ticks.map((tick) => tick?.date.slice(5)).filter(Boolean).join("  ·  ")}</p>
    </div>
  );
}

const colors = ["#16a34a", "#3b82f6", "#f5b400", "#ef4444", "#8b5cf6"];

export function StatusDonut({ rows, total, hrefFor, centerLabel = "Parts" }: { rows: { key: string; label: string; count: number }[]; total: number; hrefFor?: (key: string) => string; centerLabel?: string }) {
  const sum = rows.reduce((count, row) => count + row.count, 0);
  const safe = sum || 1;
  let angle = 0;
  const slices = rows.map((row, index) => {
    const start = angle;
    angle += (row.count / safe) * 360;
    return { ...row, start, color: colors[index] };
  });
  return (
    <div className="order-overview-body">
      <div className="mx-auto aspect-square w-full max-w-[7.5rem]">
        <svg viewBox="0 0 120 120" className="h-full w-full" role="img" aria-label={`${total} seller order parts`}>
          <circle cx="60" cy="60" r="42" fill="none" stroke="#f3efe4" strokeWidth="16" />
          {slices.map((slice) => slice.count ? (
            <circle key={slice.key} className="kracs-arc" style={{ ["--arc" as string]: (slice.count / safe) * 264 }} cx="60" cy="60" r="42" fill="none" stroke={slice.color} strokeWidth="16" strokeDashoffset={-(slice.start / 360) * 264} transform="rotate(-90 60 60)" />
          ) : null)}
          <text x="60" y="58" textAnchor="middle" fill="#1a1a1a" fontSize="18" fontWeight="800">{total}</text>
          <text x="60" y="74" textAnchor="middle" fill="#8a8172" fontSize="9">{centerLabel}</text>
        </svg>
      </div>
      <ul className="min-w-0 space-y-2">
        {slices.map((slice) => {
          const percent = sum ? Math.round((slice.count / sum) * 100) : 0;
          return (
            <li key={slice.key}>
              <Link prefetch={false} href={hrefFor ? hrefFor(slice.key) : `/admin/orders?bucket=${slice.key}`} className="grid grid-cols-[0.625rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-lg px-1 py-1 text-sm hover:bg-[#fafafa]">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: slice.color }} />
                <span className="min-w-0 break-words font-medium leading-5">{slice.label}</span>
                <span className="grid grid-cols-[2rem_2.5rem] items-baseline gap-1 text-right tabular-nums text-[#5c5344]">
                  <span className="font-semibold text-[#1a1a1a]">{slice.count}</span>
                  <span className="text-xs">{percent}%</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
