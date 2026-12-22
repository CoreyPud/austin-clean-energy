import { useEffect, useMemo, useState } from 'react';
import { Tag } from './Tag';
import { BANDS, FACTORS, SCORE_MAX, SCORE_MIN, bandOf, loanCost, nextBand, paydownTo, totals, util } from './credit';
import type { Card, Entry } from './credit';

const KEY = 'tgwc-credit-v1';
const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.round(Math.abs(n)).toLocaleString()}`;
const pct = (x: number) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : 'no limit entered');
const numIn = (s: string, d: number, lo: number, hi: number) => { const v = parseFloat(s); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
const today = () => new Date().toISOString().slice(0, 10);

interface Saved { entries: Entry[]; cards: Card[]; goal: string }
function load(): Saved {
  try {
    const s = localStorage.getItem(KEY);
    if (s) { const j = JSON.parse(s); return { entries: Array.isArray(j.entries) ? j.entries : [], cards: Array.isArray(j.cards) ? j.cards : [], goal: typeof j.goal === 'string' ? j.goal : '670' }; }
  } catch { /* storage can be blocked */ }
  return { entries: [], cards: [], goal: '670' };
}

type Sit = 'none' | 'late' | 'high' | 'keep';
const SITS: [Sit, string][] = [['none', 'I have little or no credit history'], ['late', 'I have late payments or collections'], ['high', 'My card balances are high'], ['keep', 'My score is fine and I want to keep it']];

function Chart({ entries }: { entries: Entry[] }) {
  const W = 600, H = 230, L = 44, R = 12, T = 12, B = 30;
  const pts = entries.map(e => ({ t: new Date(e.date + 'T12:00:00').getTime(), s: e.score, d: e.date }));
  const mn = Math.min(...pts.map(p => p.s)), mx = Math.max(...pts.map(p => p.s));
  const lo = Math.max(SCORE_MIN, Math.floor((mn - 30) / 10) * 10), hi0 = Math.min(SCORE_MAX, Math.ceil((mx + 30) / 10) * 10);
  const hi = Math.min(SCORE_MAX, Math.max(hi0, lo + 100));
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const x = (t: number) => (t1 === t0 ? L + (W - L - R) / 2 : L + ((t - t0) / (t1 - t0)) * (W - L - R));
  const y = (s: number) => T + (1 - (s - lo) / (hi - lo)) * (H - T - B);
  const lines = BANDS.slice(1).map(b => b.lo).filter(v => v > lo && v < hi);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Your logged scores from ${pts[0].d} to ${pts[pts.length - 1].d}, between ${mn} and ${mx}. The table below lists every entry.`} style={{ width: '100%', height: 'auto', maxWidth: 640 }}>
      {lines.map(v => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray="4 4" />
          <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{v}</text>
        </g>
      ))}
      <text x={L - 6} y={y(lo) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{lo}</text>
      <text x={L - 6} y={y(hi) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{hi}</text>
      <polyline fill="none" stroke="var(--bar)" strokeWidth="2.5" points={pts.map(p => `${x(p.t)},${y(p.s)}`).join(' ')} />
      {pts.map((p, i) => <circle key={i} cx={x(p.t)} cy={y(p.s)} r="4.5" fill="var(--bar)" stroke="var(--card)" strokeWidth="1.5" />)}
      <text x={x(t0)} y={H - 8} textAnchor={t1 === t0 ? 'middle' : 'start'} fontSize="11" fill="var(--muted)">{pts[0].d}</text>
      {t1 !== t0 && <text x={x(t1)} y={H - 8} textAnchor="end" fontSize="11" fill="var(--muted)">{pts[pts.length - 1].d}</text>}
    </svg>
  );
}

