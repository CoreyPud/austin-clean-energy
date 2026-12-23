import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Demand } from './Demand';
import { JobFinder } from './JobFinder';
import { EMPTY, SoftSkills } from './SoftSkills';
import { SkillsCheck } from './SkillsCheck';
import { ReadingPeople } from './ReadingPeople';
import { Path } from './PathSlides';
import { Budget } from './Budget';
import { SOURCES } from './data';
import { profile } from './engine';
import type { Evidence } from './engine';
import { SCENARIOS } from './softskills';
import './styles.css';

type Tab = 'jobs' | 'skills' | 'check' | 'people' | 'path' | 'budget' | 'demand' | 'about';
export default function App() {
  const [params, setParams] = useSearchParams();
  const selected = params.get('tab');
  const tab: Tab = ['jobs', 'skills', 'check', 'people', 'path', 'budget', 'demand', 'about'].includes(selected ?? '') ? selected as Tab : 'jobs';
  const setTab = (value: Tab) => setParams(previous => { const next = new URLSearchParams(previous); next.set('tab', value); return next; });
  const [nav, setNav] = useState(false);
  const [ev, setEv] = useState<Evidence>(EMPTY);
  const results = useMemo(() => profile(ev, SCENARIOS), [ev]);
  const tabs: [Tab, string][] = [['jobs', 'Jobs'], ['skills', 'People skills'], ['check', 'Skills check'], ['people', 'Reading people'], ['path', 'Your path'], ['budget', 'Austin budget'], ['demand', 'Demand'], ['about', 'About the numbers']];
  return (
    <div className="green-workforce"><div className="app">
      <header>
        <div>
          <h2>Texas green jobs pathway finder</h2>
          <p className="muted">Prototype. Jobs are samples from Dec 2026. Nothing here is a hiring decision.</p>
        </div>
        <div className="toggles">
          <label className="check"><input type="checkbox" checked={nav} onChange={e => setNav(e.target.checked)} /> Navigator view</label>
        </div>
      </header>
      <nav aria-label="Sections">
        {tabs.map(([k, l]) => <button key={k} type="button" className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => setTab(k)}>{l}</button>)}
      </nav>
      <main>
        {tab === 'jobs' && <JobFinder results={results} />}
        {tab === 'skills' && <SoftSkills ev={ev} setEv={setEv} results={results} navigator={nav} />}
        {tab === 'check' && <SkillsCheck ev={ev} setEv={setEv} navigator={nav} />}
        {tab === 'people' && <ReadingPeople ev={ev} setEv={setEv} />}
        {tab === 'path' && <Path />}
        {tab === 'budget' && <Budget />}
        {tab === 'demand' && <Demand />}
        {tab === 'about' && (
          <section aria-labelledby="ab-h">
            <h2 id="ab-h">About the numbers</h2>
            <p>Each number is labelled <span className="tag tag-S">Sourced</span> (read from a source), <span className="tag tag-D">Derived</span> (calculated here from sourced numbers) or <span className="tag tag-A">Assumption</span> (my reading, not measured).</p>
            <ul className="plain">{Object.entries(SOURCES).filter(([key]) => key !== 'ercotDataCenter').map(([, s]) => <li key={s.label}><strong>{s.label}.</strong> {s.note} {s.url && <a href={s.url} target="_blank" rel="noreferrer noopener">Link</a>}</li>)}</ul>
            <h3>What this tool does not tell you</h3>
            <ul className="plain">
              <li>It does not show every open job. Many postings are copies on job boards; check the employer page before applying.</li>
              <li>The pay check uses starting pay against a wage for two working adults in the county. It ignores benefits unless the quality score captures them.</li>
              <li>The people-skills, skills-check and reading-people activities are practice, not validated tests. Your answers stay private during this visit and reset when you reload or leave the page.</li>
              <li>The Austin budget tab shows typical costs for one adult or one adult with one child, then savings, net worth and retirement timing from your own inputs, and a credit score tracker with a guide to improving it (scores you type in, kept only in your browser). It leaves out tax credits, benefits, tax-advantaged accounts and market ups and downs, and it is not financial advice.</li>
              <li>Whether 570 means people served, trained or placed is not confirmed.</li>
            </ul>
            <button type="button" onClick={() => { setEv(EMPTY); }}>Clear my answers</button>
          </section>
        )}
      </main>
    </div></div>
  );
}
