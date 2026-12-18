import { Figure } from './Figure';
import { SCENES } from './skillcheck';
import { sceneScore } from './engine';
import type { Evidence, ReadState } from './engine';
import { Tag } from './Tag';

const blank: ReadState = { picks: [], next: null, done: false };

export function ReadingPeople({ ev, setEv }: { ev: Evidence; setEv: (e: Evidence) => void }) {
  const get = (id: string): ReadState => ev.reading[id] ?? blank;
  const set = (id: string, r: ReadState) => setEv({ ...ev, reading: { ...ev.reading, [id]: r } });
  const scores = SCENES.map(s => { const r = get(s.id); return r.done ? sceneScore(r.picks, s.readings, r.next === null ? null : s.next[r.next].pts) : null; });
  const done = scores.filter((x): x is number => x !== null);
  const avg = done.length ? Math.round(done.reduce((a, b) => a + b, 0) / done.length) : null;
  return (
    <section aria-labelledby="rp-h">
      <h2 id="rp-h">Reading people</h2>
      <p className="lead">
        Six short scenes. For each one, pick every reading that could be true, then choose what you would do next. Body language is a clue, not a fact, and it varies between people and cultures, so the best next step is usually to ask. Some people read these cues differently and that is fine.
      </p>
      {SCENES.map((s, n) => {
        const r = get(s.id);
        const sc = scores[n];
        return (
          <div key={s.id} className="panel scene">
            <h3>{n + 1}. {s.title}</h3>
            <div className="scene-grid">
              <Figure pose={s.pose} gaze={s.gaze} label={s.alt} />
              <div>
                <p>{s.context}</p>
                <fieldset disabled={r.done}>
                  <legend>What could this show? Tick all that could be true.</legend>
                  {s.readings.map((o, i) => (
                    <label key={i} className="opt"><input type="checkbox" checked={r.picks.includes(i)} onChange={e => set(s.id, { ...r, picks: e.target.checked ? [...r.picks, i] : r.picks.filter(x => x !== i) })} /> {o.text}</label>
                  ))}
                </fieldset>
                <fieldset disabled={r.done}>
                  <legend>What would you do next?</legend>
                  {s.next.map((o, i) => (
                    <label key={i} className="opt"><input type="radio" name={`${s.id}-n`} checked={r.next === i} onChange={() => set(s.id, { ...r, next: i })} /> {o.text}</label>
                  ))}
                </fieldset>
                {!r.done && r.next !== null && <button type="button" onClick={() => set(s.id, { ...r, done: true })}>Check this scene</button>}
                {r.done && r.next !== null && (
                  <div className="feedback">
                    <p><strong>{sc} of 100 <Tag t="D" /></strong>. {s.next[r.next].why}</p>
                    <p className="muted">Readings that fit the posture: {s.readings.filter(x => x.plausible).map(x => x.text).join(' ')}</p>
                    {s.next[r.next].pts < 3 && <p>A stronger next step: <em>{s.next.reduce((a, b) => (b.pts > a.pts ? b : a)).text}</em></p>}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <div className="callout">
        {avg === null ? <p>Finish a scene to see a score.</p> : <p>Average so far: <strong>{avg} of 100</strong> across {done.length} {done.length === 1 ? 'scene' : 'scenes'} <Tag t="D" />.</p>}
        <p className="muted">Each scene is 40% the readings and 60% the next step <Tag t="A" src="mine" />. The answer key is mine and untested <Tag t="A" src="mine" />. These pictures are simple drawings made for this tool. Use this only to practice reading other people, never to judge how a participant holds themselves.</p>
      </div>
    </section>
  );
}
