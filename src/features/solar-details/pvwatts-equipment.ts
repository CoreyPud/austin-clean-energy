// pvwatts-equipment.ts
// Equipment library (panels and inverters), spec-sheet extraction client, and the step that turns a chosen
// panel/inverter into model inputs. Field keys here must match supabase-function-extract-datasheet.ts.
import { PvSettings, Tag, loadSettings } from "./pvwatts-settings-data";
import { ModelResult, runPvModel } from "./pvwatts-engine";

export type FieldValue = string | number | boolean | null;
export interface FieldDef {
  key: string; label: string; type: "text" | "number" | "boolean"; units?: string;
  min?: number; max?: number; step?: number; essential?: boolean; hint: string;
}

export const PANEL_FIELDS: FieldDef[] = [
  { key: "manufacturer", label: "Manufacturer", type: "text", hint: "Brand name." },
  { key: "model", label: "Model", type: "text", essential: true, hint: "Model or series name for the variant chosen." },
  { key: "pmaxW", label: "Rated power (Pmax, STC)", type: "number", units: "W", min: 50, max: 1000, step: 1, essential: true, hint: "Nameplate watts at standard test conditions." },
  { key: "efficiencyPct", label: "Module efficiency", type: "number", units: "%", min: 5, max: 30, step: 0.1, hint: "Module (not cell) efficiency. Filled from watts and size if the sheet omits it." },
  { key: "lengthMm", label: "Length", type: "number", units: "mm", min: 500, max: 3000, step: 1, hint: "Long side." },
  { key: "widthMm", label: "Width", type: "number", units: "mm", min: 300, max: 2000, step: 1, hint: "Short side." },
  { key: "weightKg", label: "Weight", type: "number", units: "kg", min: 3, max: 60, step: 0.1, hint: "Per module." },
  { key: "gammaPctPerC", label: "Temperature coefficient of Pmax", type: "number", units: "%/C", min: -1, max: 0, step: 0.01, hint: "Negative number, e.g. -0.29. Drives hot-weather output." },
  { key: "noctC", label: "NOCT", type: "number", units: "C", min: 30, max: 60, step: 1, hint: "Nominal operating cell temperature. Stored, not used by the model yet." },
  { key: "bifacial", label: "Bifacial", type: "boolean", hint: "True if the sheet states a rear-side power gain." },
  { key: "bifacialityPct", label: "Bifaciality factor", type: "number", units: "%", min: 0, max: 100, step: 1, hint: "Rear/front efficiency ratio, typically 65 to 90." },
  { key: "vocV", label: "Open-circuit voltage (Voc)", type: "number", units: "V", min: 10, max: 100, step: 0.1, hint: "STC." },
  { key: "iscA", label: "Short-circuit current (Isc)", type: "number", units: "A", min: 1, max: 30, step: 0.01, hint: "STC." },
  { key: "vmpV", label: "Voltage at max power (Vmp)", type: "number", units: "V", min: 10, max: 100, step: 0.1, hint: "STC." },
  { key: "impA", label: "Current at max power (Imp)", type: "number", units: "A", min: 1, max: 30, step: 0.01, hint: "STC." },
  { key: "maxSystemVoltageV", label: "Maximum system voltage", type: "number", units: "V", min: 600, max: 2000, step: 50, hint: "Usually 1000 or 1500." },
  { key: "firstYearDegPct", label: "First-year degradation", type: "number", units: "%", min: 0, max: 10, step: 0.1, hint: "From the power warranty. Replaces the light-induced loss line when used." },
  { key: "annualDegPct", label: "Annual degradation", type: "number", units: "%/yr", min: 0, max: 2, step: 0.01, hint: "From the power warranty (years 2 onward)." },
  { key: "productWarrantyYears", label: "Product warranty", type: "number", units: "years", min: 0, max: 40, step: 1, hint: "Materials and workmanship." },
  { key: "performanceWarrantyYears", label: "Performance warranty", type: "number", units: "years", min: 0, max: 40, step: 1, hint: "Linear power warranty length." },
];

