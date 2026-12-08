// PvWattsAdminSettings.tsx
// Admin page for the solar proposal tool: every PVWatts-style setting in one place, with a live test run.
// Route it at /admin/pvwatts-settings and put it behind your own admin check: this page has NO login logic.
// Other pages read the saved values with loadSettings() and call runPvModel(settings).
import React, { useMemo, useRef, useState } from "react";
import {
  ARRAY_TYPES, LOSS_META, MONTHS, PvSettings, SECTIONS, SETTING_DEFS, SOURCES, Section, SettingDef, Tag,
  effectiveLossPct, loadSettings, mergeWithDefaults, resetSettings, saveSettings, settingWarnings,
  totalLossPct, validateSettings, DEFAULT_SETTINGS, usesAustinMonthlyWeather,
} from "./pvwatts-settings-data";
import { NrelCheck, compareWithNrel, lifetimeProduction, runPvModel } from "./pvwatts-engine";
import { EquipmentLibrary, Resolved, applyEquipment, loadEquipment, saveEquipment } from "./pvwatts-equipment";
import EquipmentPanel from "./EquipmentPanel";
import GoogleRoofRun from "./GoogleRoofRun";
import { DayProfile, LossWaterfall, MonthlyBars } from "./pvwatts-charts";
import "./pvwatts-admin.css";

type Tab = Section | "Equipment" | "Test run" | "Detailed Solar";
const fmt = (n: number, d = 0) => n.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });

const TAG_HELP: Record<Tag, string> = {
  sourced: "Taken from a published NREL document (link shown).",
  derived: "Computed from other values on this page.",
  assumption: "Our choice, not NREL's. Change it if you know better.",
};

function TagBadge({ tag }: { tag: Tag }) {
  return <span className={`pva-tag pva-tag-${tag}`} title={TAG_HELP[tag]}>{tag}</span>;
}

function SourceLink({ source }: { source: keyof typeof SOURCES }) {
  const s = SOURCES[source];
  if (!s.url) return <span className="pva-src">{s.label}</span>;
  return <a className="pva-src" href={s.url} target="_blank" rel="noreferrer">{s.label}</a>;
}

function numOrNaN(v: string): number { return v.trim() === "" ? NaN : Number(v); }

function NumberInput({ value, onChange, def, id, invalid }: { value: number; onChange: (n: number) => void; def?: SettingDef; id: string; invalid: boolean }) {
  return (
    <input id={id} className={`pva-input${invalid ? " pva-invalid" : ""}`} type="number" inputMode="decimal"
      value={Number.isFinite(value) ? value : ""} min={def?.min} max={def?.max} step={def?.step ?? "any"}
      aria-invalid={invalid} onChange={e => onChange(numOrNaN(e.target.value))} />
  );
}

function MonthlyInputs({ def, values, onChange, invalid }: { def: SettingDef; values: number[]; onChange: (v: number[]) => void; invalid: boolean }) {
  const fillAll = () => { const v = values[0]; if (typeof v === "number" && Number.isFinite(v)) onChange(Array(12).fill(v)); };
  return (
    <div>
      <div className="pva-months">
        {MONTHS.map((m, i) => (
          <label key={m} className="pva-month">
            <span>{m}</span>
            <input className={`pva-input${invalid ? " pva-invalid" : ""}`} type="number" inputMode="decimal" step={def.step ?? "any"} min={def.min} max={def.max}
              value={Number.isFinite(values[i]) ? values[i] : ""}
              onChange={e => { const n = [...values]; n[i] = numOrNaN(e.target.value); onChange(n); }} />
          </label>
        ))}
      </div>
      <button type="button" className="pva-link-btn" onClick={fillAll}>Copy January to all months</button>
    </div>
  );
}

