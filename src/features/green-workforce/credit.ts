// Credit score helpers. Pure functions, no network. Scores are typed in by the person and kept only in their browser.
export const SCORE_MIN = 300;
export const SCORE_MAX = 850;

export interface Band { name: string; lo: number; hi: number }
// FICO bands as published by myFICO (Understanding FICO Scores booklet).
export const BANDS: Band[] = [
  { name: 'Poor', lo: 300, hi: 579 },
  { name: 'Fair', lo: 580, hi: 669 },
  { name: 'Good', lo: 670, hi: 739 },
  { name: 'Very Good', lo: 740, hi: 799 },
  { name: 'Exceptional', lo: 800, hi: 850 },
];

export function bandOf(score: number): Band {
  return BANDS.find(b => score >= b.lo && score <= b.hi) ?? BANDS[0];
}
/** The next band up, with the score that reaches it, or null at the top. */
export function nextBand(score: number): Band | null {
  const i = BANDS.findIndex(b => score >= b.lo && score <= b.hi);
  return i >= 0 && i < BANDS.length - 1 ? BANDS[i + 1] : null;
}

export interface Factor { key: string; name: string; weight: number; what: string; doThis: string }
// Weights from myFICO "What's in your credit score".
export const FACTORS: Factor[] = [
  { key: 'pay', name: 'Payment history', weight: 35, what: 'Whether you paid past accounts on time.', doThis: 'Pay at least the minimum by the due date every month. Set up automatic payment for the minimum so a busy week cannot cost you.' },
  { key: 'owed', name: 'Amounts owed', weight: 30, what: 'How much you owe, including how much of your credit card limits you are using.', doThis: 'Pay card balances down. A common guideline is to use 30% or less of your limit, and lower is better. The calculator below shows the dollars.' },
  { key: 'len', name: 'Length of credit history', weight: 15, what: 'How long your accounts have been open.', doThis: 'Keep your oldest accounts open and in use for small purchases you pay off, if they have no fee.' },
  { key: 'new', name: 'New credit', weight: 10, what: 'How many accounts you opened recently and how many lenders checked your credit.', doThis: 'Apply only when you need the account, and not for several accounts at once.' },
  { key: 'mix', name: 'Credit mix', weight: 10, what: 'The kinds of credit you have, such as cards and installment loans.', doThis: 'Do not open a loan just for the mix. This is the smallest piece and not worth borrowing for.' },
];

export interface Card { id: number; name: string; balance: number; limit: number }
export const util = (balance: number, limit: number) => (limit > 0 ? balance / limit : NaN);
export function totals(cards: Card[]) {
  const balance = cards.reduce((s, c) => s + c.balance, 0);
  const limit = cards.reduce((s, c) => s + c.limit, 0);
  return { balance, limit, util: util(balance, limit) };
}
/** Dollars of balance to pay off so that utilization is at or below pct (0 to 1). */
export function paydownTo(balance: number, limit: number, pct: number): number {
  return Math.max(0, balance - pct * limit);
}

/** Monthly payment on a fixed loan, standard amortization. apr is a yearly rate (0.07 = 7%). */
export function payment(principal: number, apr: number, months: number): number {
  if (months <= 0) return 0;
  const r = apr / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}
export function loanCost(principal: number, apr: number, months: number) {
  const pmt = payment(principal, apr, months);
  return { pmt, interest: pmt * months - principal };
}

export interface Entry { id: number; date: string; score: number; model: string }
