// Hand-drawn SVG charts. No chart library.
import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { PATHS, PATH_KEYS, YEARS } from "./solar-peak-data";
import type { PathKey } from "./solar-peak-data";
import { clock, fmt, niceMax } from "./solar-peak-engine";
import type { DayResult } from "./solar-peak-engine";

function useWidth() {
  const ref = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(Math.max(300, Math.round(el.clientWidth || 720)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

const ticks = (max: number) => {
  const step = max > 3000 ? 1000 : 500;
  return Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step);
};

export function DayChart({ result }: { result: DayResult }) {
  const { ref, width: W } = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const L = 44, R = W - 10, T = 18, B = 290;
  const pts = result.pts;
  const max = niceMax(Math.max(...pts.map((p) => Math.max(p.dem, p.sol))));
  const x = (h: number) => L + ((R - L) * h) / 24;
  const y = (v: number) => B - ((B - T) * v) / max;
  const line = (k: "dem" | "sol" | "after") =>
    pts.map((p, i) => `${i ? "L" : "M"}${x(p.h).toFixed(1)} ${y(p[k]).toFixed(1)}`).join("");
  const move = (ev: PointerEvent<SVGSVGElement>) => {
    const box = ev.currentTarget.getBoundingClientRect();
    const px = ((ev.clientX - box.left) * W) / box.width;
    setHover(Math.max(0, Math.min(95, Math.floor(((px - L) / (R - L)) * 96))));
  };
  const p = hover === null ? null : pts[hover];
  return (
    <>
      <svg ref={ref} viewBox={`0 0 ${W} 320`} role="img" aria-label="Demand and local solar across one day in 15-minute steps"
        onPointerMove={move} onPointerDown={move}>
        {ticks(max).map((v) => (
          <g key={v}>
            <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="var(--sp-line)" />
            <text x={L - 6} y={y(v) + 4} textAnchor="end">{fmt(v)}</text>
          </g>
        ))}
        {([[0, "12 am"], [6, "6 am"], [12, "noon"], [18, "6 pm"], [24, "12 am"]] as [number, string][]).map(([h, label]) => (
          <text key={h} x={x(h)} y={B + 18} textAnchor={h === 0 ? "start" : h === 24 ? "end" : "middle"}>{label}</text>
        ))}
        <text x={L} y={T - 2}>MW</text>
        <path d={`M${x(pts[0].h)} ${y(0)}L${line("sol").slice(1)}L${x(pts[95].h)} ${y(0)}Z`} fill="var(--sp-sunfill)" stroke="var(--sp-sun)" strokeWidth={2} />
        {pts.map((q) => q.over > 0 && (
          <rect key={q.h} x={x(q.h - 0.125)} width={(R - L) / 96 + 0.3} y={y(q.sol)} height={Math.max(0, y(q.dem) - y(q.sol))} fill="var(--sp-overfill)" />
        ))}
        <path d={line("dem")} fill="none" stroke="var(--sp-dem)" strokeWidth={2.5} />
        {result.mwh > 0.5 && <path d={line("after")} fill="none" stroke="var(--sp-dem)" strokeWidth={1.5} strokeDasharray="5 4" opacity={0.75} />}
        {p && <line x1={x(p.h)} x2={x(p.h)} y1={T} y2={B} stroke="var(--sp-mute)" />}
      </svg>
      <div className="sp-read">
        {p
          ? `${clock(p.h - 0.125)}: demand ${fmt(p.dem)} MW, local solar ${fmt(p.sol)} MW${p.over > 0 ? `, extra ${fmt(p.over)} MW` : ""}`
          : "Point at or tap the chart to read any 15 minutes."}
      </div>
    </>
  );
}

export function TenYearChart({ demand, solar, year }: { demand: number[]; solar: Record<PathKey, number[]>; year: number }) {
  const { ref, width: W } = useWidth();
  const L = 44, R = W - 44, T = 14, B = 250;
  const max = niceMax(Math.max(...demand, ...solar.roofs));
  const x = (i: number) => L + ((R - L) * i) / 9;
  const y = (v: number) => B - ((B - T) * v) / max;
  const path = (a: number[]) => a.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v)}`).join("");
  const labelOffset: Record<PathKey, number> = { goal: 9, stretch: -1, roofs: 4 };
  return (
    <svg ref={ref} viewBox={`0 0 ${W} 280`} role="img" aria-label="Peak local solar for three buildouts against low midday demand, 2026 to 2035">
      {ticks(max).map((v) => (
        <g key={v}>
          <line x1={L} x2={R} y1={y(v)} y2={y(v)} stroke="var(--sp-line)" />
          <text x={L - 6} y={y(v) + 4} textAnchor="end">{fmt(v)}</text>
        </g>
      ))}
      {YEARS.map((yr, i) => i % 3 === 0 && <text key={yr} x={x(i)} y={B + 18} textAnchor="middle">{yr}</text>)}
      <path d={path(demand)} fill="none" stroke="var(--sp-mute)" strokeWidth={2.5} strokeDasharray="7 5" />
      {PATH_KEYS.map((k) => (
        <g key={k}>
          <path d={path(solar[k])} fill="none" stroke={PATHS[k].color} strokeWidth={2.5} />
          {solar[k].map((v, i) => (
            <circle key={i} cx={x(i)} cy={y(v)} r={4} fill={PATHS[k].color}>
              <title>{`${PATHS[k].name}, ${YEARS[i]}: ${fmt(v)} MW of solar`}</title>
            </circle>
          ))}
          <text x={R + 6} y={y(solar[k][9]) + labelOffset[k]}>{fmt(solar[k][9])}</text>
        </g>
      ))}
      <line x1={x(year - 2026)} x2={x(year - 2026)} y1={T} y2={B} stroke="var(--sp-mute)" opacity={0.5} />
    </svg>
  );
}
