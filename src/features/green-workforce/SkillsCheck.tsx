import { CHECKS, CLAIM_EXPECTED, CLAIM_LEVELS } from './skillcheck';
import type { Check } from './skillcheck';
import { claimMessage, sheetPasses } from './engine';
import type { CheckState, Evidence } from './engine';
import { Tag } from './Tag';

const fresh = (c: Check): CheckState => ({ answers: c.questions.map(() => null), formula: '', writeChecks: (c.writing?.checks ?? []).map(() => false), reply: '', navRating: null, locked: false });

export function checkScore(c: Check, st: CheckState): number | null {
  if (c.writing) {
    const n = c.writing.checks.length;
    return Math.round((100 * (st.navRating !== null ? st.navRating : st.writeChecks.filter(Boolean).length)) / n);
  }
  let right = c.questions.reduce((s, q, i) => s + (st.answers[i] === q.correct ? 1 : 0), 0);
  let total = c.questions.length;
  if (c.sheet) { total += 1; right += sheetPasses(st.formula, c.sheet.cells, c.sheet.expected).ok ? 1 : 0; }
  return total ? Math.round((100 * right) / total) : null;
}

export function SkillsCheck({ ev, setEv, navigator }: { ev: Evidence; setEv: (e: Evidence) => void; navigator: boolean }) {
  const getState = (c: Check): CheckState => { const s = ev.checks[c.key]; return s && s.answers.length === c.questions.length ? s : fresh(c); };
  const setState = (c: Check, s: CheckState) => setEv({ ...ev, checks: { ...ev.checks, [c.key]: s } });
  return (
    <section aria-labelledby="sc-h">
      <h2 id="sc-h">Skills check: what you say, and what you show</h2>
      <p className="lead">First say how good you are at each skill. Then do a short practice task. We compare the two. The goal is to find what to practice, not to catch anyone out. Several questions is a small sample, so one result is only a clue.</p>
      {CHECKS.map(c => {
        const st = getState(c);
        const claim = ev.claims[c.key] ?? null;
        const complete = c.writing ? st.reply.trim().length > 0 : st.answers.every(a => a !== null) && (!c.sheet || st.formula.trim().length > 0);
        const score = st.locked ? checkScore(c, st) : null;
        return (
          <div key={c.key} className="panel">
            <h3>{c.label}</h3>
            <p className="muted">{c.blurb}</p>
            <label>How good are you at this?
              <select value={claim ?? ''} onChange={e => setEv({ ...ev, claims: { ...ev.claims, [c.key]: e.target.value === '' ? -1 : Number(e.target.value) } })} disabled={st.locked}>
                <option value="">Choose</option>
                {CLAIM_LEVELS.map((l, i) => <option key={i} value={i}>{l}</option>)}
              </select>
            </label>
            {claim !== null && claim >= 0 && <>
              {c.doc && <pre className="doc" aria-label="Example work order">{c.doc.join('\n')}</pre>}
              {c.questions.map((q, qi) => (
                <fieldset key={qi} className="scn" disabled={st.locked}>
                  <legend>{qi + 1}. {q.prompt}</legend>
                  {q.options.map((o, oi) => (
                    <label key={oi} className="opt"><input type="radio" name={`${c.key}-${qi}`} checked={st.answers[qi] === oi} onChange={() => { const a = [...st.answers]; a[qi] = oi; setState(c, { ...st, answers: a }); }} /> {o}</label>
                  ))}
                  {st.locked && <p className="feedback">You chose: {st.answers[qi] !== null ? q.options[st.answers[qi] as number] : 'no answer'}. {st.answers[qi] === q.correct ? 'Right.' : `Not quite. Best answer: ${q.options[q.correct]}`} {q.why}</p>}
                </fieldset>
              ))}
              {c.sheet && (() => {
                const sh = c.sheet; const res = sheetPasses(st.formula, sh.cells, sh.expected);
                return (
                  <div className="sheet-task">
                    <p>{sh.intro}</p>
                    <table className="sheet" aria-label="Practice spreadsheet">
                      <thead><tr><th></th>{sh.cols.map(x => <th key={x}>{x}</th>)}</tr></thead>
                      <tbody>
                        {Array.from({ length: sh.rows }, (_, r) => (
                          <tr key={r}><th>{r + 1}</th>{sh.cols.map(col => {
                            const ref = `${col}${r + 1}`;
                            if (ref === sh.answerCell) return <td key={ref}><input aria-label={`Cell ${ref}`} value={st.formula} disabled={st.locked} onChange={e => setState(c, { ...st, formula: e.target.value })} placeholder="=..." /></td>;
                            return <td key={ref}>{sh.labels[ref] ?? sh.cells[ref] ?? ''}</td>;
                          })}</tr>
                        ))}
                      </tbody>
                    </table>
                    <p className="muted">{st.formula.trim() === '' ? 'Type a formula that starts with =' : res.value === null ? 'That formula does not work yet.' : `Your formula shows ${Number(res.value.toFixed(4))}.`}</p>
                    {st.locked && <p className="feedback">{res.ok ? 'Correct.' : `Not quite. The answer is ${sh.expected}, and it should use the cells, not a typed number.`}</p>}
                  </div>
                );
              })()}
              {c.writing && (
                <div>
                  <p>{c.writing.message}</p>
                  <label>Your reply<textarea rows={4} value={st.reply} disabled={st.locked} onChange={e => setState(c, { ...st, reply: e.target.value })} /></label>
                  <div className="checks">
                    {c.writing.checks.map((k, i) => (
                      <label key={k} className="check"><input type="checkbox" checked={st.writeChecks[i]} disabled={st.locked} onChange={e => { const w = [...st.writeChecks]; w[i] = e.target.checked; setState(c, { ...st, writeChecks: w }); }} /> {k}</label>
                    ))}
                  </div>
                  <p className="muted">Tick what your reply does. This tool does not read it. A navigator's rating replaces your ticks.</p>
                  {navigator && (
                    <label>Navigator rating, 0 to {c.writing.checks.length}
                      <select value={st.navRating ?? ''} disabled={st.locked} onChange={e => setState(c, { ...st, navRating: e.target.value === '' ? null : Number(e.target.value) })}>
                        <option value="">No rating</option>{Array.from({ length: c.writing.checks.length + 1 }, (_, n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    </label>
                  )}
                </div>
              )}
              {!st.locked && <button type="button" className="primary" disabled={!complete} onClick={() => setState(c, { ...st, locked: true })}>Check this skill</button>}
              {st.locked && score !== null && (
                <div className="callout">
                  <p>You said: <strong>{CLAIM_LEVELS[claim]}</strong>. The practice shows <strong>{score} of 100</strong> <Tag t="D" />. {claimMessage(claim, score, CLAIM_EXPECTED)}</p>
                  <p className="muted">A person at that level would typically score about {CLAIM_EXPECTED[claim]} <Tag t="A" src="mine" />. Within 20 points counts as a match <Tag t="A" src="mine" />.</p>
                  <button type="button" onClick={() => setState(c, fresh(c))}>Try again</button>
                </div>
              )}
            </>}
          </div>
        );
      })}
    </section>
  );
}
