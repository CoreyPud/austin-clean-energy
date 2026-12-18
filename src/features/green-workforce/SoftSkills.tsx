import { useState } from 'react';
import { CAREERS, SKILLS } from './data';
import type { CareerKey } from './data';
import {
  DAY_TASKS, GRACE_MIN, MIN_VISITS, PLANNER, TALK_CHECKS, bestOrder, gapsFor, latestWake, orderScore, plannerScore,
  reliabilityScore, talkScore,
} from './engine';
import type { Evidence, SkillResult } from './engine';
import { SCENARIOS, TALK_PROMPTS } from './softskills';
import { Tag } from './Tag';

export const EMPTY: Evidence = { wakeMin: null, order: null, visits: [], answers: {}, selfChecks: [false, false, false, false], navRating: null, talked: false, claims: {}, checks: {}, reading: {} };

const clock = (m: number) => { const h = Math.floor(m / 60) % 24; const mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`; };
const toMin = (hhmm: string) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
const WAKES = Array.from({ length: 11 }, (_, i) => 210 + i * 15); // 3:30 am to 6:00 am

interface Props { ev: Evidence; setEv: (e: Evidence) => void; results: SkillResult[]; navigator: boolean }

export function SoftSkills({ ev, setEv, results, navigator }: Props) {
  const [target, setTarget] = useState<CareerKey>('elec');
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState({ planned: '07:00', arrived: '07:00' });
  const [answer, setAnswer] = useState('');
  const [promptIdx, setPromptIdx] = useState(0);
  const [localOrder, setLocalOrder] = useState<string[]>(ev.order ?? DAY_TASKS.map(t => t.id));
  const labelOf = (id: string) => DAY_TASKS.find(t => t.id === id)?.label ?? id;
  const move = (i: number, d: number) => {
    const o = [...localOrder]; const j = i + d; if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]]; setEv({ ...ev, order: null }); setLocalOrder(o);
  };
  const gaps = gapsFor(target, results);
  const planned = ev.wakeMin !== null ? plannerScore(ev.wakeMin) : null;
  const rel = reliabilityScore(ev.visits);

  return (
    <section aria-labelledby="ss-h">
      <h2 id="ss-h">People skills practice</h2>
      <p className="lead">
        Short practice activities on being on time, handling conversations and talking about yourself. These help you and your navigator pick what to practice. They are not a pass or fail screen, and nobody should be turned away because of them.
      </p>

      <div className="panel">
        <h3>Your profile</h3>
        <label>Compare with a kind of work
          <select value={target} onChange={e => setTarget(e.target.value as CareerKey)}>
            {(Object.keys(CAREERS) as CareerKey[]).map(k => <option key={k} value={k}>{CAREERS[k].short}</option>)}
          </select>
        </label>
        <ul className="skillbars">
          {gaps.map(g => {
            const r = results.find(x => x.skill === g.skill)!;
            return (
              <li key={g.skill}>
                <div className="bar-label"><strong>{SKILLS[g.skill].label}</strong>
                  <span>{g.score === null ? 'not tried yet' : `${g.score} of 100`} {g.score !== null && <Tag t="D" />}</span></div>
                <div className="bar-track" aria-hidden="true">
                  <div className="bar-fill" style={{ width: `${g.score ?? 0}%` }} />
                  <div className="bar-mark" style={{ left: `${g.target}%` }} title={`Suggested level for ${CAREERS[target].short}`} />
                </div>
                <div className="muted">
                  Suggested level for this work: {g.target} <Tag t="A" src="mine" /> · activities done: {r.evidence} of {r.of}
                  {g.gap !== null && g.gap > 0 && <strong className="gap"> · Practice area</strong>}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="panel">
        <h3>1. Plan your morning (time)</h3>
        <p>You start at <strong>{clock(PLANNER.reportMin)}</strong> at a job site. The drive takes <strong>{PLANNER.commuteMin} minutes</strong> <Tag t="A" src="mine" />. Getting ready takes <strong>{PLANNER.prepMin} minutes</strong> (shower and dress, breakfast, pack lunch and tools, fuel) <Tag t="A" src="mine" />. What time do you get up?</p>
        <label>Wake-up time
          <select value={ev.wakeMin ?? ''} onChange={e => setEv({ ...ev, wakeMin: e.target.value === '' ? null : Number(e.target.value) })}>
            <option value="">Choose</option>{WAKES.map(w => <option key={w} value={w}>{clock(w)}</option>)}
          </select>
        </label>
        {planned && <p className="feedback"><strong>{planned.score} of 100.</strong> {planned.note} The latest you could leave bed and arrive on time is {clock(latestWake())}.</p>}
      </div>

      <div className="panel">
        <h3>2. Put the day in order (time)</h3>
        <p>Four things need doing. Put them in the order you would do them.</p>
        <ol className="order">
          {localOrder.map((id, i) => (
            <li key={id}><span>{labelOf(id)}</span>
              <span className="btns">
                <button type="button" onClick={() => move(i, -1)} aria-label={`Move up: ${labelOf(id)}`} disabled={i === 0}>Up</button>
                <button type="button" onClick={() => move(i, 1)} aria-label={`Move down: ${labelOf(id)}`} disabled={i === localOrder.length - 1}>Down</button>
              </span></li>
          ))}
        </ol>
        <button type="button" className="primary" onClick={() => setEv({ ...ev, order: localOrder })}>Confirm this order</button>
        {ev.order && <p className="feedback"><strong>{orderScore(ev.order)} of 100.</strong> {orderScore(ev.order) === 100 ? 'You ordered them by what is due first.' : `Work due soonest goes first: ${bestOrder().map(labelOf).join(' → ')}.`}</p>}
      </div>

      <div className="panel">
        <h3>3. Handle the situation (conversation)</h3>
        {SCENARIOS.map((s, n) => {
          const done = checked[s.id]; const pick = ev.answers[s.id];
          const best = s.options.reduce((a, b) => (b.pts > a.pts ? b : a));
          return (
            <fieldset key={s.id} className="scn">
              <legend>{n + 1}. {s.prompt} <span className="muted">({SKILLS[s.skill].label})</span></legend>
              {s.options.map((o, i) => (
                <label key={i} className="opt">
                  <input type="radio" name={s.id} disabled={done} checked={pick === i} onChange={() => setEv({ ...ev, answers: { ...ev.answers, [s.id]: i } })} /> {o.text}
                </label>
              ))}
              {!done && pick !== undefined && <button type="button" onClick={() => setChecked({ ...checked, [s.id]: true })}>Check my answer</button>}
              {done && pick !== undefined && (
                <p className="feedback">You chose: {s.options[pick].why} {s.options[pick].pts < 3 && <> A stronger answer: <em>{best.text}</em> {best.why}</>}</p>
              )}
            </fieldset>
          );
        })}
        <p className="muted">Each answer is worth 0 to 3 points against my own answer key <Tag t="A" src="mine" />. Eight situations is a small sample.</p>
      </div>

      <div className="panel">
        <h3>4. Say it out loud (talking about yourself)</h3>
        <label>Prompt
          <select value={promptIdx} onChange={e => setPromptIdx(Number(e.target.value))}>
            {TALK_PROMPTS.map((p, i) => <option key={i} value={i}>{p}</option>)}
          </select>
        </label>
        <label>Write or speak your answer, then check what it covers
          <textarea rows={4} value={answer} onChange={e => setAnswer(e.target.value)} />
        </label>
        <div className="checks">
          {TALK_CHECKS.map((c, i) => (
            <label key={c} className="check"><input type="checkbox" checked={ev.selfChecks[i]} onChange={e => {
              const sc = [...ev.selfChecks]; sc[i] = e.target.checked; setEv({ ...ev, selfChecks: sc, talked: true });
            }} /> {c}</label>
          ))}
        </div>
        {ev.talked && <p className="feedback"><strong>{talkScore(ev.selfChecks, ev.navRating).score} of 100</strong> from your own checklist{ev.navRating !== null ? ' (your navigator\'s rating replaces it)' : ''} <Tag t="D" />.</p>}
        <p className="muted">This app does not read your answer. A navigator, or an AI coach added later, gives the real feedback.</p>
      </div>

      {navigator && (
        <div className="panel nav">
          <h3>Navigator: record what you observe</h3>
          <p>Record real appointments, not what the person says. Arriving up to {GRACE_MIN} minutes late counts as on time <Tag t="A" src="mine" />. At least {MIN_VISITS} visits are needed for a score <Tag t="A" src="mine" />.</p>
          <div className="filters">
            <label>Planned time<input type="time" value={draft.planned} onChange={e => setDraft({ ...draft, planned: e.target.value })} /></label>
            <label>Arrived<input type="time" value={draft.arrived} onChange={e => setDraft({ ...draft, arrived: e.target.value })} /></label>
            <button type="button" onClick={() => setEv({ ...ev, visits: [...ev.visits, { planned: toMin(draft.planned), arrived: toMin(draft.arrived) }] })}>Add visit</button>
            <button type="button" onClick={() => setEv({ ...ev, visits: [{ planned: 540, arrived: 538 }, { planned: 600, arrived: 603 }, { planned: 780, arrived: 792 }, { planned: 540, arrived: 535 }] })}>Load example</button>
            <button type="button" onClick={() => setEv({ ...ev, visits: [] })}>Clear</button>
          </div>
          <ul className="plain">
            {ev.visits.map((v, i) => <li key={i}>{clock(v.planned)} planned, arrived {clock(v.arrived)} ({v.arrived - v.planned <= GRACE_MIN ? 'on time' : `${v.arrived - v.planned} min late`})</li>)}
          </ul>
          <p>{rel === null ? `Not enough visits yet (${ev.visits.length} of ${MIN_VISITS}).` : <>On-time rate <strong>{rel}</strong> of 100 <Tag t="D" />.</>}</p>
          <label>Rating of the talking practice, 0 to 4 (how many of the four checklist items you saw)
            <select value={ev.navRating ?? ''} onChange={e => setEv({ ...ev, navRating: e.target.value === '' ? null : Number(e.target.value), talked: true })}>
              <option value="">No rating</option>{[0, 1, 2, 3, 4].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>
      )}
      <p className="muted">Fairness: give extra time on request, let people answer out loud, and do not use these results to screen anyone out. The answer key and the suggested levels are untested until employers and instructors review them <Tag t="A" src="mine" />.</p>
    </section>
  );
}
