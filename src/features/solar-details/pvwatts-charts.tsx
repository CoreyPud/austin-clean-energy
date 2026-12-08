// pvwatts-charts.tsx
// Dependency-free SVG charts. Colors come from CSS variables in pvwatts-admin.css so light and dark both work.
import React from "react";
import { MONTHS } from "./pvwatts-settings-data";
import type { WaterfallStep } from "./pvwatts-engine";

const fmt = (n: number, d = 0) => n.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });

interface Series { name: string; values: number[]; cls: string }

/** Grouped monthly bars. One or two series. */
export function MonthlyBars({ series, unit, label }: { series: Series[]; unit: string; label: string }) {
  const W = 640, H = 270, L = 48, R = 8, T = 24, B = 28;
  const max = Math.max(1e-9, ...series.flatMap(s => s.values));
  const nice = niceMax(max);
  const bw = (W - L - R) / 12;
  const gw = bw * 0.78 / series.length;
  return (
    <figure className="pva-fig">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} className="pva-svg">
        <title>{label}</title>
        {[0, 0.25, 0.5, 0.75, 1].map(f => {
          const y = T + (H - T - B) * (1 - f);
          return (<g key={f}>
            <line x1={L} x2={W - R} y1={y} y2={y} className="pva-grid" />
            <text x={L - 6} y={y + 3} textAnchor="end" className="pva-axis">{fmt(nice * f)}</text>
          </g>);
        })}
        {MONTHS.map((m, i) => (
          <g key={m}>
            {series.map((s, k) => {
              const v = s.values[i] ?? 0;
              const h = (H - T - B) * (v / nice);
              return (
                <rect key={s.name} x={L + i * bw + bw * 0.11 + k * gw} y={H - B - h} width={gw - 1} height={Math.max(0, h)} className={s.cls} rx={2}>
                  <title>{`${m} ${s.name}: ${fmt(v, 1)} ${unit}`}</title>
                </rect>
              );
            })}
            <text x={L + i * bw + bw / 2} y={H - 10} textAnchor="middle" className="pva-axis">{m}</text>
          </g>
        ))}
        <text x={4} y={10} className="pva-axis">{unit}</text>
      </svg>
      {series.length > 1 && (
        <figcaption className="pva-legend">
          {series.map(s => <span key={s.name}><i className={`pva-swatch ${s.cls}`} />{s.name}</span>)}
        </figcaption>
      )}
    </figure>
  );
}

/** Energy flow from nameplate-on-irradiance down to AC output. */
export function LossWaterfall({ steps }: { steps: WaterfallStep[] }) {
  const W = 640, rowH = 34, L = 190, R = 70, T = 8;
  const H = T + rowH * steps.length + 8;
  const top = Math.max(1e-9, steps[0]?.kwh ?? 1);
  const scale = (W - L - R) / top;
  let running = 0;
  return (
    <figure className="pva-fig">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Annual energy from nameplate on irradiance to AC output" className="pva-svg">
        <title>Annual energy from nameplate on irradiance to AC output</title>
        {steps.map((st, i) => {
          const y = T + i * rowH;
          let x0: number, x1: number, cls: string;
          if (st.kind === "total") { x0 = 0; x1 = st.kwh; running = st.kwh; cls = "pva-bar-total"; }
          else { const before = running; running += st.kwh; x0 = Math.min(before, running); x1 = Math.max(before, running); cls = st.kwh >= 0 ? "pva-bar-gain" : "pva-bar-loss"; }
          const px = L + x0 * scale, w = Math.max(1.5, (x1 - x0) * scale);
          return (
            <g key={st.label}>
              <text x={L - 8} y={y + 18} textAnchor="end" className="pva-axis">{st.label}</text>
              <rect x={px} y={y + 4} width={w} height={rowH - 12} className={cls} rx={2}>
                <title>{`${st.label}: ${fmt(st.kwh)} kWh`}</title>
              </rect>
              <text x={Math.min(W - 4, px + w + 6)} y={y + 18} className="pva-axis">{st.kind === "delta" ? fmt(st.kwh) : fmt(st.kwh)}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="pva-legend">
        <span><i className="pva-swatch pva-bar-total" />Energy (kWh)</span>
        <span><i className="pva-swatch pva-bar-loss" />Loss</span>
        <span><i className="pva-swatch pva-bar-gain" />Gain</span>
      </figcaption>
    </figure>
  );
}

/** AC power across the representative day of one month. */
export function DayProfile({ kw, month, acRating }: { kw: number[]; month: number; acRating: number }) {
  const W = 640, H = 210, L = 48, R = 8, T = 24, B = 26;
  const nice = niceMax(Math.max(acRating, ...kw));
  const bw = (W - L - R) / 24;
  const yRating = T + (H - T - B) * (1 - acRating / nice);
  return (
    <figure className="pva-fig">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`AC power by hour on a typical ${MONTHS[month]} day`} className="pva-svg">
        <title>{`AC power by hour on a typical ${MONTHS[month]} day`}</title>
        {[0, 0.5, 1].map(f => {
          const y = T + (H - T - B) * (1 - f);
          return (<g key={f}><line x1={L} x2={W - R} y1={y} y2={y} className="pva-grid" /><text x={L - 6} y={y + 3} textAnchor="end" className="pva-axis">{fmt(nice * f, 1)}</text></g>);
        })}
        {kw.map((v, h) => {
          const bh = (H - T - B) * (v / nice);
          return <rect key={h} x={L + h * bw + 1} y={H - B - bh} width={bw - 2} height={Math.max(0, bh)} className="pva-bar-total"><title>{`${h}:00 ${fmt(v, 2)} kW`}</title></rect>;
        })}
        <line x1={L} x2={W - R} y1={yRating} y2={yRating} className="pva-rating" />
        <text x={W - R} y={yRating - 4} textAnchor="end" className="pva-axis">inverter AC rating {fmt(acRating, 2)} kW</text>
        {[0, 6, 12, 18, 23].map(h => <text key={h} x={L + h * bw + bw / 2} y={H - 8} textAnchor="middle" className="pva-axis">{h}:00</text>)}
        <text x={4} y={10} className="pva-axis">kW</text>
      </svg>
    </figure>
  );
}

function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
