// google-roof.ts
// Joins the two production methods on this page, one way only (nothing here feeds the proposal tool):
//   from Google  - which roof planes can hold panels (after the site's shared roof-fit rules), each
//                  plane's tilt and direction, and the yearly sun that reaches its panels with shade included
//   from the PVWatts-style chain - monthly and hourly shape, optics, cell temperature, itemised losses,
//                  inverter efficiency and clipping, spec-sheet equipment
// Each plane is run through runPvModel and scaled so its yearly sun matches Google's measured figure.
import { applySolarFilters, GOOGLE_PANEL_KW, type SolarPanel } from "@/lib/solar-filters";
import { PvSettings } from "./pvwatts-settings-data";
import { DAYS_IN_MONTH, WaterfallStep, runPvModel } from "./pvwatts-engine";

export interface RoofSegmentInfo { segmentIndex: number; azimuthDeg?: number | null; pitchDeg?: number | null; areaM2?: number | null }
export interface RoofPlane {
  segmentIndex: number; panels: number; tiltDeg: number; azimuthDeg: number;
  /** Google's yearly DC energy per kW of panel on this plane (kWh/kW), shade included. */
  googleSunHours: number;
}

/** Roof lookup panels arrive as [lat offset, lon offset, landscape, yearly kWh, roof plane]. */
export function decodePanels(center: { lat: number; lon: number } | null | undefined, compact: number[][] | null | undefined): SolarPanel[] {
  if (!center || !compact?.length) return [];
  return compact.map(([dlat, dlon, o, kwh, seg]) => ({
    lat: center.lat + dlat / 1e6, lon: center.lon + dlon / 1e6,
    orientation: (o ? "LANDSCAPE" : "PORTRAIT") as "LANDSCAPE" | "PORTRAIT",
    yearlyEnergyDcKwh: kwh, segmentIndex: seg,
  }));
}

/** Panels that pass the same roof-fit rules as the layout page, best sun first. */
export function buildableRoofPanels(panels: SolarPanel[], segments: RoofSegmentInfo[], propertyType: string): SolarPanel[] {
  const azimuths: Record<number, number> = {}; const segmentAreas: Record<number, number> = {};
  for (const s of segments) {
    if (typeof s.azimuthDeg === "number") azimuths[s.segmentIndex] = s.azimuthDeg;
    if (typeof s.areaM2 === "number") segmentAreas[s.segmentIndex] = s.areaM2;
  }
  return [...applySolarFilters(panels, { propertyType, azimuths, segmentAreas }).panels]
    .sort((a, b) => b.yearlyEnergyDcKwh - a.yearlyEnergyDcKwh);
}

export function roofPlanes(panels: SolarPanel[], segments: RoofSegmentInfo[]): RoofPlane[] {
  const by = new Map<number, { n: number; kwh: number }>();
  for (const p of panels) {
    const e = by.get(p.segmentIndex) ?? { n: 0, kwh: 0 };
    e.n++; e.kwh += p.yearlyEnergyDcKwh; by.set(p.segmentIndex, e);
  }
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  return [...by.entries()].map(([segmentIndex, e]) => {
    const seg = segments.find(s => s.segmentIndex === segmentIndex);
    return {
      segmentIndex, panels: e.n,
      tiltDeg: Math.min(90, Math.max(0, num(seg?.pitchDeg, 0))),
      azimuthDeg: ((num(seg?.azimuthDeg, 180) % 360) + 360) % 360,
      googleSunHours: e.kwh / (e.n * GOOGLE_PANEL_KW),
    };
  }).sort((a, b) => b.panels - a.panels);
}

