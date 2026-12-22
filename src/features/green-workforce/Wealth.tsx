import { useMemo, useState } from 'react';
import { Tag } from './Tag';
import { CFPB_START_HIGH, CFPB_START_LOW, EARLIEST_CLAIM, FRA, plan } from './wealth';
import type { WealthIn } from './wealth';
import type { Household, HousingKey } from './budget';

const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.round(Math.abs(n)).toLocaleString()}`;
const num = (s: string, d: number, lo: number, hi: number) => { const v = parseFloat(s); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };

interface Props { r: { grossYear: number; costMonth: number; takeHomeMonth: number; left: number }; hh: Household; house: HousingKey; childMonth: number }

export function Wealth({ r, hh, house, childMonth }: Props) {
  const [age, setAge] = useState('25');
  const [worked, setWorked] = useState('0');
  const [pct, setPct] = useState('10');
  const [start, setStart] = useState('0');
  const [debt, setDebt] = useState('0');
  const [apr, setApr] = useState('6');
  const [pay, setPay] = useState('0');
  const [ret, setRet] = useState('4');
  const [raise, setRaise] = useState('1');
  const [infl, setInfl] = useState('2.5');
  const [wd, setWd] = useState('4');
  const [months, setMonths] = useState('3');

  const w: WealthIn = {
    household: hh, housing: house, grossYear: r.grossYear, costMonth: r.costMonth, childMonth,
    age: Math.round(num(age, 25, 18, 64)), yearsWorked: Math.round(num(worked, 0, 0, 40)), savePct: num(pct, 10, 0, 100) / 100,
    startSavings: num(start, 0, 0, 5_000_000), startDebt: num(debt, 0, 0, 5_000_000), debtApr: num(apr, 6, 0, 40) / 100, debtPay: num(pay, 0, 0, 100_000),
    inflation: num(infl, 2.5, 0, 15) / 100, realReturn: num(ret, 4, -2, 12) / 100, realRaise: num(raise, 1, -2, 8) / 100, withdrawal: num(wd, 4, 2, 8) / 100,
  };
  const out = useMemo(() => plan(w), [w.household, w.housing, w.grossYear, w.costMonth, w.childMonth, w.age, w.yearsWorked, w.savePct, w.startSavings, w.startDebt, w.debtApr, w.debtPay, w.inflation, w.realReturn, w.realRaise, w.withdrawal]); // eslint-disable-line react-hooks/exhaustive-deps
  const emMonths = num(months, 3, 0, 12);
  const emTarget = emMonths * r.costMonth;
  const afterAll = r.left - out.saveMonth0 - w.debtPay;
  const shown = Array.from(new Set([w.age, w.age + 5, w.age + 10, w.age + 20, EARLIEST_CLAIM, FRA, 70])).filter(a => a >= w.age && a <= 70).sort((a, b) => a - b);
  const row = (a: number) => out.rows[a - w.age];
  const at67 = w.age < FRA ? row(FRA) : undefined;
  const readyRow = out.readyAge !== null ? row(out.readyAge) : undefined;
  const emYears = out.saveMonth0 > 0 && emTarget > w.startSavings ? (emTarget - w.startSavings) / (out.saveMonth0 * 12) : 0;

  return (
    <section aria-labelledby="w-h">
      <h2 id="w-h">Savings, net worth and retirement</h2>
      <p className="lead">A first job is the start of a career, and what matters over decades is what you keep and when you could stop depending on a paycheck. Use the pay and household you chose above. Everything here is in today's dollars, so inflation is already taken out of the growth rate.</p>

      <div className="panel">
        <div className="filters input-rows">
          <label><span className="field-label">Your age now <Tag t="A" detail="Your current age is your input, not a measured dataset. The projection runs from this age through 70." /></span><input type="number" inputMode="numeric" min="18" max="64" value={age} onChange={e => setAge(e.target.value)} /></label>
          <label><span className="field-label">Years you have already worked at about this pay <Tag t="A" detail="Your estimate of past years worked at this pay feeds the simplified Social Security earnings record." /></span><input type="number" inputMode="numeric" min="0" max="40" value={worked} onChange={e => setWorked(e.target.value)} /></label>
          <label><span className="field-label">Save this share of take-home pay: {Math.round(w.savePct * 100)}% <Tag t="A" detail="Your chosen savings share multiplied by monthly take-home pay. The default 10% is a planning assumption, not a required savings rate." /></span><input type="range" min="0" max="40" step="1" value={pct} onChange={e => setPct(e.target.value)} /></label>
          <label><span className="field-label">Savings and investments you have now ($) <Tag t="A" detail="Enter your current savings and investment balances from your own statements. The starting value is zero until you enter it." /></span><input type="number" inputMode="decimal" min="0" value={start} onChange={e => setStart(e.target.value)} /></label>
          <label><span className="field-label">Debt you owe now ($) <Tag t="A" detail="Enter your outstanding debt balance from your own statements. The starting value is zero until you enter it." /></span><input type="number" inputMode="decimal" min="0" value={debt} onChange={e => setDebt(e.target.value)} /></label>
          <label><span className="field-label">Debt interest rate, % a year <Tag t="A" detail="The default 6% debt rate is a planning assumption. Use the annual rate from your lender or statement." /></span><input type="number" inputMode="decimal" min="0" max="40" step="0.5" value={apr} onChange={e => setApr(e.target.value)} /></label>
          <label><span className="field-label">Debt payment each month ($) <Tag t="A" detail="Enter your monthly debt payment. This is subtracted from the money left after expenses and savings." /></span><input type="number" inputMode="decimal" min="0" value={pay} onChange={e => setPay(e.target.value)} /></label>
          <label><span className="field-label">Investment growth above inflation, % a year <Tag t="A" detail="The default 4% annual investment return above inflation is a planning assumption, not a promised return. Market returns vary." /></span><input type="number" inputMode="decimal" min="-2" max="12" step="0.5" value={ret} onChange={e => setRet(e.target.value)} /></label>
          <label><span className="field-label">Raises above inflation, % a year <Tag t="A" detail="The default 1% annual raise above inflation is a planning assumption, not an employer commitment." /></span><input type="number" inputMode="decimal" min="-2" max="8" step="0.5" value={raise} onChange={e => setRaise(e.target.value)} /></label>
          <label><span className="field-label">Inflation, % a year <Tag t="A" detail="The default 2.5% annual inflation is a planning assumption, not a forecast. Debt interest is adjusted by this rate." /></span><input type="number" inputMode="decimal" min="0" max="15" step="0.5" value={infl} onChange={e => setInfl(e.target.value)} /></label>
          <label><span className="field-label">Share of savings you could spend each year in retirement, % <Tag t="A" detail="The default 4% annual withdrawal is a planning assumption, not a guarantee that savings will last." /></span><input type="number" inputMode="decimal" min="2" max="8" step="0.5" value={wd} onChange={e => setWd(e.target.value)} /></label>
          <label><span className="field-label">Emergency fund goal, months of costs <Tag t="A" detail="The default three months of expenses is a planning assumption. The target is this number multiplied by your adjusted monthly expenses." /></span><input type="number" inputMode="decimal" min="0" max="12" step="1" value={months} onChange={e => setMonths(e.target.value)} /></label>
        </div>
      </div>

      <div className="callout" aria-live="polite">
        <h3>Each month, starting now</h3>
        <p>You save <strong>{money(out.saveMonth0)}</strong> <Tag t="D" /> ({Math.round(w.savePct * 100)}% of {money(r.takeHomeMonth)} take-home). After typical costs, that saving and your debt payment, you have <strong className={afterAll >= 0 ? 'ok' : 'gap'}>{afterAll >= 0 ? `${money(afterAll)} left over` : `${money(-afterAll)} short`}</strong> <Tag t="D" />.</p>
        {afterAll < 0 && <p className="gap">The plan asks for more than the typical budget leaves. Something has to give: lower costs, higher pay, a lower saving share or a smaller debt payment.</p>}
        {w.debtPay > 0 && w.startDebt > 0 && out.rows[out.rows.length - 1].debt > w.startDebt && <p className="gap">That debt payment is below the interest, so the debt grows.</p>}
        <p>Emergency fund goal: {money(emTarget)} <Tag t="D" /> ({emMonths} months of the costs above). The CFPB suggests {money(CFPB_START_LOW)} to {money(CFPB_START_HIGH)} as a place to start <Tag t="S" src="cfpb" />. {emYears > 0 ? `At this saving amount, reaching the goal takes about ${emYears.toFixed(1)} years, before any growth.` : emTarget <= w.startSavings ? 'Your current savings already cover it.' : 'Saving nothing will not reach it.'}</p>
      </div>

      <h3>Net worth over a career</h3>
      <p className="muted">Net worth is savings and investments minus debt. Same saving share every year, and pay rises by the raise rate above inflation.</p>
      <div className="scroll">
        <table>
          <caption className="muted">Working through each age shown</caption>
          <thead><tr><th scope="col">Age</th><th scope="col">Savings and investments</th><th scope="col">Debt</th><th scope="col">Net worth</th><th scope="col">Net worth with no growth</th></tr></thead>
          <tbody>
            {shown.map(a => { const x = row(a); return (
              <tr key={a}><th scope="row">{a}{a === w.age ? ' (now)' : ''}</th><td>{money(x.savings)}</td><td>{money(x.debt)}</td><td className={x.net >= 0 ? '' : 'gap'}><strong>{money(x.net)}</strong></td><td>{money(x.netNoGrowth)}</td></tr>
            ); })}
          </tbody>
        </table>
      </div>
      <p className="muted">All figures are derived <Tag t="D" /> from your inputs and the assumed growth. The last column shows the same plan with no investment growth, so you can see how much of the result depends on the growth assumption.</p>

      <h3>When could you retire?</h3>
      <div className="callout">
        {afterAll < 0 && <p className="gap">Read this with care: the result assumes you save {money(out.saveMonth0)} a month, but the typical budget above leaves you short. It only holds if costs, pay or the plan change.</p>}
        {out.readyAge !== null && readyRow ? (
          <p><strong>Earliest age at these settings: {out.readyAge}.</strong> <Tag t="D" /> By then savings of {money(readyRow.savings)} cover the {money(out.spendMonth)} a month of typical costs (without child care), with Social Security of about {money(readyRow.ssMonth)} a month starting at {readyRow.claimAge}.</p>
        ) : (
          <p className="gap"><strong>Not by 70 at these settings.</strong> <Tag t="D" /> Try saving a larger share, a higher wage or a lower cost of living, and see how far the table moves.</p>
        )}
        {at67 && <p>At {FRA}, savings would be {money(at67.savings)} and Social Security about {money(out.ss67)} a month <Tag t="D" src="ssa" />. Claiming at {EARLIEST_CLAIM} gives 70% of the full benefit; waiting until 70 adds 8% a year <Tag t="S" src="ssaage" />.</p>}
        <p className="muted">Method: you could stop when savings are at least the yearly spending Social Security does not cover, divided by the share of savings you spend each year. Before {EARLIEST_CLAIM}, savings must also pay all spending, with no growth, until benefits start. Spending in retirement is assumed equal to today's typical costs, minus child care.</p>
      </div>

      <h3>What this does not tell you</h3>
      <ul className="plain">
        <li>Growth and raise rates are guesses, and real markets are uneven. Change them and watch the table. A bad decade early can cost years.</li>
        <li>Savings are treated as after-tax money. Retirement accounts with tax advantages, employer matches, and taxes on withdrawals are not modeled. A match is free money, and ask whether your employer offers one.</li>
        <li>Social Security is a rough estimate from a steady career at your pay, using the most recent published benefit formula. Your real benefit depends on your full earnings record, future rule changes, and the year you were born; check your own at ssa.gov. Medicare, long-term care and health costs after 65 are not added.</li>
        <li>Debt interest uses the rate you enter, adjusted for inflation, with a fixed payment in today's dollars. Fixed loan payments shrink in real terms, so real balances here are cautious.</li>
        <li>Spending in retirement is assumed to equal today's typical cost of living in Austin. Housing paid off, moving, or travel would change it.</li>
        <li>Job loss, illness, children, caring for family and one-time costs are not in the plan. The emergency fund is there for them.</li>
        <li>A teaching tool, not investment or financial advice. It does not recommend any investment. A free financial counselor can look at your own situation.</li>
      </ul>
    </section>
  );
}
