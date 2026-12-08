// pvwatts-settings-data.ts
// Settings schema, defaults, validation and storage for the PVWatts-style admin page.
// Every setting carries a tag: "sourced" (from a published NREL document), "derived" (computed from other
// settings) or "assumption" (our choice, not NREL's). Change assumptions here, in one place.

import austinWeather from "./austin-tmy3.json";

export const AUSTIN_WEATHER = austinWeather;

export type Tag = "sourced" | "derived" | "assumption";

export const SOURCES = {
  api: { label: "NREL PVWatts v8 API docs", url: "https://developer.nrel.gov/docs/solar/pvwatts/v8/" },
  v8: { label: "PVWatts v8 release notes", url: "https://pvwatts.nrel.gov/version_8.php" },
  v6: { label: "PVWatts v6 release notes", url: "https://pvwatts.nrel.gov/version_6.php" },
  paper: { label: "NREL PVWatts v8 paper (2019)", url: "https://nrel.gov/docs/fy19osti/74097.pdf" },
  pvlib: { label: "pvlib pvwatts_losses defaults (mirror PVWatts Loss Calculator)", url: "https://tessl.io/registry/tessl/pypi-pvlib/0.13.0/files/docs/losses.md" },
  weather: { label: "Austin Camp Mabry TMY3 (station 722544)", url: AUSTIN_WEATHER.sourcePage },
  none: { label: "Our choice, not from NREL", url: "" },
} as const;

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

export interface LossTable {
  soiling: number; shading: number; snow: number; mismatch: number; wiring: number;
  connections: number; lid: number; nameplate: number; age: number; availability: number;
}

export const LOSS_META: { key: keyof LossTable; label: string; help: string }[] = [
  { key: "soiling", label: "Soiling", help: "Dirt and dust on the module surface." },
  { key: "shading", label: "Shading", help: "Shade from objects or other rows." },
  { key: "snow", label: "Snow", help: "Snow covering modules." },
  { key: "mismatch", label: "Mismatch", help: "Module-to-module electrical mismatch." },
  { key: "wiring", label: "Wiring", help: "DC wiring resistance." },
  { key: "connections", label: "Connections", help: "Resistance in connectors." },
  { key: "lid", label: "Light-induced degradation", help: "Initial power loss on first sun exposure." },
  { key: "nameplate", label: "Nameplate rating", help: "Gap between nameplate and real STC power." },
  { key: "age", label: "Age", help: "Degradation from system age." },
  { key: "availability", label: "Availability", help: "Downtime and outages." },
];

export const DEFAULT_LOSSES: LossTable = {
  soiling: 2, shading: 3, snow: 0, mismatch: 2, wiring: 2,
  connections: 0.5, lid: 1.5, nameplate: 1, age: 0, availability: 3,
};

/** Combined loss in percent. Losses compound: total = 1 - product(1 - each). */
export function totalLossPct(l: LossTable, excludeSoiling = false): number {
  let keep = 1;
  for (const m of LOSS_META) {
    if (excludeSoiling && m.key === "soiling") continue;
    keep *= 1 - l[m.key] / 100;
  }
  return (1 - keep) * 100;
}

export interface ModuleType { code: 0 | 1 | 2; name: string; efficiencyPct: number; gammaPctPerC: number; note: string }
// Source: NREL 2019 PVWatts v8 paper, Table I. The live calculator may have updated values: verify.
export const MODULE_TYPES: ModuleType[] = [
  { code: 0, name: "Standard", efficiencyPct: 17.0, gammaPctPerC: -0.38, note: "Glass cover" },
  { code: 1, name: "Premium", efficiencyPct: 20.1, gammaPctPerC: -0.30, note: "Anti-reflective glass" },
  { code: 2, name: "Thin film", efficiencyPct: 15.6, gammaPctPerC: -0.28, note: "Glass cover" },
];

export interface ArrayType {
  code: 0 | 1 | 2 | 3 | 4; name: string; tracking: "fixed" | "1axis" | "1axis-bt" | "2axis";
  u0: number; u1: number; selfShade: boolean; note: string;
}
// u0/u1 are Faiman thermal coefficients (W/m2/K and W/m3/s/K). ASSUMPTION: typical literature values,
// not NREL's. Roof mount runs hotter because the back of the module is restricted.
export const ARRAY_TYPES: ArrayType[] = [
  { code: 0, name: "Fixed - Open rack", tracking: "fixed", u0: 25, u1: 6.84, selfShade: true, note: "Row-to-row shading uses ground coverage ratio" },
  { code: 1, name: "Fixed - Roof mount", tracking: "fixed", u0: 18, u1: 4.5, selfShade: false, note: "Single plane near the roof: no self-shading, hotter modules, no bifacial gain" },
  { code: 2, name: "1-Axis", tracking: "1axis", u0: 25, u1: 6.84, selfShade: true, note: "Tracks about a horizontal axis; Azimuth is the axis direction (180 = north-south axis)" },
  { code: 3, name: "1-Axis Backtracking", tracking: "1axis-bt", u0: 25, u1: 6.84, selfShade: false, note: "Backs off tracking to avoid row shading" },
  { code: 4, name: "2-Axis", tracking: "2axis", u0: 25, u1: 6.84, selfShade: false, note: "Faces the sun at all times" },
];