function SettingRow({ def, s, set, error }: { def: SettingDef; s: PvSettings; set: (k: keyof PvSettings, v: unknown) => void; error?: string }) {
  const id = `pva-${def.key}`;
  const value = (s as unknown as Record<string, unknown>)[def.key];
  const customWeather = (def.key === "ghiMonthly" || def.key === "tempMonthly") && JSON.stringify(value) !== JSON.stringify(DEFAULT_SETTINGS[def.key]);
  const disabled = (def.key === "soilingMonthly" && !s.useMonthlySoiling) || (def.key === "manualLossPct" && s.lossMode !== "manual");
  return (
    <div className={`pva-row${disabled ? " pva-disabled" : ""}`}>
      <div className="pva-row-label">
        <label htmlFor={id}>{def.label}{def.units ? <em> ({def.units})</em> : null}</label>
        <div className="pva-meta">
          <TagBadge tag={customWeather ? "assumption" : def.tag} />
          {customWeather ? <span className="pva-src">Custom inputs; original baseline below</span> : <SourceLink source={def.source} />}
          {def.api && <code className="pva-api" title="Matching parameter in NREL's API">{def.api}</code>}
          {def.pvwattsDefault && <span className="pva-default">PVWatts default: {def.pvwattsDefault}</span>}
        </div>
      </div>
      <div className="pva-row-control">
        {def.kind === "number" && <NumberInput id={id} def={def} value={value as number} invalid={!!error} onChange={n => set(def.key, n)} />}
        {def.kind === "select" && (
          <select id={id} className="pva-input" value={String(value)} onChange={e => {
            const o = def.options?.find(x => String(x.value) === e.target.value); if (o) set(def.key, o.value);
          }}>
            {def.options?.map(o => <option key={String(o.value)} value={String(o.value)}>{o.label}</option>)}
          </select>
        )}
        {def.kind === "toggle" && (
          <label className="pva-toggle"><input id={id} type="checkbox" checked={value as boolean} onChange={e => set(def.key, e.target.checked)} /><span>{(value as boolean) ? "On" : "Off"}</span></label>
        )}
        {def.kind === "monthly" && <MonthlyInputs def={def} values={value as number[]} invalid={!!error} onChange={v => set(def.key, v)} />}
        {def.key === "tilt" && <button type="button" className="pva-link-btn" onClick={() => set("tilt", Math.round(Math.abs(s.latitude)))}>Set to latitude ({Math.round(Math.abs(s.latitude))})</button>}
        {error && <p className="pva-error" role="alert">{error}</p>}
        <p className="pva-help">{def.help}</p>
      </div>
    </div>
  );
}

