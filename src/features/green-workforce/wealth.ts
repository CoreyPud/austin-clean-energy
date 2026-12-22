// Savings, net worth and retirement timing. Works in today's dollars (real terms) so inflation does not have to be guessed twice.
import { calc } from './budget';
import type { Household, HousingKey } from './budget';

// Sourced: Social Security Administration.
export const FRA = 67; // full retirement age for people born in 1960 or later
export const EARLIEST_CLAIM = 62;
export const LATEST_CLAIM = 70; // delayed credits stop at 70
export const BEND1 = 1340; // dollars of average indexed monthly earnings, 2027 bend points (latest published)
export const BEND2 = 8077;
export const DELAY_PER_MONTH = 2 / 3 / 100; // 8% a year
// Sourced anchor: benefit at 62 is 70% of the full benefit when FRA is 67. 5/9 of 1% a month for the first 36 months, 5/12 of 1% after that, gives exactly 30%.
export const EARLY_FIRST36 = 5 / 9 / 100;
export const EARLY_AFTER36 = 5 / 12 / 100;
export const CFPB_START_LOW = 500; // Sourced: CFPB suggests $500 to $1,000 as a starting emergency fund goal
export const CFPB_START_HIGH = 1000;

export function ssFactor(claimAge: number): number {
  const months = Math.round((claimAge - FRA) * 12);
  if (months >= 0) return 1 + Math.min(months, 36) * DELAY_PER_MONTH;
  const m = -months;
  return 1 - Math.min(m, 36) * EARLY_FIRST36 - Math.max(0, m - 36) * EARLY_AFTER36;
}

export function pia(aime: number): number {
  const a = Math.min(aime, BEND1) * 0.9 + Math.max(0, Math.min(aime, BEND2) - BEND1) * 0.32 + Math.max(0, aime - BEND2) * 0.15;
  return Math.floor(a * 10) / 10;
}

export function aimeFromEarnings(yearly: number[]): number {
  const top = [...yearly].sort((a, b) => b - a).slice(0, 35);
  return top.reduce((s, x) => s + x, 0) / (35 * 12);
}

export interface WealthIn {
  household: Household; housing: HousingKey; grossYear: number; costMonth: number; childMonth: number;
  age: number; yearsWorked: number; savePct: number; startSavings: number; startDebt: number;
  debtApr: number; debtPay: number; inflation: number; realReturn: number; realRaise: number; withdrawal: number;
}

export interface AgeRow {
  age: number; savings: number; debt: number; net: number; netNoGrowth: number;
  ssMonth: number; claimAge: number; need: number; ready: boolean;
}
export interface WealthOut { rows: AgeRow[]; saveMonth0: number; spendMonth: number; readyAge: number | null; ss67: number; }

const mRate = (annual: number) => Math.pow(1 + annual, 1 / 12) - 1;

export function plan(w: WealthIn): WealthOut {
  const last = LATEST_CLAIM;
  const years = Math.max(0, last - w.age);
  const grossAt = (y: number) => w.grossYear * Math.pow(1 + w.realRaise, y);
  const th = (y: number) => calc(grossAt(y), w.household, w.housing).takeHomeMonth;
  const realDebt = (1 + w.debtApr) / (1 + w.inflation) - 1; // debt interest in today's dollars
  const run = (ret: number) => {
    let s = w.startSavings, d = w.startDebt; const sv = [s], db = [d];
    for (let y = 0; y < years; y++) {
      const save = Math.max(0, w.savePct) * th(y);
      for (let m = 0; m < 12; m++) {
        s = s * (1 + mRate(ret)) + save;
        if (d > 0) { const i = d * mRate(realDebt); const p = Math.min(w.debtPay, d + i); d = d + i - p; }
      }
      sv.push(s); db.push(d);
    }
    return { sv, db };
  };
  const g = run(w.realReturn), n = run(0);
  const spendMonth = Math.max(0, w.costMonth - w.childMonth);
  const rows: AgeRow[] = [];
  let readyAge: number | null = null, ss67 = 0;
  for (let i = 0; i <= years; i++) {
    const age = w.age + i;
    const earn: number[] = [];
    for (let k = 0; k < w.yearsWorked; k++) earn.push(w.grossYear);
    for (let y = 0; y < i; y++) earn.push(grossAt(y));
    const claim = Math.min(LATEST_CLAIM, Math.max(EARLIEST_CLAIM, age));
    const ss = i === 0 ? 0 : pia(aimeFromEarnings(earn)) * ssFactor(claim);
    const bridge = Math.max(0, EARLIEST_CLAIM - age); // years before benefits can start, paid from savings with no growth (cautious)
    const need = i === 0 ? 0 : 12 * spendMonth * bridge + (12 * Math.max(0, spendMonth - ss)) / w.withdrawal;
    const ready = i > 0 && g.sv[i] >= need;
    if (ready && readyAge === null) readyAge = age;
    if (age === FRA && i > 0) ss67 = ss;
    rows.push({ age, savings: g.sv[i], debt: g.db[i], net: g.sv[i] - g.db[i], netNoGrowth: n.sv[i] - n.db[i], ssMonth: ss, claimAge: claim, need, ready });
  }
  return { rows, saveMonth0: Math.max(0, w.savePct) * th(0), spendMonth, readyAge, ss67 };
}
