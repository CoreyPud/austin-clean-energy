// EquipmentPanel.tsx
// "Equipment" tab: upload a panel or inverter spec sheet, review what was read, save it to a library,
// then choose which panel and inverter the estimate should use.
import React, { useRef, useState } from "react";
import { Tag } from "./pvwatts-settings-data";
import {
  Equipment, EquipmentLibrary, FIELDS_BY_KIND, FieldDef, FieldValue, Kind, Resolved,
  checkEquipment, derivedEfficiency, draftFromExtraction, equipmentName, extractDatasheet, fillDerivedEfficiency,
} from "./pvwatts-equipment";

const TAG_HELP: Record<Tag, string> = {
  sourced: "Read from the uploaded spec sheet.",
  derived: "Computed from other values.",
  assumption: "Our choice, not from the sheet.",
};
function TagBadge({ tag }: { tag: Tag }) { return <span className={`pva-tag pva-tag-${tag}`} title={TAG_HELP[tag]}>{tag}</span>; }

function blankDraft(kind: Kind): Equipment {
  const values: Record<string, FieldValue> = {};
  for (const d of FIELDS_BY_KIND[kind]) values[d.key] = null;
  return { id: "", kind, name: "", sourceFile: "typed in by hand", addedAt: new Date().toISOString(), values, meta: {} };
}
const newId = () => `eq-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function FieldInput({ def, value, onChange, invalid }: { def: FieldDef; value: FieldValue; onChange: (v: FieldValue) => void; invalid: boolean }) {
  const id = `pva-eq-${def.key}`;
  if (def.type === "boolean") {
    return (
      <select id={id} className="pva-input" value={value === null ? "" : String(value)} onChange={e => onChange(e.target.value === "" ? null : e.target.value === "true")}>
        <option value="">Not stated</option><option value="true">Yes</option><option value="false">No</option>
      </select>
    );
  }
  if (def.type === "text") {
    return <input id={id} className={`pva-input${invalid ? " pva-invalid" : ""}`} value={typeof value === "string" ? value : ""} onChange={e => onChange(e.target.value === "" ? null : e.target.value)} />;
  }
  return (
    <input id={id} className={`pva-input${invalid ? " pva-invalid" : ""}`} type="number" inputMode="decimal" step={def.step ?? "any"}
      value={typeof value === "number" && Number.isFinite(value) ? value : ""} aria-invalid={invalid}
      onChange={e => onChange(e.target.value.trim() === "" ? null : Number(e.target.value))} />
  );
}

function DraftForm({ draft, setDraft, onSave, onCancel, variantNote }: {
  draft: Equipment; setDraft: (e: Equipment) => void; onSave: (e: Equipment) => void; onCancel: () => void; variantNote: string;
}) {
  const { errors, warnings } = checkEquipment(draft);
  const hasErrors = Object.keys(errors).length > 0;
  const set = (k: string, v: FieldValue) => {
    const values = { ...draft.values, [k]: v };
    const meta = { ...draft.meta };
    if (v === null) delete meta[k]; else meta[k] = { tag: "assumption", note: "Entered or changed by hand." };
    if (draft.kind === "panel" && k !== "efficiencyPct") {
      if (meta.efficiencyPct?.tag === "derived") { values.efficiencyPct = null; delete meta.efficiencyPct; }
      fillDerivedEfficiency(values, meta);
    }
    setDraft({ ...draft, values, meta });
  };
  const missing = FIELDS_BY_KIND[draft.kind].filter(d => draft.values[d.key] === null && !d.essential).length;
  return (
    <section className="pva-card">
      <h3>Review: {equipmentName(draft)} <span className="pva-sub">({draft.kind})</span></h3>
      <p className="pva-help">Source: {draft.sourceFile}. Check every value against the sheet before saving. {missing > 0 ? `${missing} optional field${missing === 1 ? " was" : "s were"} not on the sheet and left blank.` : ""}</p>
      {variantNote && <p className="pva-warn">Which model was read: {variantNote}</p>}
      {warnings.map(w => <p key={w} className="pva-warn">{w}</p>)}
      <div className="pva-scroll">
        <table className="pva-table pva-eqtable">
          <thead><tr><th>Field</th><th>Value</th><th>Status</th><th>Where it came from</th></tr></thead>
          <tbody>
            {FIELDS_BY_KIND[draft.kind].map(d => {
              const m = draft.meta[d.key]; const err = errors[d.key];
              return (
                <tr key={d.key} className={draft.values[d.key] === null && d.essential ? "pva-needs" : ""}>
                  <td><label htmlFor={`pva-eq-${d.key}`}>{d.label}{d.units ? <em> ({d.units})</em> : null}{d.essential ? " *" : ""}</label></td>
                  <td>
                    <FieldInput def={d} value={draft.values[d.key] ?? null} invalid={!!err} onChange={v => set(d.key, v)} />
                    {err && <p className="pva-error" role="alert">{err}</p>}
                  </td>
                  <td>{m ? <TagBadge tag={m.tag} /> : <span className="pva-tag pva-tag-missing">not on sheet</span>}</td>
                  <td className="pva-help">{m?.note || d.hint}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="pva-actions pva-gap">
        <button type="button" className="pva-btn pva-primary" disabled={hasErrors} onClick={() => onSave({ ...draft, id: draft.id || newId(), name: equipmentName(draft) })}>Save to library</button>
        <button type="button" className="pva-btn" onClick={onCancel}>Discard</button>
      </div>
      <p className="pva-help">* required. Saved values are used exactly as shown here.</p>
    </section>
  );
}

function summary(e: Equipment): string {
  const v = e.values;
  if (e.kind === "panel") {
    const parts: string[] = [];
    if (typeof v.pmaxW === "number") parts.push(`${v.pmaxW} W`);
    if (typeof v.efficiencyPct === "number") parts.push(`${v.efficiencyPct}% eff.`);
    if (typeof v.gammaPctPerC === "number") parts.push(`${v.gammaPctPerC} %/C`);
    return parts.join(" · ");
  }
  const parts: string[] = [];
  if (typeof v.acKw === "number") parts.push(`${v.acKw} kW AC`);
  if (typeof v.cecEffPct === "number") parts.push(`${v.cecEffPct}% CEC`);
  else if (typeof v.peakEffPct === "number") parts.push(`${v.peakEffPct}% peak`);
  return parts.join(" · ");
}

export default function EquipmentPanel({ lib, setLib, resolved }: { lib: EquipmentLibrary; setLib: (l: EquipmentLibrary) => void; resolved: Resolved }) {
  const [kind, setKind] = useState<Kind>("panel");
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [draft, setDraft] = useState<Equipment | null>(null);
  const [variantNote, setVariantNote] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(f: File) {
    setBusy(true); setErr(""); setDraft(null); setVariantNote("");
    try {
      const resp = await extractDatasheet(kind, f, hint);
      setDraft(draftFromExtraction(kind, resp, f.name)); setVariantNote(resp.variantNote ?? "");
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    setBusy(false);
  }
  const save = (e: Equipment) => {
    const items = [...lib.items.filter(i => i.id !== e.id), e];
    const selection = { ...lib.selection };
    if (e.kind === "panel" && !selection.panelId) selection.panelId = e.id;
    if (e.kind === "inverter" && !selection.inverterId) selection.inverterId = e.id;
    setLib({ items, selection }); setDraft(null);
  };
  const remove = (id: string) => {
    if (!window.confirm("Remove this item from the library?")) return;
    const selection = { ...lib.selection };
    if (selection.panelId === id) selection.panelId = null;
    if (selection.inverterId === id) selection.inverterId = null;
    setLib({ items: lib.items.filter(i => i.id !== id), selection });
  };
  const sel = lib.selection;
  const setSel = (p: Partial<typeof sel>) => setLib({ ...lib, selection: { ...sel, ...p } });
  const panels = lib.items.filter(i => i.kind === "panel"), inverters = lib.items.filter(i => i.kind === "inverter");
  const selPanel = panels.find(p => p.id === sel.panelId);
  const dEff = selPanel ? derivedEfficiency(selPanel.values) : null;

  return (
    <div>
      <section className="pva-card">
        <h3>Upload a spec sheet</h3>
        <p className="pva-help">The PDF is sent to an AI reading service through your backend function. It returns only what the sheet states; anything it cannot find stays blank. Nothing is saved until you review it. PDFs up to 10 MB.</p>
        <div className="pva-inline">
          <label>Type
            <select className="pva-input" value={kind} onChange={e => setKind(e.target.value as Kind)}><option value="panel">Solar panel</option><option value="inverter">Inverter</option></select>
          </label>
          <label>Model or wattage to read (optional)
            <input className="pva-input" placeholder="e.g. 410W, or the model name" value={hint} onChange={e => setHint(e.target.value)} />
          </label>
          <button type="button" className="pva-btn pva-primary" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? "Reading the sheet..." : "Choose PDF"}</button>
          <button type="button" className="pva-btn" disabled={busy} onClick={() => { setErr(""); setVariantNote(""); setDraft(blankDraft(kind)); }}>Enter by hand</button>
          <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden data-testid="datasheet-file" onChange={e => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = ""; }} />
        </div>
        {err && <p className="pva-error" role="alert">Could not read the sheet: {err}</p>}
      </section>

      {draft && <DraftForm draft={draft} setDraft={setDraft} variantNote={variantNote} onSave={save} onCancel={() => setDraft(null)} />}

      <section className="pva-card">
        <h3>Library</h3>
        {lib.items.length === 0 ? <p className="pva-help">Nothing saved yet. Upload a spec sheet above.</p> : (
          <div className="pva-scroll"><table className="pva-table">
            <thead><tr><th>Type</th><th>Name</th><th>Key figures</th><th>Source file</th><th></th></tr></thead>
            <tbody>{lib.items.map(i => (
              <tr key={i.id}><td>{i.kind}</td><td>{i.name}</td><td>{summary(i)}</td><td className="pva-help">{i.sourceFile}</td>
                <td><button type="button" className="pva-link-btn" onClick={() => setDraft(i)}>Edit</button>{" "}<button type="button" className="pva-link-btn" onClick={() => remove(i.id)}>Remove</button></td></tr>
            ))}</tbody>
          </table></div>
        )}
        <p className="pva-help">The library and the selection below save automatically in this browser.</p>
      </section>

      <section className="pva-card">
        <h3>Use in the estimate</h3>
        <label className="pva-toggle"><input type="checkbox" checked={sel.enabled} onChange={e => setSel({ enabled: e.target.checked })} /><span>{sel.enabled ? "Equipment drives system size, losses and inverter" : "Off: the System and Advanced tabs are used as typed"}</span></label>
        <div className="pva-eqgrid">
          <label>Panel
            <select className="pva-input" value={sel.panelId ?? ""} onChange={e => setSel({ panelId: e.target.value || null })}>
              <option value="">None</option>{panels.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select></label>
          <label>Number of panels
            <input className="pva-input" type="number" min={1} step={1} value={sel.panelCount} onChange={e => setSel({ panelCount: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} /></label>
          <label>Inverter
            <select className="pva-input" value={sel.inverterId ?? ""} onChange={e => setSel({ inverterId: e.target.value || null })}>
              <option value="">None</option>{inverters.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select></label>
          <label>Number of inverters
            <input className="pva-input" type="number" min={1} step={1} value={sel.inverterCount} onChange={e => setSel({ inverterCount: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} /></label>
        </div>
        {selPanel && dEff !== null && typeof selPanel.values.efficiencyPct === "number" && (
          <p className="pva-help">Efficiency does not change energy per kW. It sets how many watts fit per square foot: this panel gives about {(typeof selPanel.values.pmaxW === "number" ? (selPanel.values.pmaxW / ((Number(selPanel.values.lengthMm) * Number(selPanel.values.widthMm)) / 92903.04)) : 0).toFixed(1)} W per sq ft. <TagBadge tag="derived" /></p>
        )}
        {resolved.active && resolved.notes.length > 0 && (
          <ul className="pva-notes">{resolved.notes.map(n => <li key={n.text}><TagBadge tag={n.tag} /> {n.text}</li>)}</ul>
        )}
      </section>
    </div>
  );
}