export interface PvSettings {
  latitude: number; longitude: number;
  ghiMonthly: number[]; tempMonthly: number[]; tempSwingC: number; windSpeedMs: number;
  systemCapacityKw: number; moduleType: number; arrayType: number; tilt: number; azimuth: number;
  dcAcRatio: number; gcr: number; invEffPct: number; bifaciality: number;
  albedoMonthly: number[]; useMonthlySoiling: boolean; soilingMonthly: number[];
  lossMode: "calculator" | "manual"; manualLossPct: number; losses: LossTable;
  iamB0: number; diffuseIam: number; trackerMaxRotationDeg: number;
}

export const DEFAULT_SETTINGS: PvSettings = {
  latitude: 30.27, longitude: -97.74, // Austin, TX as the starting point
  ghiMonthly: [...AUSTIN_WEATHER.ghiMonthly],
  tempMonthly: [...AUSTIN_WEATHER.tempMonthly],
  tempSwingC: 7, windSpeedMs: 3,
  systemCapacityKw: 4, moduleType: 0, arrayType: 0, tilt: 30, azimuth: 180,
  dcAcRatio: 1.2, gcr: 0.4, invEffPct: 96, bifaciality: 0,
  albedoMonthly: Array(12).fill(0.2), useMonthlySoiling: false, soilingMonthly: Array(12).fill(2),
  lossMode: "calculator", manualLossPct: 14, losses: { ...DEFAULT_LOSSES },
  iamB0: 0.05, diffuseIam: 0.95, trackerMaxRotationDeg: 45,
};

export function effectiveLossPct(s: PvSettings): number {
  return s.lossMode === "manual" ? s.manualLossPct : totalLossPct(s.losses, s.useMonthlySoiling);
}

// ---------------------------------------------------------------- schema that drives the admin UI
export type Section = "Location & weather" | "System" | "Advanced" | "Losses" | "Model constants";
export const SECTIONS: Section[] = ["Location & weather", "System", "Advanced", "Losses", "Model constants"];

export interface SettingDef {
  key: keyof PvSettings; label: string; api?: string; section: Section;
  kind: "number" | "select" | "toggle" | "monthly";
  units?: string; min?: number; max?: number; step?: number;
  options?: { value: number | string; label: string }[];
  help: string; tag: Tag; source: keyof typeof SOURCES; pvwattsDefault?: string;
}

