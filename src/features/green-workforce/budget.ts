// Austin budget view: data and arithmetic. Every number carries a tag: S = sourced, D = derived (calculated here), A = assumption.
import type { Tag } from './data';

export type Household = 'single' | 'parent';
export type HousingKey = 'mit' | 'studio' | 'one' | 'two' | 'roommate';

export interface Line {
  key: string; label: string; covers: string;
  annual: Record<Household, number>; // dollars a year, Travis County, MIT Living Wage Calculator (page updated Feb 15, 2026)
}

// Sourced: MIT Living Wage Calculator, Travis County, "1 adult" and "1 adult, 1 child" columns. Housing is handled separately below.
export const LINES: Line[] = [
  { key: 'food', label: 'Food at home', covers: 'USDA Low-Cost Food Plan: a nutritious diet cooked at home. Eating out is not included.', annual: { single: 4159, parent: 6102 } },
  { key: 'health', label: 'Health care', covers: 'Insurance premiums (worker share) plus out-of-pocket costs for drugs, visits and supplies.', annual: { single: 3075, parent: 8955 } },
  { key: 'transport', label: 'Getting around', covers: 'Used car, gas, insurance, maintenance and some transit. Mostly a car-owner estimate.', annual: { single: 8465, parent: 9796 } },
  { key: 'phone', label: 'Phone and internet', covers: 'Lowest-cost home internet plan plus cell service.', annual: { single: 1479, parent: 1479 } },
  { key: 'fun', label: 'Entertainment, hobbies and pets', covers: 'MIT calls it civic engagement: admissions and fees, pets, hobbies, TV and audio, reading, some education costs.', annual: { single: 2583, parent: 4360 } },
  { key: 'other', label: 'Clothes, household goods and personal care', covers: 'Apparel, cleaning supplies, personal care, furniture and household equipment.', annual: { single: 4067, parent: 7395 } },
  { key: 'child', label: 'Child care', covers: 'Center-based care for one child. Only for the parent household.', annual: { single: 0, parent: 12786 } },
];

// Sourced: MIT housing line (HUD Fair Market Rent, 40th percentile gross rent, utilities included, no phone or internet).
export const MIT_HOUSING: Record<Household, number> = { single: 18213, parent: 22884 };

// Sourced: HUD Fair Market Rent for Austin, effective June 1, 2026 per the City of Austin Housing Department page. Monthly, gross rent with utilities.
export const FMR = { studio: 1447, one: 1530, two: 1817 };

export const HOUSING_OPTIONS: { key: HousingKey; label: string }[] = [
  { key: 'mit', label: 'Typical for this household (MIT)' },
  { key: 'studio', label: 'Studio at HUD fair market rent' },
  { key: 'one', label: 'One bedroom at HUD fair market rent' },
  { key: 'two', label: 'Two bedrooms at HUD fair market rent' },
  { key: 'roommate', label: 'Two bedrooms shared, half the rent' },
];

export function housingMonthly(h: Household, k: HousingKey): number {
  switch (k) {
    case 'studio': return FMR.studio;
    case 'one': return FMR.one;
    case 'two': return FMR.two;
    case 'roommate': return FMR.two / 2;
    default: return MIT_HOUSING[h] / 12;
  }
}
export function housingTag(k: HousingKey): Tag { return k === 'roommate' ? 'D' : 'S'; }

