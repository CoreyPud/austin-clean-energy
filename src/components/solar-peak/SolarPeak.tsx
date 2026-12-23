import { useEffect, useMemo, useState } from "react";
import {
  BATTERIES_APPROVED_MW, CIRCUIT_STUDY_URL, DAYS, DAY_KEYS, DEFAULT_LOW, LIMITS, LOW_RANGE, PATHS, PATH_KEYS,
  SOLAR_2035_GOAL_MW, SOURCES, YEARS,
} from "./solar-peak-data";
import type { DayKey, PathKey, Segment, Tag } from "./solar-peak-data";
import { clock, fmt, series, tenYears } from "./solar-peak-engine";
import { DayChart, TenYearChart } from "./solar-peak-charts";
import "./solar-peak.css";

const TagChip = ({ tag }: { tag: Tag | "estimate" }) => <span className="sp-tag">{tag}</span>;

const Segments = ({ parts }: { parts: Segment[] }) => (
  <>
    {parts.map((p, i) =>
      typeof p === "string" ? p : <a key={i} href={p.url} target="_blank" rel="noopener noreferrer">{p.label}</a>,
    )}
  </>
);

export default function SolarPeak() {
  const [path, setPath] = useState<PathKey>("roofs");
  const [day, setDay] = useState<DayKey>("spring");
  const [year, setYear] = useState(2035);
  const [low, setLow] = useState(DEFAULT_LOW);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (year >= 2035) {
      const done = window.setTimeout(() => setPlaying(false), 900);
      return () => window.clearTimeout(done);
    }
    const next = window.setTimeout(() => setYear(year + 1), 900);
    return () => window.clearTimeout(next);
  }, [playing, year]);

  const r = useMemo(() => series(path, day, year, low), [path, day, year, low]);
  const ten = useMemo(() => tenYears(day, low), [day, low]);
  const share = r.worst.sol / r.worst.dem;
  const has = r.mwh > 0.5;

  const togglePlay = () => {
    if (playing) return setPlaying(false);
    setYear(2026);
    setPlaying(true);
  };

  return (
    <div className="sp-root">
      <main className="sp-main">
        <h1>Too much solar in Austin? Look at the toughest 15 minutes</h1>

        <div className="sp-card">
          <p className="sp-answer" aria-live="polite">
            {has ? (
              <>With <b>{fmt(r.mw)} MW</b> of local solar in {year}, a {DAYS[day].words} makes up to <b>{fmt(r.pow)} MW more than Austin is using</b>. About {fmt(r.mwh)} MWh needs somewhere to go, and batteries can hold it for the evening.</>
            ) : (
              <>With <b>{fmt(r.mw)} MW</b> of local solar in {year}, even a {DAYS[day].words} <b>never makes more than Austin is using</b>. Solar tops out at {Math.round(share * 100)}% of demand.</>
            )}
          </p>
          <p><small>Demand is estimated, not measured Austin Energy data. Solar assumes a clear day.</small></p>
        </div>

        <div className="sp-card">
          <div className="sp-row">
            <span className="sp-label">Local solar buildout</span>
            <div className="sp-group" role="group" aria-label="Local solar buildout">
              {PATH_KEYS.map((k) => (
                <button key={k} type="button" aria-pressed={path === k} onClick={() => setPath(k)}>{PATHS[k].button}</button>
              ))}
            </div>
          </div>
          <div className="sp-row">
            <span className="sp-label">Day</span>
            <div className="sp-group" role="group" aria-label="Day type">
              {DAY_KEYS.map((k) => (
                <button key={k} type="button" aria-pressed={day === k} onClick={() => setDay(k)}>{DAYS[k].button}</button>
              ))}
            </div>
          </div>
          <div className="sp-row">
            <label className="sp-label" htmlFor="sp-year">Year</label>
            <input id="sp-year" type="range" min={2026} max={2035} value={year}
              onChange={(e) => { setPlaying(false); setYear(Number(e.target.value)); }} />
            <output>{year}</output>
            <button type="button" onClick={togglePlay}>{playing ? "Stop" : "Play 10 years"}</button>
          </div>
          <div className="sp-row">
            <label className="sp-label" htmlFor="sp-low">Lowest spring midday demand, 2026</label>
            <input id="sp-low" type="range" {...LOW_RANGE} value={low} onChange={(e) => setLow(Number(e.target.value))} />
            <output>{fmt(low)} MW</output> <TagChip tag="estimate" />
          </div>
        </div>

        <div className="sp-card">
          <h2>{DAYS[day].name}, {year}: {fmt(r.mw)} MW of local solar</h2>
          <div className="sp-legend">
            <span><i style={{ background: "var(--sp-dem)" }} />Austin demand</span>
            <span><i style={{ background: "var(--sp-sunfill)", border: "1px solid var(--sp-sun)" }} />Local solar</span>
            <span><i style={{ background: "var(--sp-overfill)" }} />Extra solar (charge batteries)</span>
            {has && <span><i style={{ background: "var(--sp-dem)", height: 3, verticalAlign: 3, opacity: 0.6 }} />Demand after evening battery discharge (dashed)</span>}
          </div>
          <DayChart result={r} />
        </div>

        <div className="sp-stats">
          <div className="sp-stat">
            <small>Solar at its highest, as a share of demand</small>
            <b>{Math.round(share * 100)}%</b>
            <small>{fmt(r.worst.sol)} MW of {fmt(r.worst.dem)} MW, around {clock(r.worst.h - 0.125)}</small>
          </div>
          <div className="sp-stat">
            <small>Battery needed to soak up the extra</small>
            <b>{has ? `${fmt(r.pow)} MW` : "None"}</b>
            <small>{has ? `and ${fmt(r.mwh)} MWh. For scale, ${BATTERIES_APPROVED_MW} MW of batteries are approved so far` : "nothing extra to store on this day"}</small>
          </div>
          <div className="sp-stat">
            <small>Local solar that fits before any extra</small>
            <b>{fmt(r.room)} MW</b>
            <small>{(r.room / SOLAR_2035_GOAL_MW).toFixed(1)} times the {SOLAR_2035_GOAL_MW} MW goal, system-wide</small>
          </div>
        </div>

        <div className="sp-card">
          <h2>Ten years: the toughest 15 minutes of the chosen day</h2>
          <p><small>Megawatts at the 15 minutes where solar is largest compared with demand. A line above the demand line means extra solar that day. The every-roof line is a stress test, not a forecast: it means adding about 220 MW a year, when the record year was 18.8 MW.</small></p>
          <div className="sp-legend">
            {PATH_KEYS.map((k) => <span key={k}><i style={{ background: PATHS[k].color }} />{PATHS[k].legend}</span>)}
            <span><i style={{ background: "var(--sp-mute)", height: 3, verticalAlign: 3 }} />Demand (dashed)</span>
          </div>
          <TenYearChart demand={ten.demand} solar={ten.solar} year={year} />
          <div className="sp-scroll">
            <table>
              <thead>
                <tr><th>Year</th><th>Demand, MW</th>{PATH_KEYS.map((k) => <th key={k}>{PATHS[k].column}</th>)}</tr>
              </thead>
              <tbody>
                {YEARS.map((yr, i) => (
                  <tr key={yr}><th>{yr}</th><td>{fmt(ten.demand[i])}</td>{PATH_KEYS.map((k) => <td key={k}>{fmt(ten.solar[k][i])}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="sp-card">
          <h2>The part that is local: neighborhood circuits</h2>
          <p>Fitting on the whole system does not mean fitting on every street. A consultant study for Austin Energy found <b>171 circuits, 40%, with less than 1 MW of room for new generation</b> <TagChip tag="sourced" />. It also suggested loosening one screening rule, from 20% to 60% of transformer peak <TagChip tag="sourced" />. Batteries on or near crowded circuits, upgrades and updated rules are the ways through. <a href={CIRCUIT_STUDY_URL} target="_blank" rel="noopener noreferrer">Overhead Resiliency Study, p. vi</a></p>
        </div>

        <div className="sp-card">
          <h2>Where the numbers come from</h2>
          <ul>
            {SOURCES.map((n, i) => <li key={i}><TagChip tag={n.tag} /> <Segments parts={n.parts} /></li>)}
          </ul>
          <h2>What this does not tell you</h2>
          <ul>
            {LIMITS.map((l, i) => (
              <li key={i}>
                <Segments parts={l.before} />
                {l.tag && <> <TagChip tag={l.tag} /></>}
                {l.after && <Segments parts={l.after} />}
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}