const A = "api" as const;
export const SETTING_DEFS: SettingDef[] = [
  { key: "latitude", label: "Latitude", api: "lat", section: "Location & weather", kind: "number", units: "deg", min: -90, max: 90, step: 0.01, help: "Site latitude. The PVWatts calculator looks this up from an address.", tag: "sourced", source: A },
  { key: "longitude", label: "Longitude", api: "lon", section: "Location & weather", kind: "number", units: "deg", min: -180, max: 180, step: 0.01, help: "Site longitude. Used only for the NREL comparison; the model runs on solar time.", tag: "sourced", source: A },
  { key: "ghiMonthly", label: "Monthly average solar resource (GHI)", section: "Location & weather", kind: "monthly", units: "kWh/m2/day", min: 0, max: 12, step: 0.1, help: "Daily horizontal irradiation averaged from the published Austin Camp Mabry TMY3 hourly file. Typical-year regional baseline, not live weather. Edits are custom inputs.", tag: "derived", source: "weather" },
  { key: "tempMonthly", label: "Monthly average temperature", section: "Location & weather", kind: "monthly", units: "C", min: -40, max: 60, step: 0.1, help: "Monthly mean dry-bulb temperature from the same Austin Camp Mabry TMY3 file. Typical-year regional baseline, not property-specific weather. Edits are custom inputs.", tag: "derived", source: "weather" },
  { key: "tempSwingC", label: "Day/night temperature swing (amplitude)", section: "Location & weather", kind: "number", units: "C", min: 0, max: 20, step: 0.5, help: "Peak is assumed at 3 pm. PVWatts uses hourly weather instead.", tag: "assumption", source: "none" },
  { key: "windSpeedMs", label: "Wind speed", section: "Location & weather", kind: "number", units: "m/s", min: 0, max: 30, step: 0.5, help: "Constant wind speed for module cooling. PVWatts uses hourly wind.", tag: "assumption", source: "none" },

  { key: "systemCapacityKw", label: "DC system size", api: "system_capacity", section: "System", kind: "number", units: "kW DC", min: 0.05, max: 500000, step: 0.1, help: "Nameplate DC capacity at standard test conditions.", tag: "sourced", source: A, pvwattsDefault: "4 kW in the calculator" },
  { key: "moduleType", label: "Module type", api: "module_type", section: "System", kind: "select", options: MODULE_TYPES.map(m => ({ value: m.code, label: `${m.name} (${m.efficiencyPct}% eff., ${m.gammaPctPerC} %/C)` })), help: "Sets the temperature coefficient of power.", tag: "sourced", source: "paper", pvwattsDefault: "Standard" },
  { key: "arrayType", label: "Array type", api: "array_type", section: "System", kind: "select", options: ARRAY_TYPES.map(a => ({ value: a.code, label: a.name })), help: "Mounting or tracking. Changes cell temperature, shading and orientation.", tag: "sourced", source: A, pvwattsDefault: "Fixed - Open rack" },
  { key: "tilt", label: "Tilt", api: "tilt", section: "System", kind: "number", units: "deg", min: 0, max: 90, step: 1, help: "Fixed arrays only. Ignored for trackers in this version. PVWatts default is the site latitude.", tag: "sourced", source: A, pvwattsDefault: "Site latitude" },
  { key: "azimuth", label: "Azimuth", api: "azimuth", section: "System", kind: "number", units: "deg", min: 0, max: 359.99, step: 1, help: "Direction the array faces, clockwise from north (180 = south). For 1-axis trackers it is the axis direction.", tag: "sourced", source: A, pvwattsDefault: "180 (northern hemisphere)" },

  { key: "dcAcRatio", label: "DC to AC size ratio", api: "dc_ac_ratio", section: "Advanced", kind: "number", units: "ratio", min: 0.5, max: 3, step: 0.05, help: "DC array size divided by inverter AC rating. Output above the AC rating is clipped.", tag: "sourced", source: "v6", pvwattsDefault: "1.2" },
  { key: "gcr", label: "Ground coverage ratio", api: "gcr", section: "Advanced", kind: "number", units: "ratio", min: 0.01, max: 0.99, step: 0.01, help: "Array area divided by ground area. Drives row-to-row shading.", tag: "sourced", source: A, pvwattsDefault: "0.4" },
  { key: "invEffPct", label: "Inverter efficiency", api: "inv_eff", section: "Advanced", kind: "number", units: "%", min: 90, max: 99.5, step: 0.1, help: "Treated as constant here. PVWatts uses a part-load curve.", tag: "sourced", source: A, pvwattsDefault: "96" },
  { key: "bifaciality", label: "Bifaciality", api: "bifaciality", section: "Advanced", kind: "number", units: "ratio", min: 0, max: 1, step: 0.05, help: "Rear/front efficiency ratio (datasheet typically 0.65 to 0.9). 0 = monofacial.", tag: "sourced", source: A, pvwattsDefault: "off" },
  { key: "albedoMonthly", label: "Ground reflectance (albedo)", api: "albedo", section: "Advanced", kind: "monthly", units: "ratio", min: 0.01, max: 0.99, step: 0.01, help: "Monthly values. 0.2 is the NREL paper's default.", tag: "sourced", source: "paper", pvwattsDefault: "0.2" },
  { key: "useMonthlySoiling", label: "Use monthly soiling instead of the soiling loss", api: "soiling", section: "Advanced", kind: "toggle", help: "When on, the monthly values below replace the Soiling line in the Loss calculator (no double counting).", tag: "sourced", source: "v8" },
  { key: "soilingMonthly", label: "Monthly soiling / snow loss", api: "soiling", section: "Advanced", kind: "monthly", units: "%", min: 0, max: 100, step: 0.5, help: "Share of irradiance lost each month. PVWatts gives no default; 2% is a placeholder.", tag: "assumption", source: "v8" },

  { key: "lossMode", label: "How to set system losses", section: "Losses", kind: "select", options: [{ value: "calculator", label: "Use the loss calculator below" }, { value: "manual", label: "Type a single percentage" }], help: "PVWatts lets you do either.", tag: "sourced", source: A },
  { key: "manualLossPct", label: "System losses (manual)", api: "losses", section: "Losses", kind: "number", units: "%", min: -5, max: 99, step: 0.1, help: "Used only when set to manual.", tag: "sourced", source: A, pvwattsDefault: "14.08" },

  { key: "iamB0", label: "Incidence-angle modifier b0", section: "Model constants", kind: "number", min: 0, max: 0.2, step: 0.01, help: "ASHRAE form: 1 - b0 (1/cos(angle) - 1). Reflection loss at steep sun angles.", tag: "assumption", source: "none" },
  { key: "diffuseIam", label: "Diffuse and ground-reflected optical factor", section: "Model constants", kind: "number", min: 0.8, max: 1, step: 0.01, help: "One factor for non-beam light.", tag: "assumption", source: "none" },
  { key: "trackerMaxRotationDeg", label: "Tracker maximum rotation", section: "Model constants", kind: "number", units: "deg", min: 0, max: 90, step: 1, help: "Rotation limit either side of flat.", tag: "assumption", source: "none" },
];

