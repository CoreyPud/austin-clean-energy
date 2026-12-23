import { useNavigate } from 'react-router-dom';
import { CAREERS, POSTINGS } from './data';
import type { CareerKey } from './data';
import { DataCenterNote } from './DataCenterNote';
import { Tag } from './Tag';

export const TERM_MONTHS = 23; // Assumption: matches the budget model's 23-month term
export const TARGET_PEOPLE = 570; // Sourced: EarthShare rep; the award record says approximately 570 Texans, unit unconfirmed

export function demandTotals() {
  const keys = Object.keys(CAREERS) as CareerKey[];
  const annual = keys.reduce((s, k) => s + (CAREERS[k].stateOpenings ?? 0), 0);
  const term = (annual * TERM_MONTHS) / 12;
  return { annual, term, share: TARGET_PEOPLE / term };
}

export function Demand() {
  const navigate = useNavigate();
  const keys = (Object.keys(CAREERS) as CareerKey[]).filter(k => CAREERS[k].stateOpenings !== null);
  const max = Math.max(...keys.map(k => CAREERS[k].stateOpenings ?? 0));
  const t = demandTotals();
  return (
    <section aria-labelledby="dem-h">
      <h2 id="dem-h">How many jobs are there in total?</h2>
      <p className="lead">
        Openings that open up each year in Texas, from growth and from people retiring or leaving. A planning estimate, not today's vacancies.
      </p>
      <ul className="bars">
        {keys.map(k => {
          const n = CAREERS[k].stateOpenings ?? 0;
          const posts = POSTINGS.filter(p => p.career === k).length;
          return (
            <li key={k}>
              <div className="bar-label"><strong>{CAREERS[k].short}</strong> <span>{n.toLocaleString()} a year <Tag t="S" src="onet" /></span></div>
              <div className="bar-track" aria-hidden="true"><div className="bar-fill" style={{ width: `${(100 * n) / max}%` }} /></div>
              <div className="muted">{posts} postings in this tool <Tag t="D" src="wb" /></div>
            </li>
          );
        })}
      </ul>
      <div className="callout">
        <p><strong>{t.annual.toLocaleString()}</strong> openings a year across these trades <Tag t="D" />, about <strong>{Math.round(t.term).toLocaleString()}</strong> over the {TERM_MONTHS}-month grant term <Tag t="A" src="mine" />.</p>
        <p>The 570 target is about <strong>{(t.share * 100).toFixed(1)}%</strong> of that <Tag t="D" />, if 570 means people placed.</p>
      </div>
      <DataCenterNote onOpen={() => navigate('/data-center-careers')} />
      <h3>What this does not tell you</h3>
      <ul className="plain">
        <li>It is a statewide projection, not a count of openings you can apply to this week.</li>
        <li>Openings include people moving between jobs, so not all are open to a newcomer.</li>
        <li>It does not say how many pay above the family-supporting wage. Starting pay for apprentices is often lower than the median.</li>
        <li>Battery and EV charging technicians, program roles and diesel technicians have no figure here.</li>
      </ul>
    </section>
  );
}
