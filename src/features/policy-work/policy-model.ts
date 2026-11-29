import source from './initiatives-v2.5.json';

export interface Initiative {
  id: number;
  title: string;
  policyArea: string;
  venue: string;
  L: number;
  D: number;
  F: number;
  R: number;
  vestedRisk?: number;
  impactM: number;
  effort: number;
  problem: string;
  solution: string;
  whoItHelps: string;
  rationale: string;
  timeline?: string;
  impactRange?: string;
  emissionsNote?: string;
}

export const INITIAL_INITIATIVES: Initiative[] = source;
export const DEFAULT_WEIGHTS = { L: 35, D: 30, F: 20, R: 15 };
export const DEFAULT_CAPTURE_PENALTY = 0.5;

export function scoreInitiative(item: Initiative, weights = DEFAULT_WEIGHTS, alpha = DEFAULT_CAPTURE_PENALTY) {
  const sum = weights.L + weights.D + weights.F + weights.R;
  const pWin = sum > 0 ? (item.L * weights.L + item.D * weights.D + item.F * weights.F + item.R * weights.R) / (100 * sum) : 0;
  const adjustedPWin = pWin * (1 - alpha * (item.vestedRisk ?? 0));
  const evM = adjustedPWin * item.impactM;
  return { ...item, pWin, adjustedPWin, evM, roe: item.effort > 0 ? evM / item.effort : 0 };
}

export type ScoredInitiative = ReturnType<typeof scoreInitiative>;

export function directGhgTotal(items: Initiative[]) {
  return items.reduce((sum, item) => sum + (item.id === 9 ? 0 : source.find((record) => record.id === item.id)?.ghgMid ?? 0), 0);
}