// ---------------------------------------------------------------- validation
export function validateSettings(s: PvSettings): Record<string, string> {
  const err: Record<string, string> = {};
  const rec = s as unknown as Record<string, unknown>;
  for (const d of SETTING_DEFS) {
    const v = rec[d.key];
    if (d.kind === "number") {
      if (typeof v !== "number" || !Number.isFinite(v)) { err[d.key] = "Enter a number"; continue; }
      if (d.min !== undefined && v < d.min) err[d.key] = `Minimum is ${d.min}`;
      else if (d.max !== undefined && v > d.max) err[d.key] = `Maximum is ${d.max}`;
    } else if (d.kind === "monthly") {
      if (!Array.isArray(v) || v.length !== 12) { err[d.key] = "Needs 12 values"; continue; }
      const bad = v.findIndex(x => typeof x !== "number" || !Number.isFinite(x) || (d.min !== undefined && x < d.min) || (d.max !== undefined && x > d.max));
      if (bad >= 0) err[d.key] = `${MONTHS[bad]}: must be ${d.min} to ${d.max}`;
    } else if (d.kind === "select") {
      if (!d.options?.some(o => o.value === v)) err[d.key] = "Choose an option";
    }
  }
  for (const m of LOSS_META) {
    const x = s.losses[m.key];
    if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > 99) err[`losses.${m.key}`] = "0 to 99";
  }
  return err;
}

/** Non-blocking notes about combinations that do not do what the user might expect. */
export function settingWarnings(s: PvSettings): string[] {
  const w: string[] = [];
  const a = ARRAY_TYPES.find(x => x.code === s.arrayType);
  if (a && a.tracking !== "fixed") w.push("Tilt is ignored for tracking arrays in this version (the axis is horizontal).");
  if (s.arrayType === 1 && s.bifaciality > 0) w.push("Bifacial gain is not modeled for roof-mount arrays.");
  if (s.useMonthlySoiling && s.lossMode === "calculator") w.push("Soiling line in the Loss calculator is skipped because monthly soiling is on.");
  if (Math.abs(s.latitude) > 66) w.push("Polar latitudes are poorly handled by the daily-profile method.");
  return w;
}

// ---------------------------------------------------------------- storage (browser)
const KEY = "pvwatts-admin-settings-v1";

export function mergeWithDefaults(raw: unknown): PvSettings {
  const base: PvSettings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Record<string, unknown>;
  const out = base as unknown as Record<string, unknown>;
  for (const k of Object.keys(out)) {
    const v = r[k];
    if (v === undefined) continue;
    if (Array.isArray(out[k])) { if (Array.isArray(v) && v.length === 12) out[k] = v.map(Number); }
    else if (k === "losses" && v && typeof v === "object") out[k] = { ...DEFAULT_LOSSES, ...(v as object) };
    else if (typeof out[k] === typeof v) out[k] = v;
  }
  return base;
}

const LEGACY_WEATHER = {
  ghiMonthly: [3.1, 4.0, 5.0, 5.7, 6.1, 6.6, 6.5, 6.2, 5.2, 4.3, 3.4, 2.9],
  tempMonthly: [10.6, 12.8, 16.7, 21.1, 25.0, 28.3, 30.0, 30.0, 26.7, 21.7, 15.6, 11.1],
};
export function usesAustinMonthlyWeather(s: PvSettings): boolean {
  return ["ghiMonthly", "tempMonthly"].every(k => JSON.stringify(s[k]) === JSON.stringify(DEFAULT_SETTINGS[k]));
}
export function migrateLegacyWeather(s: PvSettings): PvSettings {
  const next = { ...s };
  for (const k of ["ghiMonthly", "tempMonthly"] as const) {
    if (JSON.stringify(s[k]) === JSON.stringify(LEGACY_WEATHER[k])) next[k] = [...DEFAULT_SETTINGS[k]];
  }
  return next;
}

export function loadSettings(): PvSettings {
  try { const t = localStorage.getItem(KEY); return migrateLegacyWeather(mergeWithDefaults(t ? JSON.parse(t) : null)); }
  catch { return mergeWithDefaults(null); }
}
export function saveSettings(s: PvSettings): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}
export function resetSettings(): PvSettings {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  return mergeWithDefaults(null);
}
