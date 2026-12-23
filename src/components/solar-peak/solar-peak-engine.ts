// Pure calculations. No React.
import {
  BATTERY_ROUND_TRIP, DAYS, DEMAND_GROWTH, DISCHARGE_HOURS, PATHS, PATH_KEYS, SOLAR_2027_GOAL_MW,
  SOLAR_FY2025_MW, SPRING_DEMAND, SPRING_LOW, SUMMER_DEMAND, YEARS,
} from "./solar-peak-data";
import type { DayKey, PathKey } from "./solar-peak-data";

export interface Point { h: number; dem: number; sol: number; over: number; after: number }
export interface DayResult { mw: number; pts: Point[]; mwh: number; pow: number; worst: Point; room: number }

/** Installed local solar in MW for a buildout path and year (straight lines). */
export function installed(path: PathKey, year: number): number {
  const end = PATHS[path].end;
  if (path === "roofs") return SOLAR_FY2025_MW + ((end - SOLAR_FY2025_MW) * (year - 2025)) / 10;
  if (year <= 2027) return SOLAR_FY2025_MW + ((SOLAR_2027_GOAL_MW - SOLAR_FY2025_MW) * (year - 2025)) / 2;
  return SOLAR_2027_GOAL_MW + ((end - SOLAR_2027_GOAL_MW) * (year - 2027)) / 8;
}

/** Clear-sky output of 1 MW of solar in Austin at clock hour h. */
export function sunFrac(day: DayKey, h: number): number {
  const R = Math.PI / 180;
  const lat = 30.27 * R;
  const d = DAYS[day];
  const dec = 23.45 * Math.sin((2 * Math.PI * (284 + d.doy)) / 365) * R;
  const cz = (H: number) => Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const c = cz(15 * (h - d.noon) * R);
  return c > 0 ? d.frac * Math.pow(c / cz(0), 1.2) : 0;
}

/** One day in 15-minute steps. `low` is the 2026 lowest spring midday demand in MW. */
export function series(path: PathKey, day: DayKey, year: number, low: number): DayResult {
  const mw = installed(path, year);
  const growth = Math.pow(1 + DEMAND_GROWTH, year - 2026);
  const pts: Point[] = [];
  for (let q = 0; q < 96; q++) {
    const h = q / 4 + 0.125;
    const dem = day === "spring" ? SPRING_DEMAND[q] * (low / SPRING_LOW) * growth : SUMMER_DEMAND[q] * growth;
    const sol = mw * sunFrac(day, h);
    pts.push({ h, dem, sol, over: Math.max(0, sol - dem), after: dem });
  }
  let mwh = 0;
  let pow = 0;
  let worst = pts[48];
  let room = Infinity;
  for (const p of pts) {
    mwh += p.over * 0.25;
    pow = Math.max(pow, p.over);
    const s = sunFrac(day, p.h);
    if (p.sol / p.dem > worst.sol / worst.dem) worst = p;
    if (s > 0.05) room = Math.min(room, p.dem / s);
  }
  const back = (mwh * BATTERY_ROUND_TRIP) / (DISCHARGE_HOURS.end - DISCHARGE_HOURS.start);
  for (const p of pts) p.after = p.h >= DISCHARGE_HOURS.start && p.h < DISCHARGE_HOURS.end ? p.dem - back : p.dem;
  return { mw, pts, mwh, pow, worst, room };
}

/** Solar at the toughest 15 minutes of the day, every year, for all three paths. */
export function tenYears(day: DayKey, low: number): { demand: number[]; solar: Record<PathKey, number[]> } {
  const solar = {} as Record<PathKey, number[]>;
  for (const k of PATH_KEYS) solar[k] = YEARS.map((y) => series(k, day, y, low).worst.sol);
  // demand at the time solar is largest compared with it (every-roof timing)
  const demand = YEARS.map((y) => series("roofs", day, y, low).worst.dem);
  return { demand, solar };
}

export const fmt = (n: number): string => Math.round(n).toLocaleString("en-US");

export function niceMax(v: number): number {
  const step = v > 3000 ? 1000 : 500;
  return Math.ceil((v * 1.08) / step) * step;
}

export function clock(h: number): string {
  const m = Math.floor(h * 4) * 15;
  const H = Math.floor(m / 60);
  const M = m % 60;
  return `${H % 12 || 12}:${M < 10 ? "0" : ""}${M}${H < 12 ? " am" : " pm"}`;
}