export const INVERTER_FIELDS: FieldDef[] = [
  { key: "manufacturer", label: "Manufacturer", type: "text", hint: "Brand name." },
  { key: "model", label: "Model", type: "text", essential: true, hint: "Model for the variant chosen." },
  { key: "topology", label: "Type", type: "text", hint: "String, microinverter, hybrid, etc." },
  { key: "acKw", label: "Rated AC output", type: "number", units: "kW", min: 0.2, max: 5000, step: 0.01, essential: true, hint: "Continuous AC power. Converted from W or VA only if the sheet gives no kW." },
  { key: "maxDcKw", label: "Maximum DC input power", type: "number", units: "kW", min: 0.2, max: 7000, step: 0.01, hint: "Recommended maximum PV input." },
  { key: "peakEffPct", label: "Peak efficiency", type: "number", units: "%", min: 80, max: 100, step: 0.1, hint: "Maximum efficiency." },
  { key: "cecEffPct", label: "CEC weighted efficiency", type: "number", units: "%", min: 80, max: 100, step: 0.1, hint: "Preferred for energy estimates when present." },
  { key: "mpptMinV", label: "MPPT voltage, minimum", type: "number", units: "V", min: 0, max: 1500, step: 1, hint: "Lower end of the operating range." },
  { key: "mpptMaxV", label: "MPPT voltage, maximum", type: "number", units: "V", min: 0, max: 1500, step: 1, hint: "Upper end of the operating range." },
  { key: "maxDcVoltageV", label: "Maximum DC input voltage", type: "number", units: "V", min: 0, max: 1500, step: 1, hint: "Absolute limit." },
  { key: "mpptCount", label: "Number of MPPT inputs", type: "number", min: 1, max: 40, step: 1, hint: "Independent trackers." },
  { key: "nominalAcV", label: "Nominal AC voltage", type: "number", units: "V", min: 100, max: 800, step: 1, hint: "e.g. 240." },
  { key: "warrantyYears", label: "Warranty", type: "number", units: "years", min: 0, max: 40, step: 1, hint: "Standard warranty length." },
];

export const FIELDS_BY_KIND = { panel: PANEL_FIELDS, inverter: INVERTER_FIELDS } as const;
export type Kind = "panel" | "inverter";

export interface FieldMeta { tag: Tag; note: string }
export interface Equipment {
  id: string; kind: Kind; name: string; sourceFile: string; addedAt: string;
  values: Record<string, FieldValue>; meta: Record<string, FieldMeta>;
}
export interface EquipmentSelection { enabled: boolean; panelId: string | null; panelCount: number; inverterId: string | null; inverterCount: number }
export interface EquipmentLibrary { items: Equipment[]; selection: EquipmentSelection }

export const EMPTY_LIBRARY: EquipmentLibrary = {
  items: [], selection: { enabled: false, panelId: null, panelCount: 10, inverterId: null, inverterCount: 1 },
};

// ---------------------------------------------------------------- storage
const KEY = "pvwatts-equipment-v1";
export function loadEquipment(): EquipmentLibrary {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!raw || !Array.isArray(raw.items)) return JSON.parse(JSON.stringify(EMPTY_LIBRARY));
    return { items: raw.items, selection: { ...EMPTY_LIBRARY.selection, ...(raw.selection ?? {}) } };
  } catch { return JSON.parse(JSON.stringify(EMPTY_LIBRARY)); }
}
export function saveEquipment(l: EquipmentLibrary): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(l)); return true; } catch { return false; }
}

// ---------------------------------------------------------------- extraction
export interface ExtractResponse { fields: Record<string, { value: FieldValue; note: string }>; variantNote?: string }
export const MAX_PDF_BYTES = 10 * 1024 * 1024;

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const rd = new FileReader();
    rd.onerror = () => reject(new Error("Could not read the file."));
    rd.onload = () => { const s = String(rd.result); resolve(s.slice(s.indexOf(",") + 1)); };
    rd.readAsDataURL(file);
  });
}

type Env = Record<string, string | undefined>;
export async function extractDatasheet(kind: Kind, file: File, variantHint: string): Promise<ExtractResponse> {
  if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") throw new Error("Upload a PDF spec sheet.");
  if (file.size > MAX_PDF_BYTES) throw new Error(`That PDF is ${(file.size / 1048576).toFixed(1)} MB. The limit is 10 MB.`);
  const env = { VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY } as Env; // direct references so the build fills them in
  const base = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_ANON_KEY;
  if (!base || !key) throw new Error("The backend is not connected (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY missing).");
  const pdfBase64 = await readBase64(file);
  const res = await fetch(`${base}/functions/v1/extract-datasheet`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: key, authorization: `Bearer ${key}` },
    body: JSON.stringify({ kind, fileName: file.name, variantHint: variantHint.trim(), pdfBase64 }),
  });
  let j: { error?: string; fields?: ExtractResponse["fields"]; variantNote?: string } = {};
  try { j = await res.json(); } catch { /* handled below */ }
  if (!res.ok || !j.fields) throw new Error(j.error ?? `The extraction service returned HTTP ${res.status}.`);
  return { fields: j.fields, variantNote: j.variantNote };
}