// Sourced: 2026 federal income tax, IRS Rev. Proc. 2025-32 (as tabulated by the Tax Foundation).
export type Filing = 'single' | 'hoh';
export const STD_DEDUCTION: Record<Filing, number> = { single: 16100, hoh: 24150 };
export const BRACKETS: Record<Filing, [number, number][]> = {
  single: [[12400, 0.10], [50400, 0.12], [105700, 0.22], [201775, 0.24], [256225, 0.32], [640600, 0.35], [Infinity, 0.37]],
  hoh: [[17700, 0.10], [67450, 0.12], [105700, 0.22], [201750, 0.24], [256200, 0.32], [640600, 0.35], [Infinity, 0.37]],
};
export const FICA_RATE = 0.0765; // Sourced: Social Security 6.2% plus Medicare 1.45%, worker share
export const MAX_ANNUAL = 150000; // Assumption: keeps pay under the Social Security wage base so FICA stays a flat rate
export const FILING: Record<Household, Filing> = { single: 'single', parent: 'hoh' }; // Assumption: a parent files as head of household

export function fedTax(gross: number, f: Filing): number {
  const taxable = Math.max(0, gross - STD_DEDUCTION[f]);
  let tax = 0, lo = 0;
  for (const [hi, rate] of BRACKETS[f]) {
    if (taxable > lo) tax += (Math.min(taxable, hi) - lo) * rate;
    lo = hi;
  }
  return tax;
}

export const HOURS_PER_WEEK = 40; // Assumption: full time, 52 paid weeks = 2,080 hours, the same basis as the Jobs pay check

export interface Row { key: string; label: string; covers: string; monthly: number; pct: number; tag: Tag }
export interface Result {
  grossYear: number; fed: number; fica: number; takeHomeMonth: number; grossMonth: number; fedMonth: number; ficaMonth: number;
  rows: Row[]; costMonth: number; left: number; leftPct: number; housingPct: number;
}

export function annualFromHourly(hr: number, hoursPerWeek = HOURS_PER_WEEK): number { return hr * hoursPerWeek * 52; }

export function calc(grossYearIn: number, h: Household, k: HousingKey, expenses: Record<string, number> = {}): Result {
  const grossYear = Math.min(Math.max(grossYearIn, 0), MAX_ANNUAL);
  const fed = fedTax(grossYear, FILING[h]);
  const fica = grossYear * FICA_RATE;
  const takeHomeMonth = (grossYear - fed - fica) / 12;
  const housing = housingMonthly(h, k);
  const base = [
    { key: 'housing', label: 'Lodging (rent and utilities)', covers: 'Rent plus electric, water and gas. HUD fair market rent is a benchmark rent, not a listing price.', monthly: housing, tag: housingTag(k) as Tag },
    ...LINES.filter(l => l.annual[h] > 0).map(l => ({ key: l.key, label: l.label, covers: l.covers, monthly: l.annual[h] / 12, tag: 'S' as Tag })),
  ];
  const rows: Row[] = base.map(r => {
    const edited = Number.isFinite(expenses[r.key]);
    const monthly = edited ? Math.max(0, expenses[r.key]) : r.monthly;
    return { ...r, monthly, tag: edited ? 'A' : r.tag, pct: takeHomeMonth > 0 ? monthly / takeHomeMonth : 0 };
  });
  const costMonth = rows.reduce((s, r) => s + r.monthly, 0);
  const left = takeHomeMonth - costMonth;
  return {
    grossYear, fed, fica, takeHomeMonth, grossMonth: grossYear / 12, fedMonth: fed / 12, ficaMonth: fica / 12,
    rows, costMonth, left, leftPct: takeHomeMonth > 0 ? left / takeHomeMonth : 0,
    housingPct: takeHomeMonth > 0 ? rows[0].monthly / takeHomeMonth : 0,
  };
}

// Reference wages (dollars an hour, full time)
export const MIT_LIVING_WAGE: Record<Household, number> = { single: 23.69, parent: 40.05 }; // Sourced: MIT, Travis County
export const MIT_TAX: Record<Household, number> = { single: 7237, parent: 9556 }; // Sourced: MIT, annual taxes at its own living wage, Travis County
export const CITY_LIVING_WAGE = 21.20; // Sourced via the plan: Travis County living wage in the UT report for the City of Austin
export const LADDER_WAGES = [15, 18, 20.5, 23.69, 28, 35, 45];