export function Credit() {
  const init = useMemo(load, []);
  const [entries, setEntries] = useState<Entry[]>(init.entries);
  const [cards, setCards] = useState<Card[]>(init.cards);
  const [goal, setGoal] = useState(init.goal);
  const [date, setDate] = useState(today());
  const [score, setScore] = useState('');
  const [model, setModel] = useState('FICO');
  const [sit, setSit] = useState<Sit>('none');
  const [loan, setLoan] = useState('15000');
  const [months, setMonths] = useState('60');
  const [aprA, setAprA] = useState('7');
  const [aprB, setAprB] = useState('14');

  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify({ entries, cards, goal })); } catch { /* ignore */ } }, [entries, cards, goal]);

  const sorted = useMemo(() => [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.id - b.id)), [entries]);
  const scoreN = parseInt(score, 10);
  const scoreOk = Number.isFinite(scoreN) && scoreN >= SCORE_MIN && scoreN <= SCORE_MAX;
  const add = () => {
    if (!scoreOk || !date) return;
    setEntries(e => [...e.slice(-59), { id: Date.now(), date, score: scoreN, model }]);
    setScore('');
  };
  const last = sorted[sorted.length - 1];
  const prev = sorted.length > 1 ? sorted[sorted.length - 2] : undefined;
  const first = sorted[0];
  const goalN = Math.round(numIn(goal, 670, SCORE_MIN, SCORE_MAX));
  const sameModel = sorted.filter(e => last && e.model === last.model);
  const mixed = new Set(sorted.map(e => e.model)).size > 1;

  const addCard = () => setCards(c => [...c.slice(0, 11), { id: Date.now(), name: `Card ${c.length + 1}`, balance: 0, limit: 0 }]);
  const setCard = (id: number, k: 'name' | 'balance' | 'limit', v: string) => setCards(c => c.map(x => (x.id === id ? { ...x, [k]: k === 'name' ? v : numIn(v, 0, 0, 1_000_000) } : x)));
  const T = totals(cards);
  const to30 = paydownTo(T.balance, T.limit, 0.3), to10 = paydownTo(T.balance, T.limit, 0.1);

  const P = numIn(loan, 15000, 500, 500_000), N = Math.round(numIn(months, 60, 6, 120));
  const A = loanCost(P, numIn(aprA, 7, 0, 40) / 100, N), B = loanCost(P, numIn(aprB, 14, 0, 40) / 100, N);

  return (
    <section aria-labelledby="c-h">
      <h2 id="c-h">Credit score tracker and how to improve it</h2>
      <p className="lead">A credit score is a number lenders use to predict whether you will repay on time. It can change what you pay to borrow and, in some cases, what you are offered at all. Log your score each time you check it and watch the direction, not any single day. Everything here stays in your browser; nothing is sent anywhere.</p>

      <div className="callout">
        <h3>Where scores come from <Tag t="S" src="cfpbscore" /></h3>
        <p>You do not have just one score. Each company's scoring model reads your credit reports and produces its own number, so two scores for the same day can differ. Log the same kind of score each time, so a change means something. Free checks: <a href="https://www.annualcreditreport.com/" target="_blank" rel="noreferrer">AnnualCreditReport.com</a> is the central source for your free credit reports <Tag t="S" src="acr" />, and the CFPB says to check your reports at least once a year for errors <Tag t="S" src="cfpbscore" />. Reports are not scores; many banks and card issuers show a free score, but I did not verify which ones in Austin.</p>
      </div>

      <h3>Your score log</h3>
      <div className="panel">
        <div className="filters">
          <label>Date<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
          <label>Score ({SCORE_MIN} to {SCORE_MAX})<input type="number" inputMode="numeric" min={SCORE_MIN} max={SCORE_MAX} value={score} onChange={e => setScore(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') add(); }} /></label>
          <label>Which score
            <select value={model} onChange={e => setModel(e.target.value)}>
              <option>FICO</option><option>VantageScore</option><option>Other or not sure</option>
            </select>
          </label>
          <label>Your goal score <Tag t="A" src="mine" /><input type="number" inputMode="numeric" min={SCORE_MIN} max={SCORE_MAX} value={goal} onChange={e => setGoal(e.target.value)} /></label>
        </div>
        <button className="primary" onClick={add} disabled={!scoreOk || !date}>Add to log</button>
        {score !== '' && !scoreOk && <p className="gap">Enter a whole number from {SCORE_MIN} to {SCORE_MAX}.</p>}
      </div>

      {sorted.length === 0 ? (
        <p className="muted">No scores logged yet. Add your first one above. If you do not know your score yet, the next section tells you where to start.</p>
      ) : (
        <>
          <div className="callout" aria-live="polite">
            <p>Latest: <strong>{last.score}</strong> on {last.date} ({last.model}), in the <strong>{bandOf(last.score).name}</strong> range <Tag t="S" src="ficorange" />.
              {prev && <> Change since the entry before: <strong className={last.score - prev.score >= 0 ? 'ok' : 'gap'}>{last.score - prev.score >= 0 ? '+' : ''}{last.score - prev.score}</strong> <Tag t="D" />.</>}
              {sorted.length > 1 && <> Since your first entry: <strong className={last.score - first.score >= 0 ? 'ok' : 'gap'}>{last.score - first.score >= 0 ? '+' : ''}{last.score - first.score}</strong> <Tag t="D" />.</>}</p>
            {mixed && <p className="gap">Your log mixes score types. Compare only entries of the same type; the changes above mix them, so treat them as rough.</p>}
            {last.score >= goalN ? <p className="ok">You are at or above your goal of {goalN}.</p> : <p>{goalN - last.score} points to your goal of {goalN} <Tag t="D" />. {nextBand(last.score) && <>The next range up starts at {nextBand(last.score)!.lo} ({nextBand(last.score)!.name}), {nextBand(last.score)!.lo - last.score} points away <Tag t="D" />.</>}</p>}
            {sameModel.length < sorted.length && <p className="muted">{sameModel.length} of {sorted.length} entries are the same type as your latest.</p>}
          </div>
          <Chart entries={sorted} />
          <div className="scroll">
            <table>
              <caption className="muted">Every entry, oldest first</caption>
              <thead><tr><th scope="col">Date</th><th scope="col">Score</th><th scope="col">Range</th><th scope="col">Type</th><th scope="col"><span className="sr">Remove</span></th></tr></thead>
              <tbody>{sorted.map(e => (
                <tr key={e.id}><th scope="row">{e.date}</th><td>{e.score}</td><td>{bandOf(e.score).name}</td><td>{e.model}</td>
                  <td><button onClick={() => setEntries(x => x.filter(y => y.id !== e.id))} aria-label={`Remove the ${e.date} entry`}>Remove</button></td></tr>
              ))}</tbody>
            </table>
          </div>
          <p className="muted">The ranges are FICO's published bands: Poor below 580, Fair 580 to 669, Good 670 to 739, Very Good 740 to 799, Exceptional 800 and up <Tag t="S" src="ficorange" />. VantageScore uses different labels, and lenders set their own cutoffs <Tag t="S" src="expranges" />, so a lender may treat your score differently than the label here.</p>
        </>
      )}

      <h3>What goes into the score</h3>
      <p className="muted">Weights are FICO's published shares of a score <Tag t="S" src="fico" />. Other models weigh things somewhat differently, but the same habits help in all of them. The page cannot tell you how many points any one action will add, and nobody can promise that.</p>
      <div className="scroll">
        <table className="wrap">
          <caption className="muted">The five parts of a FICO score, largest first</caption>
          <thead><tr><th scope="col">Part</th><th scope="col">Share</th><th scope="col">What it is</th><th scope="col">What helps</th></tr></thead>
          <tbody>{FACTORS.map(f => (
            <tr key={f.key}><th scope="row">{f.name}</th><td>{f.weight}%</td><td>{f.what}</td><td>{f.doThis}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p className="muted">Payment history and amounts owed together are 65% of the score, so those two are where effort pays most <Tag t="D" />.</p>

      <h3>Card balances: how much of your limit are you using?</h3>
      <p className="muted">Add each credit card with its balance and its limit. Use the balance shown on your statement. Issuers often report your balance around the statement date, so paying before the statement closes can show a lower number.</p>
      {cards.length === 0 && <p className="muted">No cards added. If you have no cards, skip this and read the plan below.</p>}
      <div className="scroll">
        {cards.length > 0 && (
          <table className="sheet">
            <thead><tr><th scope="col">Card</th><th scope="col">Balance ($)</th><th scope="col">Limit ($)</th><th scope="col">Used</th><th scope="col"><span className="sr">Remove</span></th></tr></thead>
            <tbody>{cards.map(c => (
              <tr key={c.id}>
                <td><input aria-label="Card name" value={c.name} onChange={e => setCard(c.id, 'name', e.target.value)} /></td>
                <td><input aria-label={`${c.name} balance`} type="number" inputMode="decimal" min="0" value={c.balance || ''} onChange={e => setCard(c.id, 'balance', e.target.value)} /></td>
                <td><input aria-label={`${c.name} limit`} type="number" inputMode="decimal" min="0" value={c.limit || ''} onChange={e => setCard(c.id, 'limit', e.target.value)} /></td>
                <td className={util(c.balance, c.limit) > 0.3 ? 'gap' : ''}>{pct(util(c.balance, c.limit))} <Tag t="D" /></td>
                <td><button onClick={() => setCards(x => x.filter(y => y.id !== c.id))} aria-label={`Remove ${c.name}`}>Remove</button></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </div>
      <button onClick={addCard} disabled={cards.length >= 12}>Add a card</button>
      {cards.length > 0 && T.limit > 0 && (
        <div className="callout" aria-live="polite">
          <p>All cards together: {money(T.balance)} owed of {money(T.limit)} in limits, <strong className={T.util > 0.3 ? 'gap' : 'ok'}>{pct(T.util)} used</strong> <Tag t="D" />.</p>
          <p>A common guideline is to use 30% or less of your limits, and lower is better <Tag t="S" src="util" />. It is a guideline, not a cutoff the scoring models publish. {T.util > 0.3 ? <>To get to 30% you would pay down about <strong>{money(to30)}</strong> <Tag t="D" />; to get to 10%, about {money(to10)} <Tag t="D" />.</> : <>You are under 30%. To get to 10%, you would pay down about {money(to10)} <Tag t="D" />.</>}</p>
          {cards.some(c => util(c.balance, c.limit) > 0.3) && <p>One card near its limit can matter even when the total looks fine, so pay down the high one first.</p>}
        </div>
      )}

      <h3>A plan, by situation</h3>
      <div className="seg" role="group" aria-label="Pick your situation">
        {SITS.map(([k, l]) => <button key={k} className={sit === k ? 'on' : ''} aria-pressed={sit === k} onClick={() => setSit(k)}>{l}</button>)}
      </div>
      <div className="card">
        {sit === 'none' && (
          <ol className="plain">
            <li>Get your free credit reports at AnnualCreditReport.com and read them. With little history, a report may be thin or empty, and that is useful to know <Tag t="S" src="acr" />.</li>
            <li>Ask a credit union or bank about a starter product, such as a secured card or a credit-builder loan. Ask whether it reports to all three credit bureaus, since a product that does not report builds nothing. I did not verify any specific product.</li>
            <li>Use it for one small regular bill, pay it in full each month, and set automatic payment. On-time payments are the largest part of the score <Tag t="S" src="fico" />.</li>
            <li>Check your score every month or two and log it above. Scores usually need some months of history before they appear.</li>
          </ol>
        )}
        {sit === 'late' && (
          <ol className="plain">
            <li>Get your free reports and check that each late payment or collection is actually yours, with the right dates and amounts <Tag t="S" src="acr" />.</li>
            <li>If something is wrong, dispute it with the credit reporting company. You can file online or by mail. The bureau generally has 30 days to investigate (45 in some cases) <Tag t="S" src="cfpbdispute" />. Keep copies of everything.</li>
            <li>Bring every account current and set automatic payment for at least the minimum.</li>
            <li>Accurate negative items generally can be reported for up to seven years, and bankruptcies up to ten <Tag t="S" src="cfpbneg" />. The steady way forward is on-time payments from now on, which also rebuild the largest part of the score.</li>
            <li>If you are behind and cannot catch up, free or low-cost credit counseling exists. I did not verify a local provider, so ask a trusted nonprofit. Foundation Communities lists financial-stability services (see the Partners sheet in the job database), though I did not confirm that credit counseling is one of them.</li>
          </ol>
        )}
        {sit === 'high' && (
          <ol className="plain">
            <li>Enter your cards in the calculator above to see how much you use and how many dollars get you under 30%.</li>
            <li>Pay the card closest to its limit down first. Paying a little before the statement date can lower the balance that gets reported <Tag t="S" src="util" />.</li>
            <li>Stop adding new balances while you pay down, and keep paying at least the minimum on time everywhere.</li>
            <li>Do not close old cards just to look tidy. Keeping them open keeps your total available limit up <Tag t="S" src="util" />.</li>
            <li>If the interest rate is high, paying more than the minimum matters twice: it lowers the balance and the interest. The Savings section above has a debt payment you can try.</li>
          </ol>
        )}
        {sit === 'keep' && (
          <ol className="plain">
            <li>Keep paying on time. Automatic payment protects the largest part of the score <Tag t="S" src="fico" />.</li>
            <li>Keep card use low. People with top scores tend to use well under 30% of their limits <Tag t="S" src="util" />.</li>
            <li>Keep your oldest accounts open, and apply for new credit only when you need it <Tag t="S" src="fico" />.</li>
            <li>Check your free reports each year for errors, and dispute any you find <Tag t="S" src="cfpbscore" />.</li>
          </ol>
        )}
      </div>

      <h3>What a lower score can cost</h3>
      <p className="muted">An illustration with made-up rates. It does not know your rate, and lenders do not publish a rate for each score. Change the numbers to match an offer you actually get.</p>
      <div className="panel">
        <div className="filters">
          <label>Loan amount ($) <Tag t="A" src="mine" /><input type="number" inputMode="decimal" min="500" value={loan} onChange={e => setLoan(e.target.value)} /></label>
          <label>Months to repay <Tag t="A" src="mine" /><input type="number" inputMode="numeric" min="6" max="120" value={months} onChange={e => setMonths(e.target.value)} /></label>
          <label>Rate A, % a year <Tag t="A" src="mine" /><input type="number" inputMode="decimal" min="0" max="40" step="0.5" value={aprA} onChange={e => setAprA(e.target.value)} /></label>
          <label>Rate B, % a year <Tag t="A" src="mine" /><input type="number" inputMode="decimal" min="0" max="40" step="0.5" value={aprB} onChange={e => setAprB(e.target.value)} /></label>
        </div>
      </div>
      <div className="scroll">
        <table>
          <caption className="muted">The same {money(P)} loan over {N} months</caption>
          <thead><tr><th scope="col"></th><th scope="col">Monthly payment</th><th scope="col">Total interest</th></tr></thead>
          <tbody>
            <tr><th scope="row">Rate A, {numIn(aprA, 7, 0, 40)}%</th><td>{money(A.pmt)}</td><td>{money(A.interest)}</td></tr>
            <tr><th scope="row">Rate B, {numIn(aprB, 14, 0, 40)}%</th><td>{money(B.pmt)}</td><td>{money(B.interest)}</td></tr>
            <tr><th scope="row">Difference</th><td><strong>{money(B.pmt - A.pmt)}</strong> a month</td><td><strong>{money(B.interest - A.interest)}</strong> over the loan</td></tr>
          </tbody>
        </table>
      </div>
      <p className="muted">Derived <Tag t="D" /> from your inputs with the standard fixed-payment loan formula. The rates are assumptions, not quotes.</p>

      <h3>What this does not tell you</h3>
      <ul className="plain">
        <li>It does not read your credit. Every score and balance here is what you typed in, saved only in this browser. Clearing your browser data clears it.</li>
        <li>It cannot say which score a lender will use, or which score you were shown. Models and versions differ, and lenders set their own cutoffs.</li>
        <li>It cannot tell you how many points an action will add. Two people can do the same thing and see different changes.</li>
        <li>The utilization figure is a common guideline from a lender's education page, not a cutoff published by the scoring companies. I could not read the CFPB's own page on it.</li>
        <li>AnnualCreditReport.com's page I read did not state how often reports are free (its heading says weekly). Confirm on the site.</li>
        <li>Rates in the loan illustration are made up. I did not find a sourced table of rates by score.</li>
        <li>A teaching tool, not financial advice. For a debt problem or a dispute that goes nowhere, the CFPB takes complaints and a nonprofit counselor can look at your whole situation.</li>
      </ul>
    </section>
  );
}