const num = (v: unknown): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") { const n = Number(v.replace(/−/g, "-").replace(/[^0-9eE+.\-]/g, "")); return v.trim() !== "" && Number.isFinite(n) ? n : null; }
  return null;
};

/** Turns the service's answer into an editable draft. Anything the sheet did not state stays null. */
export function draftFromExtraction(kind: Kind, resp: ExtractResponse, fileName: string): Equipment {
  const values: Record<string, FieldValue> = {}, meta: Record<string, FieldMeta> = {};
  for (const d of FIELDS_BY_KIND[kind]) {
    const f = resp.fields[d.key];
    let v: FieldValue = null;
    if (f && f.value !== null && f.value !== undefined && f.value !== "") {
      if (d.type === "number") v = num(f.value);
      else if (d.type === "boolean") v = f.value === true || f.value === "true";
      else v = String(f.value);
    }
    values[d.key] = v;
    if (v !== null) meta[d.key] = { tag: "sourced", note: f?.note ?? "" };
  }
  if (kind === "panel") fillDerivedEfficiency(values, meta);
  const e: Equipment = { id: "", kind, name: "", sourceFile: fileName, addedAt: new Date().toISOString(), values, meta };
  e.name = equipmentName(e);
  return e;
}

export function fillDerivedEfficiency(values: Record<string, FieldValue>, meta: Record<string, FieldMeta>): void {
  const d = derivedEfficiency(values);
  if (values.efficiencyPct === null && d !== null) {
    values.efficiencyPct = Math.round(d * 100) / 100;
    meta.efficiencyPct = { tag: "derived", note: "Rated watts divided by module area; the sheet did not state it." };
  }
}
export function derivedEfficiency(v: Record<string, FieldValue>): number | null {
  const p = v.pmaxW, l = v.lengthMm, w = v.widthMm;
  if (typeof p !== "number" || typeof l !== "number" || typeof w !== "number" || l <= 0 || w <= 0) return null;
  return (p / ((l * w) / 1e6)) / 10; // W per m2 at 1000 W/m2 -> percent
}
export function equipmentName(e: Pick<Equipment, "values">): string {
  return [e.values.manufacturer, e.values.model].filter(x => typeof x === "string" && x).join(" ") || "Unnamed";
}

/** Range, required-field and cross-checks. Errors block saving; warnings do not. */
export function checkEquipment(e: Equipment): { errors: Record<string, string>; warnings: string[] } {
  const errors: Record<string, string> = {}, warnings: string[] = [];
  for (const d of FIELDS_BY_KIND[e.kind]) {
    const v = e.values[d.key];
    if (v === null || v === undefined || v === "") { if (d.essential) errors[d.key] = "Required"; continue; }
    if (d.type === "number") {
      if (typeof v !== "number" || !Number.isFinite(v)) errors[d.key] = "Enter a number";
      else if (d.min !== undefined && v < d.min) errors[d.key] = `Minimum is ${d.min}`;
      else if (d.max !== undefined && v > d.max) errors[d.key] = `Maximum is ${d.max}`;
    }
  }
  if (e.kind === "panel") {
    const d = derivedEfficiency(e.values), s = e.values.efficiencyPct;
    if (d !== null && typeof s === "number" && Math.abs(d - s) > 1.5)
      warnings.push(`Efficiency ${s}% does not match watts and size (${d.toFixed(1)}%). The sheet may quote cell efficiency, or a field was misread.`);
    if (e.values.bifacial === true && e.values.bifacialityPct === null) warnings.push("Marked bifacial but no bifaciality factor: rear gain will not be modeled.");
    if (e.values.gammaPctPerC === null) warnings.push("No temperature coefficient: the module-type preset will be used.");
  } else {
    const p = e.values.peakEffPct, c = e.values.cecEffPct;
    if (typeof p === "number" && typeof c === "number" && c > p) warnings.push("CEC efficiency is above peak efficiency: check both values.");
    if (e.values.peakEffPct === null && e.values.cecEffPct === null) warnings.push("No efficiency found: the inverter efficiency setting will be used.");
  }
  return { errors, warnings };
}