export interface PlaneResult extends RoofPlane {
  kwDc: number;
  /** What the settings alone predict for an unshaded plane at this tilt and direction (kWh/kW). */
  modelSunHours: number;
  /** Google's sun divided by the settings' unshaded sun: below 1 means shade or weaker sun than the settings assume. */
  sunFactor: number;
  acBeforeClipKwh: number;
}
export interface RoofModelResult {
  planes: PlaneResult[];
  panels: number; kwDc: number; acRatingKw: number;
  googleSunKwh: number;
  acMonthly: number[]; acAnnual: number; specificYield: number; capacityFactorPct: number; clippedKwh: number;
  waterfall: WaterfallStep[];
  dayProfileKw: number[][];
  /** Shading was left in a single manual loss figure, so it could not be taken out. */
  shadingStillInLosses: boolean;
}

/**
 * `base` supplies weather, losses, optics, inverter and DC/AC ratio. Its system size, tilt, direction and
 * array type are replaced per roof plane (roof mount), and its shading loss line is zeroed because
 * Google's sun figure already includes shade.
 */
export function runRoofModel(base: PvSettings, planes: RoofPlane[], opts: { panelWatts: number; gammaPctPerC?: number }): RoofModelResult {
  const panelKw = opts.panelWatts / 1000;
  const sums = [0, 0, 0, 0, 0]; // sun, optics, temperature, system losses, inverter efficiency
  const profile = Array.from({ length: 12 }, () => new Array<number>(24).fill(0));
  const out: PlaneResult[] = [];
  for (const pl of planes) {
    const kwDc = pl.panels * panelKw;
    // 1 kW with an inverter too large to clip: every output is then linear in system size.
    const r = runPvModel({
      ...base, arrayType: 1, tilt: pl.tiltDeg, azimuth: pl.azimuthDeg, systemCapacityKw: 1, dcAcRatio: 1e-9,
      losses: { ...base.losses, shading: 0 },
    }, { gammaPctPerC: opts.gammaPctPerC });
    const modelSunHours = r.waterfall[0]!.kwh;
    const sunFactor = modelSunHours > 0 ? pl.googleSunHours / modelSunHours : 0;
    const scale = kwDc * sunFactor;
    for (let i = 0; i < 5; i++) sums[i] += r.waterfall[i]!.kwh * scale;
    for (let m = 0; m < 12; m++) for (let h = 0; h < 24; h++) profile[m]![h]! += r.dayProfileKw[m]![h]! * scale;
    out.push({ ...pl, kwDc, modelSunHours, sunFactor, acBeforeClipKwh: r.acAnnual * scale });
  }
  const panels = planes.reduce((p, c) => p + c.panels, 0);
  const kwDc = panels * panelKw;
  const acRatingKw = kwDc / base.dcAcRatio;
  // One inverter bank serves every plane, so clip the combined hourly output, not each plane.
  const acMonthly = new Array<number>(12).fill(0);
  let clippedKwh = 0;
  const dayProfileKw = profile.map((hours, m) => hours.map(kw => {
    const ac = Math.min(kw, acRatingKw);
    acMonthly[m]! += ac * DAYS_IN_MONTH[m]!; clippedKwh += (kw - ac) * DAYS_IN_MONTH[m]!;
    return ac;
  }));
  const acAnnual = acMonthly.reduce((p, c) => p + c, 0);
  return {
    planes: out, panels, kwDc, acRatingKw, googleSunKwh: sums[0]!,
    acMonthly, acAnnual, clippedKwh,
    specificYield: kwDc > 0 ? acAnnual / kwDc : 0,
    capacityFactorPct: kwDc > 0 ? (acAnnual / (kwDc * 8760)) * 100 : 0,
    waterfall: [
      { label: "Google: sun on these roof planes, shade included", kwh: sums[0]!, kind: "total" },
      { label: "Optics and soiling", kwh: sums[1]!, kind: "delta" },
      { label: "Cell temperature", kwh: sums[2]!, kind: "delta" },
      { label: "System losses (shading line removed)", kwh: sums[3]!, kind: "delta" },
      { label: "Inverter efficiency", kwh: sums[4]!, kind: "delta" },
      { label: "Inverter clipping", kwh: -clippedKwh, kind: "delta" },
      { label: "AC output", kwh: acAnnual, kind: "total" },
    ],
    dayProfileKw,
    shadingStillInLosses: base.lossMode === "manual",
  };
}
