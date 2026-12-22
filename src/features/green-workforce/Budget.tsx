import { useMemo, useState } from 'react';
import { GATES, POSTINGS } from './data';
import { Tag } from './Tag';
import { CITY_LIVING_WAGE, HOURS_PER_WEEK, HOUSING_OPTIONS, LADDER_WAGES, MAX_ANNUAL, MIT_LIVING_WAGE, MIT_TAX, annualFromHourly, calc } from './budget';
import type { Household, HousingKey } from './budget';
import { Wealth } from './Wealth';
import { Credit } from './Credit';
import { LINES } from './budget';

const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.round(Math.abs(n)).toLocaleString()}`;
const pct = (n: number) => `${Math.round(n * 100)}%`;
const GATE_HR = Math.round((GATES.Austin.annual / 12 / 352) * 100) / 100; // same arithmetic as the Jobs pay check
const HOUSEHOLDS: [Household, string][] = [['single', 'One adult'], ['parent', 'One adult and one child']];

export function Budget() {
  const [unit, setUnit] = useState<'hour' | 'year'>('hour');
  const [amt, setAmt] = useState('22');
  const [hours, setHours] = useState(String(HOURS_PER_WEEK));
  const [hh, setHh] = useState<Household>('single');
  const [house, setHouse] = useState<HousingKey>('mit');

  const posts = useMemo(() => {
    const seen = new Set<string>();
    return POSTINGS.filter(p => p.metro === 'Austin' && p.hr !== null && p.hr > 0)
      .sort((a, b) => (a.hr ?? 0) - (b.hr ?? 0))
      .filter(p => { const k = `${p.emp}|${p.title}|${p.hr}`; if (seen.has(k)) return false; seen.add(k); return true; });
  }, []);

  const a = Math.max(0, parseFloat(amt) || 0);
  const hrs = Math.min(80, Math.max(1, parseFloat(hours) || HOURS_PER_WEEK));
  const rawYear = unit === 'hour' ? annualFromHourly(a, hrs) : a;
  const capped = rawYear > MAX_ANNUAL;
  const r = calc(rawYear, hh, house);
  const wageHr = unit === 'hour' ? a : rawYear / 2080;
  const mit = MIT_LIVING_WAGE[hh];
  const bench: [string, number, 'plan' | 'mit' | 'wb'][] = [
    ['The Jobs tab pay check (Austin)', GATE_HR, 'wb'],
    ['City of Austin living wage (UT report)', CITY_LIVING_WAGE, 'plan'],
    [`MIT living wage, ${hh === 'single' ? 'one adult' : 'one adult and one child'}, Travis County`, mit, 'mit'],
  ];
  const ladder = useMemo(() => {
    const ws = Array.from(new Set([...LADDER_WAGES, GATE_HR, CITY_LIVING_WAGE, mit])).sort((x, y) => x - y);
    return ws.map(w => ({ w, res: calc(annualFromHourly(w), hh, house) }));
  }, [hh, house, mit]);
  const labelFor = (w: number) => {
    if (Math.abs(w - GATE_HR) < 0.005) return 'Jobs pay check';
    if (Math.abs(w - CITY_LIVING_WAGE) < 0.005) return 'City living wage';
    if (Math.abs(w - mit) < 0.005) return 'MIT living wage';
    return '';
  };
  const atMit = calc(annualFromHourly(mit), hh, 'mit');
  const ourTaxAtMit = atMit.fed + atMit.fica;
  const maxPct = Math.max(0.0001, ...r.rows.map(x => x.pct));

  const childMonth = (LINES.find(l => l.key === 'child')?.annual[hh] ?? 0) / 12;
  return (
    <>
    <section aria-labelledby="bud-h">
      <h2 id="bud-h">What does this pay buy in Austin?</h2>
      <p className="lead">Enter a wage or salary and see typical monthly costs for living in Travis County, as amounts and as a share of take-home pay. It is a way to learn how the numbers fit together, not a prediction of your own budget.</p>

      <div className="panel">
        <div className="filters">
          <fieldset className="seg">
            <legend>Pay is stated</legend>
            <label className="check"><input type="radio" name="unit" checked={unit === 'hour'} onChange={() => { setUnit('hour'); setAmt('22'); }} /> per hour</label>
            <label className="check"><input type="radio" name="unit" checked={unit === 'year'} onChange={() => { setUnit('year'); setAmt('48000'); }} /> per year</label>
          </fieldset>
          <label>{unit === 'hour' ? 'Dollars per hour' : 'Dollars per year (before taxes)'}
            <input type="number" inputMode="decimal" min="0" step={unit === 'hour' ? '0.25' : '500'} value={amt} onChange={e => setAmt(e.target.value)} />
          </label>
          {unit === 'hour' && (
            <label>Hours per week <Tag t="A" src="mine" />
              <input type="number" inputMode="numeric" min="1" max="80" value={hours} onChange={e => setHours(e.target.value)} />
            </label>
          )}
          <label>Household
            <select value={hh} onChange={e => setHh(e.target.value as Household)}>
              {HOUSEHOLDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label>Where you live
            <select value={house} onChange={e => setHouse(e.target.value as HousingKey)}>
              {HOUSING_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </label>
          <label className="wide">Or use pay from a posting
            <select value="" onChange={e => { const p = posts.find(x => x.id === e.target.value); if (p && p.hr) { setUnit('hour'); setAmt(String(p.hr)); } }}>
              <option value="">Choose a job (Austin postings with pay)</option>
              {posts.map(p => <option key={p.id} value={p.id}>{p.emp}: {p.title}, ${p.hr?.toFixed(2)}/hr</option>)}
            </select>
          </label>
        </div>
        {capped && <p className="gap" role="status">This tool stops at {money(MAX_ANNUAL)} a year, so the figures below use that amount.</p>}
      </div>

      <div className="callout" aria-live="polite">
        <h3>From pay to take-home</h3>
        <dl className="facts">
          <div><dt>Gross pay each month</dt><dd>{money(r.grossMonth)} <Tag t="D" /></dd></div>
          <div><dt>Federal income tax</dt><dd>{money(r.fedMonth)} <Tag t="D" src="irs" /></dd></div>
          <div><dt>Social Security and Medicare</dt><dd>{money(r.ficaMonth)} <Tag t="D" src="irs" /></dd></div>
          <div><dt>Texas income tax</dt><dd>$0 <Tag t="S" src="txtax" /></dd></div>
          <div><dt>Take-home each month</dt><dd><strong>{money(r.takeHomeMonth)}</strong> <Tag t="D" /></dd></div>
        </dl>
        <p className="muted">Tax uses the 2026 federal standard deduction with {hh === 'single' ? 'single' : 'head of household'} brackets <Tag t="A" src="mine" />. No tax credits and no benefits are included.</p>
        <p className={hh === 'parent' ? 'gap' : 'muted'}>Check against MIT: at its own living wage (${mit.toFixed(2)} an hour), MIT puts yearly taxes for this household at {money(MIT_TAX[hh])} <Tag t="S" src="mit" /> and we calculate {money(ourTaxAtMit)} <Tag t="D" />. MIT's page does not say whether it applies tax credits, which would explain a gap. {hh === 'parent' ? `For a parent the gap is about ${money((ourTaxAtMit - MIT_TAX[hh]) / 12)} a month, so take-home here is probably too low.` : 'The gap is small for one adult.'}</p>
      </div>

      <h3>Where take-home pay goes</h3>
      <ul className="bars">
        {r.rows.map(x => (
          <li key={x.key}>
            <div className="bar-label"><strong>{x.label}</strong> <span>{money(x.monthly)} a month, {pct(x.pct)} of take-home <Tag t={x.tag} src={x.key === 'housing' && house !== 'mit' ? 'hud' : 'mit'} /></span></div>
            <div className="bar-track" aria-hidden="true"><div className="bar-fill" style={{ width: `${Math.min(100, (100 * x.pct) / maxPct)}%` }} /></div>
            <div className="muted">{x.covers}</div>
          </li>
        ))}
      </ul>

      <div className="callout">
        <p className={r.left >= 0 ? 'ok' : 'gap'}>
          <strong>{r.left >= 0 ? `${money(r.left)} left over each month` : `${money(-r.left)} short each month`}</strong> ({pct(Math.abs(r.leftPct))} of take-home) <Tag t="D" />
        </p>
        <p>Costs total {money(r.costMonth)} a month <Tag t="D" />. Lodging is {pct(r.housingPct)} of take-home, or {pct(r.rows[0].monthly / r.grossMonth)} of gross pay. A common guideline is to keep housing near 30% of gross pay <Tag t="A" src="mine" />.</p>
        <p className="muted">"Left over" is before savings, debt payments, eating out, travel and any car payment above the average. Savings, debt and net worth are in the next section.</p>
      </div>

      <h3>How this wage compares</h3>
      <ul className="plain">
        {bench.map(([l, v, s]) => (
          <li key={l}>{l}: ${v.toFixed(2)} an hour <Tag t="S" src={s} /> <span className={`chip ${wageHr >= v ? 'chip-ok' : 'chip-bad'}`}>{wageHr >= v ? 'at or above' : 'below'}</span></li>
        ))}
      </ul>
      <p className="muted">The three lines answer different questions. The Jobs tab pay check is one adult's share of a family budget for two working adults. The City figure is for Travis County. MIT's is for a single adult or a parent with one child, and ours matches it only roughly because we calculate taxes our own way.</p>

      <h3>What a different wage would do</h3>
      <div className="scroll">
        <table>
          <caption className="muted">Full time, 2,080 hours a year, same household and housing choice as above</caption>
          <thead><tr><th scope="col">Wage</th><th scope="col">Gross a year</th><th scope="col">Take-home a month</th><th scope="col">Left over a month</th><th scope="col">Note</th></tr></thead>
          <tbody>
            {ladder.map(({ w, res }) => (
              <tr key={w}>
                <th scope="row">${w.toFixed(2)}</th>
                <td>{money(res.grossYear)}</td>
                <td>{money(res.takeHomeMonth)}</td>
                <td className={res.left >= 0 ? 'ok' : 'gap'}>{money(res.left)}</td>
                <td>{labelFor(w)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">Every figure in the table is derived <Tag t="D" /> from the sourced costs and tax rules above.</p>

      <h3>What this does not tell you</h3>
      <ul className="plain">
        <li>These are typical costs for Travis County, not yours. Costs come from the MIT Living Wage Calculator (page updated February 2026); prices have moved since, and rents in the Austin area vary widely by neighborhood.</li>
        <li>The HUD fair market rent is a benchmark rent, not what a listing asks. Check current listings.</li>
        <li>Only federal income tax and Social Security and Medicare are calculated. The earned income and child tax credits, SNAP, Medicaid, child care help, transit passes and employer benefits are not, so take-home is understated for many families and the parent household most of all.</li>
        <li>The food line assumes cooking at home. The health line is an average, and your plan may cost more or less. The car line assumes you own a car.</li>
        <li>It does not include savings, student loans, credit card or other debt, or one-time costs. Overtime, raises and tips are not included.</li>
        <li>Only one adult, or one adult with one child, in Travis County. Two adults, more children and other cities are not covered.</li>
        <li>This is a teaching tool, not financial advice. A navigator or a free credit counselor can look at your own numbers.</li>
      </ul>
    </section>
    <Wealth r={r} hh={hh} house={house} childMonth={childMonth} />
    <Credit />
    </>
  );
}
