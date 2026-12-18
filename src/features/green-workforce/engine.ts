import { CAREERS, GATES, POSTINGS, SKILLS } from './data';
import type { CareerKey, Metro, Posting, SkillKey } from './data';

export const gateHourly = (m: Metro): number => GATES[m].annual / 12 / 352; // Derived

export type GateStatus = 'Pass' | 'Fail pay' | 'Unknown pay';
export const gateStatus = (p: Posting, gate: number): GateStatus =>
  p.hr === null ? 'Unknown pay' : p.hr >= gate ? 'Pass' : 'Fail pay';

export interface JobFilter { metro: Metro | 'All'; career: CareerKey | 'All'; passOnly: boolean; minConf: number }

export interface JobRow extends Posting { gate: number; gstat: GateStatus }

export function findJobs(f: JobFilter, posts: Posting[] = POSTINGS): JobRow[] {
  return posts
    .filter(p => (f.metro === 'All' || p.metro === f.metro) && (f.career === 'All' || p.career === f.career))
    .map(p => { const gate = gateHourly(p.metro); return { ...p, gate, gstat: gateStatus(p, gate) }; })
    .filter(r => (!f.passOnly || r.gstat === 'Pass') && r.conf >= f.minConf)
    .sort((a, b) => (b.gstat === 'Pass' ? 1 : 0) - (a.gstat === 'Pass' ? 1 : 0) || b.score - a.score);
}

// ---------- Time and reliability ----------
// All scenario numbers are assumptions I chose; change them in one place.
export interface PlannerScenario { reportMin: number; commuteMin: number; prepMin: number }
export const PLANNER: PlannerScenario = { reportMin: 6 * 60 + 30, commuteMin: 40, prepMin: 70 }; // Assumption
export const latestWake = (s: PlannerScenario = PLANNER): number => s.reportMin - s.commuteMin - s.prepMin;

export function plannerScore(wakeMin: number, s: PlannerScenario = PLANNER): { score: number; buffer: number; note: string } {
  const buffer = latestWake(s) - wakeMin; // minutes to spare
  if (buffer < 0) return { score: 0, buffer, note: `You would arrive ${-buffer} minutes late.` };
  if (buffer < 10) return { score: 60, buffer, note: 'You arrive on time, but one slow step makes you late.' };
  if (buffer <= 60) return { score: 100, buffer, note: `You arrive on time with ${buffer} minutes to spare.` };
  return { score: 80, buffer, note: `You arrive on time, but you gave up ${buffer} minutes you could sleep.` };
}

export interface DayTask { id: string; label: string; dueMin: number }
export const DAY_TASKS: DayTask[] = [ // Assumption: an example day. dueMin = minutes after midnight, Friday item given a large number.
  { id: 'timesheet', label: 'Submit your timesheet (due Friday 5 pm)', dueMin: 5 * 1440 },
  { id: 'callback', label: 'Call a customer back (they asked for a call by noon)', dueMin: 12 * 60 },
  { id: 'safety', label: 'Sign the site safety check-in (closes at 7:00 am)', dueMin: 7 * 60 },
  { id: 'truck', label: 'Pick up the truck and tools (yard closes the pick-up line at 8:00 am)', dueMin: 8 * 60 },
];
export const bestOrder = (t: DayTask[] = DAY_TASKS): string[] => [...t].sort((a, b) => a.dueMin - b.dueMin).map(x => x.id);

export function orderScore(order: string[], t: DayTask[] = DAY_TASKS): number {
  const best = bestOrder(t); const n = best.length;
  let inv = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (best.indexOf(order[i]) > best.indexOf(order[j])) inv++;
  const maxInv = (n * (n - 1)) / 2;
  return Math.round(100 * (1 - inv / maxInv));
}

export interface Visit { planned: number; arrived: number } // minutes after midnight
export const GRACE_MIN = 5; // Assumption: arriving up to 5 minutes late counts as on time
export const MIN_VISITS = 3; // Assumption: fewer than 3 recorded visits is not enough to score
export function reliabilityScore(v: Visit[]): number | null {
  if (v.length < MIN_VISITS) return null;
  const onTime = v.filter(x => x.arrived - x.planned <= GRACE_MIN).length;
  return Math.round((100 * onTime) / v.length);
}

