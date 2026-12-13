"use client";

import { useEffect, useRef, useState } from "react";

/**
 * One series against the period before (dashed), with a readout under the
 * pointer. Drawn at the box's own width.
 */
export function TrendChart({
  current,
  previous,
  labels,
  format,
  bars = false,
  label,
}: {
  current: (number | null)[];
  previous: (number | null)[];
  labels: string[];
  format: (value: number | null) => string;
  bars?: boolean;
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    setWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);

  const H = 240;
  const l = 64;
  const r = 10;
  const t = 12;
  const b = 26;
  const n = current.length;
  const values = [...current, ...previous].map((v) => v ?? 0);
  let max = Math.max(...values, 1);
  const mag = 10 ** Math.floor(Math.log10(max));
  max = (Math.ceil((max / mag) * 2) / 2) * mag;
  const W = Math.max(width, 200);
  const X = (i: number) => (bars ? l + ((i + 0.5) * (W - l - r)) / n : l + (i * (W - l - r)) / Math.max(n - 1, 1));
  const Y = (v: number | null) => t + (H - t - b) * (1 - (v ?? 0) / max);
  const line = (a: (number | null)[]) => a.map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join("");
  const ticks = n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : [0, n - 1];

  const pick = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || n === 0) return;
    const px = clientX - rect.left;
    let i = bars ? Math.floor((px - l) / ((W - l - r) / n)) : Math.round((px - l) / ((W - l - r) / Math.max(n - 1, 1)));
    i = Math.max(0, Math.min(n - 1, i));
    setAt(i);
  };

  return (
    <div ref={box} className="relative px-1 pb-1">
      {width > 0 && (
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={label}
          className="block touch-pan-y"
          onPointerMove={(event) => pick(event.clientX)}
          onPointerDown={(event) => pick(event.clientX)}
          onPointerLeave={() => setAt(null)}
        >
          {[0, 0.5, 1].map((k) => (
            <g key={k}>
              <line x1={l} x2={W - r} y1={Y(max * k)} y2={Y(max * k)} stroke="var(--border)" />
              <text x={l - 8} y={Y(max * k) + 4} textAnchor="end" fontSize="12" fill="var(--muted-foreground)">
                {format(max * k)}
              </text>
            </g>
          ))}
          {ticks.map((i, k) => (
            <text key={k} x={X(i)} y={H - 6} textAnchor={k === 0 ? "start" : k === ticks.length - 1 ? "end" : "middle"} fontSize="12" fill="var(--muted-foreground)">
              {labels[i]}
            </text>
          ))}
          {bars ? (
            current.map((v, i) => {
              const bw = Math.max(2, ((W - l - r) / n) * 0.62);
              return <rect key={i} x={X(i) - bw / 2} y={Y(v)} width={bw} height={Math.max(0, H - b - Y(v))} rx="2" fill="var(--suliko-default-color)" opacity={at === null || at === i ? 0.9 : 0.5} />;
            })
          ) : (
            <>
              <path d={`${line(current)}L${X(n - 1)},${H - b}L${X(0)},${H - b}Z`} fill="var(--suliko-default-color)" opacity="0.09" />
              <path d={line(current)} fill="none" stroke="var(--suliko-default-color)" strokeWidth="2.2" />
            </>
          )}
          <path d={line(previous)} fill="none" stroke="var(--muted-foreground)" strokeWidth="1.5" strokeDasharray="4 4" />
          {at !== null && (
            <>
              <line x1={X(at)} x2={X(at)} y1={t} y2={H - b} stroke="var(--muted-foreground)" opacity="0.5" />
              <circle cx={X(at)} cy={Y(current[at])} r="4" fill="var(--suliko-default-color)" />
            </>
          )}
        </svg>
      )}
      {at !== null && width > 0 && (
        <div
          className="bg-foreground text-background pointer-events-none absolute rounded-md px-2.5 py-1.5 text-[13px] leading-snug whitespace-nowrap"
          style={{ left: Math.min(Math.max(X(at), 90), W - 90), top: Math.max(Y(current[at]) - 8, 0), transform: "translate(-50%,-100%)" }}
        >
          <b>{labels[at]}</b>
          <br />
          {format(current[at])} <span className="opacity-70">before: {format(previous[at] ?? null)}</span>
        </div>
      )}
      <div className="text-muted-foreground flex flex-wrap gap-4 px-3 pt-1 pb-2 text-[13px]">
        <span>
          <i className="border-suliko-default-color mr-1.5 inline-block w-3.5 border-t-2 align-middle" />
          This period
        </span>
        <span>
          <i className="border-muted-foreground mr-1.5 inline-block w-3.5 border-t-2 border-dashed align-middle" />
          The period before
        </span>
      </div>
    </div>
  );
}