function LossesPanel({ s, set, errors }: { s: PvSettings; set: (k: keyof PvSettings, v: unknown) => void; errors: Record<string, string> }) {
  const total = totalLossPct(s.losses, s.useMonthlySoiling);
  return (
    <div className={`pva-losses${s.lossMode === "manual" ? " pva-disabled" : ""}`}>
      <h3>Loss calculator</h3>
      <p className="pva-help">PVWatts breaks system losses into ten categories. Losses compound, so the total is less than the sum.
        Defaults come from <a className="pva-src" href={SOURCES.pvlib.url} target="_blank" rel="noreferrer">pvlib's copy of PVWatts's defaults</a>; confirm them against the live calculator. <TagBadge tag="sourced" /></p>
      <table className="pva-table">
        <thead><tr><th>Category</th><th>Loss (%)</th><th>Note</th></tr></thead>
        <tbody>
          {LOSS_META.map(m => {
            const skipped = m.key === "soiling" && s.useMonthlySoiling;
            return (
              <tr key={m.key} className={skipped ? "pva-disabled" : ""}>
                <td>{m.label}</td>
                <td>
                  <input aria-label={`${m.label} loss percent`} className={`pva-input pva-narrow${errors[`losses.${m.key}`] ? " pva-invalid" : ""}`} type="number" step="0.1" min={0} max={99}
                    value={Number.isFinite(s.losses[m.key]) ? s.losses[m.key] : ""}
                    onChange={e => set("losses", { ...s.losses, [m.key]: numOrNaN(e.target.value) })} />
                </td>
                <td>{skipped ? "Skipped: monthly soiling is on" : m.help}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot><tr><th>Total (derived)</th><th>{fmt(total, 2)}%</th><td><TagBadge tag="derived" /> 1 minus the product of (1 minus each loss)</td></tr></tfoot>
      </table>
      <button type="button" className="pva-link-btn" onClick={() => set("losses", { ...DEFAULT_SETTINGS.losses })}>Restore loss defaults</button>
    </div>
  );
}

function NrelPanel({ s, gamma }: { s: PvSettings; gamma?: number }) {
  const [key, setKey] = useState(() => { try { return localStorage.getItem("pvwatts-nrel-key") ?? "DEMO_KEY"; } catch { return "DEMO_KEY"; } });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [res, setRes] = useState<NrelCheck | null>(null);
  const mine = useMemo(() => runPvModel(s, { gammaPctPerC: gamma }), [s, gamma]);
  async function go() {
    setBusy(true); setErr(""); setRes(null);
    try { try { localStorage.setItem("pvwatts-nrel-key", key); } catch { /* ignore */ } setRes(await compareWithNrel(s, key)); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }
  const diff = res ? ((mine.acAnnual - res.acAnnual) / res.acAnnual) * 100 : 0;
  return (
    <section className="pva-card">
      <h3>Check against NREL's PVWatts</h3>
      <p className="pva-help">Sends the values currently in the form to NREL's service and compares annual AC energy. NREL uses its own hourly weather dataset for the site; this page uses editable monthly Austin Camp Mabry TMY3 averages and representative days. These are not identical weather datasets or models. NREL can only take its three module-type presets, so a panel's own temperature coefficient is not sent. Needs an <a className="pva-src" href="https://developer.nrel.gov/signup/" target="_blank" rel="noreferrer">NREL API key</a>; DEMO_KEY is rate limited. This comparison sends the inputs to NREL; roof lookups and spec-sheet reading use separate services.</p>
      <div className="pva-inline">
        <label>API key <input className="pva-input" value={key} onChange={e => setKey(e.target.value)} /></label>
        <button type="button" className="pva-btn" onClick={go} disabled={busy}>{busy ? "Asking NREL..." : "Compare"}</button>
      </div>
      {err && <p className="pva-error" role="alert">Could not get a result from NREL: {err}. Nothing was guessed in its place.</p>}
      {res && (
        <>
          <table className="pva-table">
            <thead><tr><th></th><th>Annual AC (kWh)</th><th>Tag</th></tr></thead>
            <tbody>
              <tr><td>This page's model</td><td>{fmt(mine.acAnnual)}</td><td><TagBadge tag="derived" /></td></tr>
              <tr><td>NREL PVWatts{res.station ? ` (station: ${res.station})` : ""}</td><td>{fmt(res.acAnnual)}</td><td><TagBadge tag="sourced" /></td></tr>
              <tr><td>Difference</td><td>{diff >= 0 ? "+" : ""}{fmt(diff, 1)}%</td><td><TagBadge tag="derived" /></td></tr>
            </tbody>
          </table>
          <MonthlyBars unit="kWh AC" label="Monthly AC energy: this model versus NREL" series={[
            { name: "This model", values: mine.acMonthly, cls: "pva-bar-total" },
            { name: "NREL", values: res.acMonthly, cls: "pva-bar-alt" }]} />
        </>
      )}
    </section>
  );
}

function TestRun({ s, resolved }: { s: PvSettings; resolved: Resolved }) {
  const r = useMemo(() => runPvModel(s, { gammaPctPerC: resolved.gammaPctPerC }), [s, resolved.gammaPctPerC]);
  const degr = resolved.annualDegPct ?? 0.5;
  const life = useMemo(() => lifetimeProduction(r.acAnnual, degr, 25), [r.acAnnual, degr]);
  const [month, setMonth] = useState(5);
  const arr = ARRAY_TYPES.find(a => a.code === s.arrayType);
  return (
    <div className="pva-test">
      <p className="pva-help">Runs on the values currently in the form, saved or not. Every figure here is <TagBadge tag="derived" /> from the settings and {usesAustinMonthlyWeather(s) ? "Austin Camp Mabry TMY3 monthly averages" : "custom monthly weather inputs"}. Annual output is the sum of the twelve monthly outputs.</p>
      {resolved.active && resolved.notes.length > 0 && (
        <section className="pva-card"><h3>Equipment in use</h3><ul className="pva-notes">{resolved.notes.map(n => <li key={n.text}><TagBadge tag={n.tag} /> {n.text}</li>)}</ul></section>
      )}
      <div className="pva-kpis">
        <div className="pva-kpi"><span>System size</span><strong>{fmt(s.systemCapacityKw, 2)} kW DC</strong></div>
        <div className="pva-kpi"><span>Annual AC energy</span><strong>{fmt(r.acAnnual)} kWh</strong></div>
        <div className="pva-kpi"><span>Specific yield</span><strong>{fmt(r.specificYield)} kWh/kW</strong></div>
        <div className="pva-kpi"><span>Capacity factor</span><strong>{fmt(r.capacityFactorPct, 1)}%</strong></div>
        <div className="pva-kpi"><span>System losses applied</span><strong>{fmt(r.lossPct, 2)}%</strong></div>
        <div className="pva-kpi"><span>Clipped by inverter</span><strong>{fmt(r.clippedKwh)} kWh</strong></div>
      </div>
      <section className="pva-card"><h3>Monthly AC energy</h3>
        <MonthlyBars unit="kWh AC" label="Monthly AC energy" series={[{ name: "AC energy", values: r.acMonthly, cls: "pva-bar-total" }]} /></section>
      <section className="pva-card"><h3>Where the energy goes (annual)</h3><LossWaterfall steps={r.waterfall} /></section>
      <section className="pva-card"><h3>Typical day</h3>
        <label className="pva-inline">Month <select className="pva-input pva-narrow" value={month} onChange={e => setMonth(Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
        <DayProfile kw={r.dayProfileKw[month] ?? []} month={month} acRating={s.systemCapacityKw / s.dcAcRatio} />
      </section>
      <section className="pva-card"><h3>Monthly table</h3>
        <div className="pva-scroll"><table className="pva-table">
          <thead><tr><th>Month</th><th>Solar resource (kWh/m2/day)</th><th>POA (kWh/m2)</th><th>DC (kWh)</th><th>AC (kWh)</th></tr></thead>
          <tbody>{MONTHS.map((m, i) => <tr key={m}><td>{m}</td><td>{fmt(r.solradMonthly[i] ?? 0, 2)}</td><td>{fmt(r.poaMonthly[i] ?? 0)}</td><td>{fmt(r.dcMonthly[i] ?? 0)}</td><td>{fmt(r.acMonthly[i] ?? 0)}</td></tr>)}</tbody>
          <tfoot><tr><th>Year</th><th>{fmt(r.solradAnnual, 2)}</th><th>{fmt(r.poaAnnual)}</th><th>{fmt(r.dcAnnual)}</th><th>{fmt(r.acAnnual)}</th></tr></tfoot>
        </table></div>
        <p className="pva-help">Array: {arr?.name}. {arr?.note}.</p>
      </section>
      <section className="pva-card"><h3>25-year production</h3>
        <p className="pva-help">Year 1 is the modeled year. Later years apply {fmt(degr, 2)}%/yr degradation <TagBadge tag={resolved.annualDegPct !== null ? "sourced" : "assumption"} /> {resolved.annualDegPct !== null ? "from the panel spec sheet." : "as a placeholder: no panel selected or no figure on its sheet."}</p>
        <div className="pva-scroll"><table className="pva-table pva-lifetime">
          <thead><tr><th>Year</th>{[1, 5, 10, 15, 20, 25].map(y => <th key={y}>{y}</th>)}<th>25-yr total</th></tr></thead>
          <tbody><tr><td>AC (kWh)</td>{[1, 5, 10, 15, 20, 25].map(y => <td key={y}>{fmt(life[y - 1]?.kwh ?? 0)}</td>)}<td>{fmt(life[24]?.cumulative ?? 0)}</td></tr></tbody>
        </table></div>
      </section>
      <NrelPanel s={s} gamma={resolved.gammaPctPerC} />
      <section className="pva-card pva-limits">
        <h3>What this page does not tell you</h3>
        <ul>
          <li>It is not NREL's model. It uses one representative day per month, so it cannot see cloudy-day swings and will understate inverter clipping.</li>
          <li>The default monthly sunshine and temperature come from published Austin Camp Mabry TMY3 typical-year weather, not live weather. Wind speed and day/night temperature swing remain simplified editable assumptions; hourly simulation is needed for more accurate clipping and temperature effects.</li>
          <li>Tilt is ignored for trackers, and tracker shading is simplified.</li>
          <li>Module efficiency and temperature figures come from a 2019 NREL paper; the live calculator may use newer ones.</li>
          <li>Thermal constants, optical constants, and the bifacial rear-side model are our assumptions (tagged on the Model constants tab).</li>
          <li>There is no sign-in on this page. Restrict the route in your app.</li>
        </ul>
      </section>
    </div>
  );
}

export default function PvWattsAdminSettings() {
  const [s, setS] = useState<PvSettings>(() => loadSettings());
  const savedJson = useRef(JSON.stringify(s));
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(window.location.search).get("address") ? "Detailed Solar" : "System"));
  const [notice, setNotice] = useState("");
  const [lib, setLibState] = useState<EquipmentLibrary>(() => loadEquipment());
  const setLib = (l: EquipmentLibrary) => { setLibState(l); saveEquipment(l); };
  const fileRef = useRef<HTMLInputElement>(null);
  const errors = useMemo(() => validateSettings(s), [s]);
  const warnings = useMemo(() => settingWarnings(s), [s]);
  const dirty = JSON.stringify(s) !== savedJson.current;
  const hasErrors = Object.keys(errors).length > 0;
  const resolved = useMemo(() => applyEquipment(s, lib), [s, lib]);

  const set = (k: keyof PvSettings, v: unknown) => { setNotice(""); setS(p => ({ ...p, [k]: v } as PvSettings)); };
  const save = () => {
    if (hasErrors) return;
    if (saveSettings(s)) { savedJson.current = JSON.stringify(s); setNotice("Saved in this browser. Other pages read it with loadSettings()."); }
    else setNotice("Could not save: browser storage is blocked.");
  };
  const reset = () => { if (window.confirm("Restore every setting to its starting value?")) { const d = resetSettings(); savedJson.current = JSON.stringify(d); setS(d); setNotice("Restored defaults."); } };
  const exportJson = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }));
    const a = document.createElement("a"); a.href = url; a.download = "pvwatts-settings.json"; a.click(); URL.revokeObjectURL(url);
  };
  const importJson = (f: File) => {
    const rd = new FileReader();
    rd.onload = () => { try { setS(mergeWithDefaults(JSON.parse(String(rd.result)))); setNotice("Imported. Review, then Save."); } catch { setNotice("That file is not valid settings JSON."); } };
    rd.readAsText(f);
  };

  const tabs: Tab[] = [...SECTIONS, "Equipment", "Test run", "Detailed Solar"];
  const sectionDefs = (sec: Section) => SETTING_DEFS.filter(d => d.section === sec);
  const sectionHasError = (sec: Section) => sectionDefs(sec).some(d => errors[d.key]) || (sec === "Losses" && Object.keys(errors).some(k => k.startsWith("losses.")));

  return (
    <div className="pva">
      <header className="pva-head">
        <div>
          <h1>Solar estimate settings</h1>
          <p className="pva-sub">PVWatts-style settings for this separate test model; Detailed Solar combines them with Google roof and shade data. Effective system losses: <strong>{fmt(effectiveLossPct(resolved.settings), 2)}%</strong> <TagBadge tag="derived" /></p>
        </div>
        <div className="pva-actions">
          <button type="button" className="pva-btn pva-primary" onClick={save} disabled={!dirty || hasErrors}>{dirty ? "Save changes" : "Saved"}</button>
          <button type="button" className="pva-btn" onClick={exportJson}>Export</button>
          <button type="button" className="pva-btn" onClick={() => fileRef.current?.click()}>Import</button>
          <button type="button" className="pva-btn" onClick={reset}>Reset</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={e => { const f = e.target.files?.[0]; if (f) importJson(f); e.target.value = ""; }} />
        </div>
      </header>

      <div className="pva-legend-tags"><span>Every setting is tagged:</span> <TagBadge tag="sourced" /> <TagBadge tag="derived" /> <TagBadge tag="assumption" /></div>
      {notice && <p className="pva-notice" role="status">{notice}</p>}
      {hasErrors && <p className="pva-error" role="alert">Fix the highlighted fields to save ({Object.keys(errors).length} problem{Object.keys(errors).length === 1 ? "" : "s"}).</p>}
      {warnings.map(w => <p key={w} className="pva-warn">{w}</p>)}

      <nav className="pva-tabs" role="tablist" aria-label="Settings sections">
        {tabs.map(t => (
          <button key={t} role="tab" aria-selected={tab === t} className={`pva-tab${tab === t ? " pva-tab-on" : ""}`} onClick={() => setTab(t)}>
            {t}{t !== "Test run" && t !== "Equipment" && t !== "Detailed Solar" && sectionHasError(t) ? " •" : ""}
          </button>
        ))}
      </nav>

      <main className="pva-panel" role="tabpanel">
        {tab === "Detailed Solar" ? <GoogleRoofRun s={s} resolved={resolved} lib={lib} /> : tab === "Test run" ? <TestRun s={resolved.settings} resolved={resolved} /> : tab === "Equipment" ? <EquipmentPanel lib={lib} setLib={setLib} resolved={resolved} /> : (
          <>
            {sectionDefs(tab).map(d => <SettingRow key={d.key} def={d} s={s} set={set} error={errors[d.key]} />)}
            {tab === "Losses" && <LossesPanel s={s} set={set} errors={errors} />}
            {tab === "Model constants" && (
              <div className="pva-card">
                <h3>Thermal constants by array type</h3>
                <p className="pva-help"><TagBadge tag="assumption" /> Faiman cell-temperature coefficients. Typical literature values, not NREL's. Edit them in pvwatts-settings-data.ts.</p>
                <table className="pva-table"><thead><tr><th>Array type</th><th>u0 (W/m2/K)</th><th>u1 (W/m3/s/K)</th></tr></thead>
                  <tbody>{ARRAY_TYPES.map(a => <tr key={a.code}><td>{a.name}</td><td>{a.u0}</td><td>{a.u1}</td></tr>)}</tbody></table>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