// ---------------------------------------------------------------- from equipment to model inputs
export interface ResolvedNote { text: string; tag: Tag }
export interface Resolved { settings: PvSettings; gammaPctPerC?: number; annualDegPct: number | null; notes: ResolvedNote[]; active: boolean }

const numVal = (e: Equipment | undefined, k: string): number | null => {
  const v = e?.values[k]; return typeof v === "number" && Number.isFinite(v) ? v : null;
};

export function applyEquipment(base: PvSettings, lib: EquipmentLibrary): Resolved {
  const sel = lib.selection;
  const panel = lib.items.find(i => i.id === sel.panelId && i.kind === "panel");
  const inv = lib.items.find(i => i.id === sel.inverterId && i.kind === "inverter");
  const none: Resolved = { settings: base, annualDegPct: null, notes: [], active: false };
  if (!sel.enabled || (!panel && !inv)) return none;

  const s: PvSettings = { ...base, losses: { ...base.losses } };
  const notes: ResolvedNote[] = [];
  let gamma: number | undefined; let annual: number | null = null;

  if (panel) {
    const pw = numVal(panel, "pmaxW");
    if (pw !== null && sel.panelCount > 0) {
      s.systemCapacityKw = (pw * sel.panelCount) / 1000;
      notes.push({ text: `System size ${s.systemCapacityKw.toFixed(2)} kW = ${sel.panelCount} x ${pw} W (${panel.name}).`, tag: "derived" });
    }
    const g = numVal(panel, "gammaPctPerC");
    if (g !== null) { gamma = g; notes.push({ text: `Temperature coefficient ${g} %/C from the spec sheet.`, tag: "sourced" }); }
    else notes.push({ text: "No temperature coefficient on file: module-type preset used.", tag: "assumption" });
    if (panel.values.bifacial === true) {
      const b = numVal(panel, "bifacialityPct");
      if (b !== null) { s.bifaciality = b / 100; notes.push({ text: `Bifaciality ${b}% from the spec sheet.`, tag: "sourced" }); }
    } else if (panel.values.bifacial === false) s.bifaciality = 0;
    const y1 = numVal(panel, "firstYearDegPct");
    if (y1 !== null) { s.losses.lid = y1; notes.push({ text: `First-year degradation ${y1}% replaces the light-induced loss line.`, tag: "sourced" }); }
    annual = numVal(panel, "annualDegPct");
  }
  if (inv) {
    const ac = numVal(inv, "acKw");
    if (ac !== null && sel.inverterCount > 0) {
      const total = ac * sel.inverterCount;
      s.dcAcRatio = s.systemCapacityKw / total;
      notes.push({ text: `DC/AC ratio ${s.dcAcRatio.toFixed(2)} = ${s.systemCapacityKw.toFixed(2)} kW DC over ${sel.inverterCount} x ${ac} kW AC (${inv.name}).`, tag: "derived" });
      if (s.dcAcRatio > 1.6 || s.dcAcRatio < 0.9) notes.push({ text: `DC/AC ratio ${s.dcAcRatio.toFixed(2)} is unusual. Check panel and inverter counts.`, tag: "assumption" });
    }
    const cec = numVal(inv, "cecEffPct"), peak = numVal(inv, "peakEffPct");
    if (cec !== null) { s.invEffPct = cec; notes.push({ text: `Inverter efficiency ${cec}% (CEC weighted) from the spec sheet.`, tag: "sourced" }); }
    else if (peak !== null) { s.invEffPct = peak; notes.push({ text: `Inverter efficiency ${peak}% is the PEAK figure (no CEC value on file), so output is slightly optimistic.`, tag: "sourced" }); }
    else notes.push({ text: "No inverter efficiency on file: the efficiency setting was used.", tag: "assumption" });
  }
  return { settings: s, gammaPctPerC: gamma, annualDegPct: annual, notes, active: true };
}

/** For other pages: estimate with the saved settings and saved equipment, plus optional per-project overrides. */
export function estimateFromSaved(overrides: Partial<PvSettings> = {}): ModelResult {
  const r = applyEquipment({ ...loadSettings(), ...overrides }, loadEquipment());
  return runPvModel(r.settings, { gammaPctPerC: r.gammaPctPerC });
}