// ---------- Conversation judgment ----------
export interface Option { text: string; pts: 0 | 1 | 2 | 3; why: string }
export interface Scenario { id: string; skill: SkillKey; prompt: string; options: Option[] }
export function skillFromAnswers(skill: SkillKey, answers: Record<string, number>, items: Scenario[]): { score: number | null; answered: number; total: number } {
  const mine = items.filter(i => i.skill === skill);
  const got = mine.filter(i => answers[i.id] !== undefined);
  if (!got.length) return { score: null, answered: 0, total: mine.length };
  const pts = got.reduce((s, i) => s + i.options[answers[i.id]].pts, 0);
  return { score: Math.round((100 * pts) / (3 * got.length)), answered: got.length, total: mine.length };
}

// ---------- Talking about yourself ----------
export const TALK_CHECKS = ['Names the situation in one sentence', 'Says what you did, not what the team did', 'Gives a result or a number', 'Ends by asking a question'];
export function talkScore(selfChecks: boolean[], navigatorRating: number | null): { score: number; by: 'navigator' | 'self' } {
  if (navigatorRating !== null) return { score: Math.round((100 * navigatorRating) / 4), by: 'navigator' };
  return { score: Math.round((100 * selfChecks.filter(Boolean).length) / TALK_CHECKS.length), by: 'self' };
}

// ---------- Profile and gaps ----------
export interface CheckState { answers: (number | null)[]; formula: string; writeChecks: boolean[]; reply: string; navRating: number | null; locked: boolean }
export interface ReadState { picks: number[]; next: number | null; done: boolean }
export interface Evidence {
  wakeMin: number | null; order: string[] | null; visits: Visit[];
  answers: Record<string, number>; selfChecks: boolean[]; navRating: number | null; talked: boolean;
  claims: Record<string, number>; checks: Record<string, CheckState>; reading: Record<string, ReadState>;
}
export interface SkillResult { skill: SkillKey; score: number | null; evidence: number; of: number }

export function profile(e: Evidence, items: Scenario[]): SkillResult[] {
  const out: SkillResult[] = [];
  const parts: number[] = []; let ofTime = 3;
  if (e.wakeMin !== null) parts.push(plannerScore(e.wakeMin).score);
  if (e.order && e.order.length === DAY_TASKS.length) parts.push(orderScore(e.order));
  const rel = reliabilityScore(e.visits); if (rel !== null) parts.push(rel);
  out.push({ skill: 'time', score: parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : null, evidence: parts.length, of: ofTime });
  (['safety', 'customer', 'team', 'account'] as SkillKey[]).forEach(k => {
    const r = skillFromAnswers(k, e.answers, items); out.push({ skill: k, score: r.score, evidence: r.answered, of: r.total });
  });
  out.push({ skill: 'talk', score: e.talked ? talkScore(e.selfChecks, e.navRating).score : null, evidence: e.talked ? 1 : 0, of: 1 });
  return out;
}

export const TARGET: Record<1 | 2 | 3, number> = { 1: 45, 2: 60, 3: 75 }; // Assumption: score a job of this importance calls for
export interface Gap { skill: SkillKey; need: 1 | 2 | 3; target: number; score: number | null; gap: number | null }
export function gapsFor(career: CareerKey, res: SkillResult[]): Gap[] {
  return res.map(r => {
    const need = CAREERS[career].needs[r.skill]; const target = TARGET[need];
    return { skill: r.skill, need, target, score: r.score, gap: r.score === null ? null : target - r.score };
  }).sort((a, b) => (b.gap ?? -999) - (a.gap ?? -999) || b.need - a.need);
}
export const skillLabel = (k: SkillKey): string => SKILLS[k].label;

