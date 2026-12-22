// Credit helpers: score bands, utilization, loan payment.
// STAND-IN: written from the supplied Credit.tsx and upload notes because the original credit.ts was not in the upload. Replace with the supplied file when it arrives.

export const SCORE_MIN = 300;
export const SCORE_MAX = 850;

export interface Band { name: string; lo: number; hi: number }
// Sourced: FICO's published ranges, as stated in the supplied Credit.tsx.
export const BANDS: Band[] = [
  { name: 'Poor', lo: SCORE_MIN, hi: 579 },
  { name: 'Fair', lo: 580, hi: 669 },
  { name: 'Good', lo: 670, hi: 739 },
  { name: 'Very Good', lo: 740, hi: 799 },
  { name: 'Exceptional', lo: 800, hi: SCORE_MAX },
];
export const bandOf = (score: number): Band => BANDS.find(b => score <= b.hi) ?? BANDS[BANDS.length - 1];
export const nextBand = (score: number): Band | undefined => BANDS[BANDS.indexOf(bandOf(score)) + 1];

export interface Entry { id: number; date: string; score: number; model: string }
export interface Card { id: number; name: string; balance: number; limit: number }

// Share of a limit in use. With no limit entered there is nothing to divide by, so the result is not a number.
export const util = (balance: number, limit: number): number => (limit > 0 ? balance / limit : NaN);
export function totals(cards: Card[]): { balance: number; limit: number; util: number } {
  const balance = cards.reduce((s, c) => s + c.balance, 0);
  const limit = cards.reduce((s, c) => s + c.limit, 0);
  return { balance, limit, util: util(balance, limit) };
}
// Dollars to pay down so the balance is the target share of the limit.
export const paydownTo = (balance: number, limit: number, target: number): number => Math.max(0, balance - target * limit);

// Standard fixed-payment loan: monthly payment and total interest.
export function loanCost(principal: number, apr: number, months: number): { pmt: number; interest: number } {
  const r = apr / 12;
  const pmt = r === 0 ? principal / months : (principal * r) / (1 - Math.pow(1 + r, -months));
  return { pmt, interest: pmt * months - principal };
}

export interface Factor { key: string; name: string; weight: number; what: string; doThis: string }
// Weights sourced: FICO's published shares (35/30/15/10/10). The descriptions are stand-in wording.
export const FACTORS: Factor[] = [
  { key: 'pay', name: 'Payment history', weight: 35, what: 'Whether you have paid past credit accounts on time.', doThis: 'Pay at least the minimum on every account by the due date. Automatic payment helps.' },
  { key: 'owed', name: 'Amounts owed', weight: 30, what: 'How much you owe, including how much of your card limits you are using.', doThis: 'Keep card balances low compared with their limits.' },
  { key: 'length', name: 'Length of credit history', weight: 15, what: 'How long your accounts have been open.', doThis: 'Keep your oldest accounts open and in good standing.' },
  { key: 'new', name: 'New credit', weight: 10, what: 'How recently and how often you have applied for or opened credit.', doThis: 'Apply for new credit only when you need it.' },
  { key: 'mix', name: 'Credit mix', weight: 10, what: 'The kinds of credit you have, such as cards and loans.', doThis: 'Do not open accounts only to add variety.' },
];
