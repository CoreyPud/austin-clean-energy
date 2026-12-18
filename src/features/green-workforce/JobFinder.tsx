import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CAREERS, METROS, SKILLS } from './data';
import type { CareerKey, Metro } from './data';
import { findJobs, gapsFor } from './engine';
import type { SkillResult } from './engine';
import { Tag } from './Tag';

const money = (n: number) => `$${n.toFixed(2)}`;

export function JobFinder({ results }: { results: SkillResult[] }) {
  const [params, setParams] = useSearchParams();
  const metroParam = params.get('metro');
  const metro: Metro | 'All' = metroParam === 'All' || METROS.includes(metroParam as Metro) ? metroParam as Metro | 'All' : 'Austin';
  const careerParam = params.get('career');
  const career: CareerKey | 'All' = careerParam && Object.prototype.hasOwnProperty.call(CAREERS, careerParam) ? careerParam as CareerKey : 'All';
  const passOnly = params.get('pass') !== 'all';
  const minConf = [0, 0.5, 0.7].includes(Number(params.get('confidence'))) ? Number(params.get('confidence')) : 0;
  const update = (key: string, value: string) => setParams(previous => { const next = new URLSearchParams(previous); next.set(key, value); return next; });
  const setMetro = (value: Metro | 'All') => update('metro', value);
  const setCareer = (value: CareerKey | 'All') => update('career', value);
  const setPassOnly = (value: boolean) => update('pass', value ? 'only' : 'all');
  const setMinConf = (value: number) => update('confidence', String(value));
  const rows = useMemo(() => findJobs({ metro, career, passOnly, minConf }), [metro, career, passOnly, minConf]);
  const haveProfile = results.some(r => r.score !== null);

  return (
    <section aria-labelledby="jobs-h">
      <h2 id="jobs-h">Jobs that pay enough to live on</h2>
      <p className="lead">
        Each job's starting pay is checked against the Texas Self-Sufficient Wage for that metro's county. Untick the box to also see jobs below the check or with no posted pay, where we cannot tell.
      </p>
      <div className="filters">
        <label>Metro
          <select value={metro} onChange={e => setMetro(e.target.value as Metro | 'All')}>
            <option value="All">All four</option>{METROS.map(m => <option key={m}>{m}</option>)}
          </select>
        </label>
        <label>Kind of work
          <select value={career} onChange={e => setCareer(e.target.value as CareerKey | 'All')}>
            <option value="All">All</option>
            {(Object.keys(CAREERS) as CareerKey[]).map(k => <option key={k} value={k}>{CAREERS[k].short}</option>)}
          </select>
        </label>
        <label>Data we have
          <select value={minConf} onChange={e => setMinConf(Number(e.target.value))}>
            <option value={0}>Any</option><option value={0.5}>At least half</option><option value={0.7}>At least 70%</option>
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={passOnly} onChange={e => setPassOnly(e.target.checked)} /> Only jobs that pass the pay check</label>
      </div>
      <p className="muted" aria-live="polite">{rows.length} jobs shown. Samples seen Dec 15 to 17, 2026, not every opening <Tag t="S" src="wb" />.</p>
      <ul className="cards">
        {rows.map(r => {
          const gaps = haveProfile ? gapsFor(r.career, results).filter(g => g.gap !== null && g.gap > 0).slice(0, 2) : [];
          return (
            <li key={r.id} className="card">
              <div className="card-top">
                <h3>{r.title}</h3>
                <span className={`chip chip-${r.gstat === 'Pass' ? 'ok' : r.gstat === 'Fail pay' ? 'bad' : 'unk'}`}>
                  {r.gstat === 'Pass' ? 'Passes pay check' : r.gstat === 'Fail pay' ? 'Below pay check' : 'Pay not posted'}
                </span>
              </div>
              <div className="muted">{r.emp} · {r.loc} · {CAREERS[r.career].short}</div>
              <dl className="facts">
                <div><dt>Starting pay</dt><dd>{r.hr === null ? 'not shown' : `${money(r.hr)}/hr`} <Tag t="S" src="wb" /></dd></div>
                <div><dt>Needed to pass in {r.metro}</dt><dd>{money(r.gate)}/hr <Tag t="D" src="tsw" /></dd></div>
                <div><dt>Quality score</dt><dd>{r.score.toFixed(0)} of 100 <Tag t="D" src="wb" /></dd></div>
                <div><dt>Data behind the score</dt><dd>{Math.round(r.conf * 100)}% <Tag t="D" src="wb" /></dd></div>
              </dl>
              <p className="muted">Seen: {r.seen}. {r.status}</p>
              {gaps.length > 0 && (
                <p className="gap">Practice for this job: {gaps.map(g => SKILLS[g.skill].label).join(', ')}</p>
              )}
              <a href={r.link} target="_blank" rel="noreferrer noopener">Open the posting</a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