// ---------- Formula check (no eval: a small parser) ----------
const colN = (c: string) => c.toUpperCase().split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
export function evalFormula(f: string, cells: Record<string, number>): number | null {
  const src = f.trim();
  if (!src.startsWith('=')) return null;
  const t = src.slice(1).replace(/\s+/g, '').toUpperCase();
  let i = 0;
  const val = (ref: string): number => (cells[ref] === undefined ? 0 : cells[ref]);
  const range = (a: string, b: string): number[] => {
    const ma = /^([A-Z]+)(\d+)$/.exec(a); const mb = /^([A-Z]+)(\d+)$/.exec(b);
    if (!ma || !mb) throw new Error('range');
    const out: number[] = [];
    for (let c = colN(ma[1]); c <= colN(mb[1]); c++) for (let r = Number(ma[2]); r <= Number(mb[2]); r++) {
      let s = ''; let n = c; while (n > 0) { s = String.fromCharCode(65 + ((n - 1) % 26)) + s; n = Math.floor((n - 1) / 26); }
      out.push(val(s + r));
    }
    return out;
  };
  const expr = (): number => { let v = term(); while (t[i] === '+' || t[i] === '-') { const op = t[i++]; const r = term(); v = op === '+' ? v + r : v - r; } return v; };
  const term = (): number => { let v = fac(); while (t[i] === '*' || t[i] === '/') { const op = t[i++]; const r = fac(); if (op === '/' && r === 0) throw new Error('div0'); v = op === '*' ? v * r : v / r; } return v; };
  const fac = (): number => {
    if (t[i] === '-') { i++; return -fac(); }
    if (t[i] === '(') { i++; const v = expr(); if (t[i++] !== ')') throw new Error('paren'); return v; }
    const num = /^\d+(\.\d+)?/.exec(t.slice(i));
    if (num) { i += num[0].length; if (t[i] === '%') { i++; return Number(num[0]) / 100; } return Number(num[0]); }
    const fn = /^(SUM|AVERAGE|MAX|MIN)\(/.exec(t.slice(i));
    if (fn) {
      i += fn[0].length; const vals: number[] = [];
      for (;;) {
        const rg = /^([A-Z]+\d+):([A-Z]+\d+)/.exec(t.slice(i));
        if (rg) { i += rg[0].length; vals.push(...range(rg[1], rg[2])); } else vals.push(expr());
        if (t[i] === ',') { i++; continue; } if (t[i] === ')') { i++; break; } throw new Error('args');
      }
      if (!vals.length) throw new Error('empty');
      if (fn[1] === 'SUM') return vals.reduce((a, b) => a + b, 0);
      if (fn[1] === 'AVERAGE') return vals.reduce((a, b) => a + b, 0) / vals.length;
      return fn[1] === 'MAX' ? Math.max(...vals) : Math.min(...vals);
    }
    const ref = /^[A-Z]+\d+/.exec(t.slice(i));
    if (ref) { i += ref[0].length; return val(ref[0]); }
    throw new Error('token');
  };
  try { const v = expr(); return i === t.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
export function sheetPasses(f: string, cells: Record<string, number>, expected: number): { value: number | null; ok: boolean } {
  const value = evalFormula(f, cells);
  const usesCell = /[A-Za-z]+\d+/.test(f); // a typed-in total does not count
  return { value, ok: value !== null && usesCell && Math.abs(value - expected) < 1e-9 };
}

// ---------- Claim and show ----------
export function claimMessage(claimed: number, score: number, expected: number[]): string {
  const diff = score - expected[claimed];
  if (diff < -20) return 'The practice came out lower than you said. That is useful to know: pick a few things to practice.';
  if (diff > 20 && claimed <= 1) return 'The practice came out higher than you said. You may know more than you think.';
  return 'The practice matches what you said.';
}
export const READ_WEIGHT = 0.4; // Assumption: share of a scene's score that comes from the readings; the rest comes from the next step
export function sceneScore(picks: number[], readings: { plausible: boolean }[], nextPts: number | null): number | null {
  if (nextPts === null) return null;
  const P = readings.filter(r => r.plausible).length;
  const good = picks.filter(p => readings[p].plausible).length;
  const bad = picks.filter(p => !readings[p].plausible).length;
  const a = Math.max(0, (good - bad) / P);
  return Math.round(100 * (READ_WEIGHT * a + (1 - READ_WEIGHT) * (nextPts / 3)));
}
