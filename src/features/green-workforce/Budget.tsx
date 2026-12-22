// STAND-IN: built from the supplied budget.ts and upload notes because the original Budget.tsx was not in the upload. Replace with the supplied file when it arrives.
import { useMemo, useState } from 'react';
import { Tag } from './Tag';
import { Wealth } from './Wealth';
import { Credit } from './Credit';
import { POSTINGS } from './data';
import { gateHourly } from './engine';
import {
  CITY_LIVING_WAGE, HOURS_PER_WEEK, HOUSING_OPTIONS, LADDER_WAGES, LINES, MAX_ANNUAL, MIT_LIVING_WAGE,
  annualFromHourly, calc,
} from './budget';
import type { Household, HousingKey } from './budget';

const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.round(Math.abs(n)).toLocaleString()}`;
const rate = (n: number) => `$${n.toFixed(2)}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;
const HOURS_PER_YEAR = HOURS_PER_WEEK * 52;

export function Budget() {
  const [unit, setUnit] = useState<'hour' | 'year'>('hour');
  const [pay, setPay] = useState('23.69');
  const [hh, setHh] = useState<Household>('single');
  const [house, setHouse] = useState<HousingKey>('mit');
  const [job, setJob] = useState('');

  const jobs = useMemo(() => POSTINGS.filter(p => p.metro === 'Austin' && p.hr !== null), []);
  const payN = parseFloat(pay);
  const valid = Number.isFinite(payN) && payN >= 0;
  const grossIn = !valid ? 0 : unit === 'hour' ? annualFromHourly(payN) : payN;
  const r = useMemo(() => calc(grossIn, hh, house), [grossIn, hh, house]);
  const hourly = r.grossYear / HOURS_PER_YEAR;
  const childMonth = (LINES.find(l => l.key === 'child')?.annual[hh] ?? 0) / 12;
  const refs: { label: string; wage: number; tag: 'S' | 'D'; src: string; note: string }[] = [
    { label: `MIT living wage, ${hh === 'single' ? 'one adult' : 'one adult with one child'}`, wage: MIT_LIVING_WAGE[hh], tag: 'S', src: 'mit', note: 'What this household needs to cover typical costs in Travis County.' },
    { label: 'Travis County living wage in the plan', wage: CITY_LIVING_WAGE, tag: 'S', src: 'plan', note: 'From the UT report for the City of Austin, as cited in the plan.' },
    { label: 'Jobs tab pay check for Austin', wage: gateHourly('Austin'), tag: 'D', src: 'tsw', note: "One adult's share of a family budget for two working adults." },
  ];

  const pickJob = (id: string) => {
    setJob(id);
    const p = jobs.find(x => x.id === id);
    if (p && p.hr !== null) { setUnit('hour'); setPay(String(p.hr)); }
  };

  return (
    <>
      <section aria-labelledby="b-h">
        <h2 id="b-h">Austin budget</h2>
        <p className="lead">Enter a wage and see what is left after taxes and typical costs of living in Travis County. Costs are typical 2026 figures, not your own.</p>

        <div className="panel">
          <div className="filters">
            <label>Pay is
              <select value={unit} onChange={e => setUnit(e.target.value as 'hour' | 'year')}>
                <option value="hour">per hour</option><option value="year">per year</option>
              </select>
            </label>
            <label>{unit === 'hour' ? 'Pay per hour ($)' : 'Pay per year ($)'}<input type="number" inputMode="decimal" min="0" step={unit === 'hour' ? '0.25' : '500'} value={pay} onChange={e => { setPay(e.target.value); setJob(''); }} /></label>
            <label>Household
              <select value={hh} onChange={e => setHh(e.target.value as Household)}>
                <option value="single">One adult</option><option value="parent">One adult with one child</option>
              </select>
            </label>
            <label>Lodging
              <select value={house} onChange={e => setHouse(e.target.value as HousingKey)}>
                {HOUSING_OPTIONS.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
            </label>
            <label>Or start from an Austin posting in the Jobs tab
              <select value={job} onChange={e => pickJob(e.target.value)}>
                <option value="">Choose a posting</option>
                {jobs.map(p => <option key={p.id} value={p.id}>{p.title}, {p.emp} ({rate(p.hr as number)}/hr)</option>)}
              </select>
            </label>
          </div>
          {!valid && <p className="gap">Enter your pay as a number.</p>}
          {valid && grossIn > MAX_ANNUAL && <p className="gap">Pay is capped at {money(MAX_ANNUAL)} a year here, so the figures below use that amount.</p>}
        </div>

        <div className="callout" aria-live="polite">
          <h3>Take-home pay</h3>
          <p>{rate(hourly)} an hour, full time ({HOURS_PER_WEEK} hours a week, 52 weeks <Tag t="A" src="mine" />), is {money(r.grossYear)} a year, or {money(r.grossMonth)} a month before taxes <Tag t="D" />. Federal income tax takes about {money(r.fedMonth)} a month <Tag t="D" src="irs" /> and Social Security and Medicare {money(r.ficaMonth)} <Tag t="D" src="irs" />. Texas has no state income tax on wages <Tag t="S" src="txtax" />.</p>
          <p>Take-home: <strong>{money(r.takeHomeMonth)} a month</strong> <Tag t="D" />.</p>
        </div>

        <h3>Typical monthly costs</h3>
        <div className="scroll">
          <table className="wrap">
            <caption className="muted">Travis County, {hh === 'single' ? 'one adult' : 'one adult with one child'}</caption>
            <thead><tr><th scope="col">Cost</th><th scope="col">A month</th><th scope="col">Share of take-home</th><th scope="col">What it covers</th></tr></thead>
            <tbody>
              {r.rows.map(x => (
                <tr key={x.key}><th scope="row">{x.label}</th><td>{money(x.monthly)} <Tag t={x.tag} src={x.key === 'housing' ? (house === 'mit' ? 'mit' : 'hud') : 'mit'} /></td><td>{pct(x.pct)} <Tag t="D" /></td><td>{x.covers}</td></tr>
              ))}
              <tr><th scope="row">All typical costs</th><td><strong>{money(r.costMonth)}</strong> <Tag t="D" /></td><td>{pct(r.takeHomeMonth > 0 ? r.costMonth / r.takeHomeMonth : 0)} <Tag t="D" /></td><td></td></tr>
            </tbody>
          </table>
        </div>
        <div className="callout" aria-live="polite">
          <p>After typical costs you have <strong className={r.left >= 0 ? 'ok' : 'gap'}>{r.left >= 0 ? `${money(r.left)} left over` : `${money(-r.left)} short`}</strong> each month <Tag t="D" />{r.takeHomeMonth > 0 && <> ({pct(Math.abs(r.leftPct))} of take-home)</>}. Lodging is {pct(r.housingPct)} of take-home <Tag t="D" />.</p>
        </div>

        <h3>How this wage compares</h3>
        <div className="scroll">
          <table className="wrap">
            <caption className="muted">Three reference wages that answer different questions</caption>
            <thead><tr><th scope="col">Reference wage</th><th scope="col">An hour</th><th scope="col">Your {rate(hourly)}</th><th scope="col">What it means</th></tr></thead>
            <tbody>
              {refs.map(x => (
                <tr key={x.label}><th scope="row">{x.label}</th><td>{rate(x.wage)} <Tag t={x.tag} src={x.src} /></td><td className={hourly >= x.wage ? 'ok' : 'gap'}>{hourly >= x.wage ? `${rate(hourly - x.wage)} above` : `${rate(x.wage - hourly)} below`} <Tag t="D" /></td><td>{x.note}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3>Other wages, same household and lodging</h3>
        <div className="scroll">
          <table>
            <thead><tr><th scope="col">Pay an hour</th><th scope="col">Take-home a month</th><th scope="col">Typical costs</th><th scope="col">Left over or short</th></tr></thead>
            <tbody>
              {LADDER_WAGES.map(w => { const x = calc(annualFromHourly(w), hh, house); return (
                <tr key={w}><th scope="row">{rate(w)}</th><td>{money(x.takeHomeMonth)}</td><td>{money(x.costMonth)}</td><td className={x.left >= 0 ? 'ok' : 'gap'}><strong>{x.left >= 0 ? money(x.left) : `${money(-x.left)} short`}</strong></td></tr>
              ); })}
            </tbody>
          </table>
        </div>
        <p className="muted">All figures in this table are derived <Tag t="D" /> from the same costs and tax rules.</p>

        <h3>What this does not tell you</h3>
        <ul className="plain">
          <li>These are typical costs, not your own. Costs are 2026 averages for Travis County.</li>
          <li>Only federal income tax and Social Security and Medicare are calculated. No earned income or child tax credit, no public benefits and no employer benefits, so a parent's take-home is probably too low here.</li>
          <li>HUD fair market rent is a benchmark, not what a listing asks. The shared option is half of the two-bedroom figure.</li>
          <li>Nothing is included for eating out, travel or one-time costs. Pay is capped at {money(MAX_ANNUAL)} a year.</li>
          <li>The three reference wages answer different questions. This is not financial advice.</li>
        </ul>
      </section>
      <Wealth r={r} hh={hh} house={house} childMonth={childMonth} />
      <Credit />
    </>
  );
}
