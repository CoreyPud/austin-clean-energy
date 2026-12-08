// pvwatts-engine.ts
// A PVWatts-style production model. It is NOT NREL's code: it follows the same inputs and the same
// chain (sun position -> plane-of-array irradiance -> cell temperature -> DC -> losses -> inverter),
// but runs one representative day per month from monthly average weather. Expect it to land near PVWatts,
// not on it. Use compareWithNrel() to see the gap for a given site.

import {
  ARRAY_TYPES, MODULE_TYPES, PvSettings, effectiveLossPct,
} from "./pvwatts-settings-data";

const D2R = Math.PI / 180;
const GSC = 1.367; // kW/m2, solar constant
const REP_DAYS = [17, 47, 75, 105, 135, 162, 198, 228, 258, 288, 318, 344]; // Klein's recommended days
export const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export interface WaterfallStep { label: string; kwh: number; kind: "total" | "delta" }
export interface ModelResult {
  poaMonthly: number[];      // kWh/m2, plane-of-array irradiance before shading, soiling and optical losses
  dcMonthly: number[];       // kWh DC after system losses
  acMonthly: number[];       // kWh AC
  solradMonthly: number[];   // kWh/m2/day, the horizontal input
  acAnnual: number; dcAnnual: number; poaAnnual: number; solradAnnual: number;
  capacityFactorPct: number; specificYield: number; clippedKwh: number; lossPct: number;
  waterfall: WaterfallStep[];
  dayProfileKw: number[][];  // [month][hour] AC kW on the representative day
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
type V3 = [number, number, number]; // east, north, up
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function dailyDiffuseFraction(kt: number, wsDeg: number): number { // Erbs et al. daily correlation
  if (wsDeg <= 81.4) return kt < 0.715 ? 1 - 0.2727 * kt + 2.4495 * kt ** 2 - 11.9514 * kt ** 3 + 9.3879 * kt ** 4 : 0.143;
  return kt < 0.722 ? 1 + 0.2832 * kt - 2.5557 * kt ** 2 + 0.8448 * kt ** 3 : 0.175;
}

export interface ModelOptions { gammaPctPerC?: number } // overrides the module-type temperature coefficient (e.g. from a spec sheet)

export function runPvModel(s: PvSettings, opts: ModelOptions = {}): ModelResult {
  const mod = MODULE_TYPES.find(m => m.code === s.moduleType) ?? MODULE_TYPES[0]!;
  const arr = ARRAY_TYPES.find(a => a.code === s.arrayType) ?? ARRAY_TYPES[0]!;
  const gamma = opts.gammaPctPerC ?? mod.gammaPctPerC;
  const lossPct = effectiveLossPct(s);
  const keep = 1 - lossPct / 100;
  const kw = s.systemCapacityKw;
  const acRating = kw / s.dcAcRatio;
  const phi = s.latitude * D2R;
  const g = s.gcr;
  const maxRot = s.trackerMaxRotationDeg * D2R;
  const bifacialOn = s.bifaciality > 0 && arr.code !== 1;

  const poa = new Array<number>(12).fill(0), dc = new Array<number>(12).fill(0), ac = new Array<number>(12).fill(0);
  const profile: number[][] = [];
  let eIdeal = 0, eOpt = 0, eTemp = 0, eSys = 0, eInv = 0, eAc = 0;

  for (let m = 0; m < 12; m++) {
    const prof = new Array<number>(24).fill(0);
    profile.push(prof);
    const n = REP_DAYS[m]!, days = DAYS_IN_MONTH[m]!;
    const decl = 23.45 * D2R * Math.sin(2 * Math.PI * (284 + n) / 365);
    const e0 = 1 + 0.033 * Math.cos(2 * Math.PI * n / 365);
    const cosWs = clamp(-Math.tan(phi) * Math.tan(decl), -1, 1);
    const ws = Math.acos(cosWs);
    const den = Math.sin(ws) - ws * cosWs;
    const h0 = (24 / Math.PI) * GSC * e0 * (Math.cos(phi) * Math.cos(decl) * Math.sin(ws) + ws * Math.sin(phi) * Math.sin(decl));
    const H = s.ghiMonthly[m]!;
    if (h0 <= 0.05 || den <= 1e-6 || H <= 0) continue;
    const kt = clamp(H / h0, 0.03, 0.82);
    const Hd = H * clamp(dailyDiffuseFraction(kt, ws / D2R), 0.05, 1);
    const a = 0.409 + 0.5016 * Math.sin(ws - 60 * D2R), b = 0.6609 - 0.4767 * Math.sin(ws - 60 * D2R);
    const rho = s.albedoMonthly[m]!;
    const soilFrac = s.useMonthlySoiling ? 1 - s.soilingMonthly[m]! / 100 : 1;

    let dIdeal = 0, dOpt = 0, dTemp = 0, dSys = 0, dInv = 0, dAc = 0, dPoa = 0;
    for (let h = 0; h < 24; h++) {
      const w = (h + 0.5 - 12) * 15 * D2R;
      if (Math.abs(w) >= ws) continue;
      const cosW = Math.cos(w);
      const rt = Math.max(0, (Math.PI / 24) * (a + b * cosW) * (cosW - cosWs) / den);
      const rd = Math.max(0, (Math.PI / 24) * (cosW - cosWs) / den);
      const I = rt * H;                       // kW/m2 over this hour (global horizontal)
      const Id = Math.min(I, rd * Hd);        // diffuse horizontal
      const Ib = Math.max(0, I - Id);         // beam horizontal
      if (I <= 0) continue;

      const cosZ = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * cosW;
      if (cosZ <= 0.02) continue;
      const sinZ = Math.sqrt(1 - cosZ * cosZ);
      const cosA = clamp((Math.sin(decl) - cosZ * Math.sin(phi)) / Math.max(1e-6, sinZ * Math.cos(phi)), -1, 1);
      const azSun = w > 0 ? 2 * Math.PI - Math.acos(cosA) : Math.acos(cosA); // clockwise from north
      const sun: V3 = [sinZ * Math.sin(azSun), sinZ * Math.cos(azSun), cosZ];

      // surface normal
      let nrm: V3; let selfShade = 0;
      const az = s.azimuth * D2R;
      if (arr.tracking === "fixed") {
        const bt = s.tilt * D2R;
        nrm = [Math.sin(bt) * Math.sin(az), Math.sin(bt) * Math.cos(az), Math.cos(bt)];
      } else if (arr.tracking === "2axis") {
        nrm = sun;
      } else {
        const ePerp: V3 = [-Math.cos(az), Math.sin(az), 0]; // horizontal, perpendicular to the axis
        const r0 = Math.atan2(dot(sun, ePerp), sun[2]);
        let r = r0;
        if (arr.tracking === "1axis-bt") r = r0 - Math.sign(r0) * Math.acos(Math.min(Math.cos(r0) / g, 1));
        r = clamp(r, -maxRot, maxRot);
        nrm = [Math.sin(r) * ePerp[0], Math.sin(r) * ePerp[1], Math.cos(r)];
        if (arr.tracking === "1axis") selfShade = Math.max(0, 1 - Math.cos(r0) / g);
      }
      const cosB = clamp(nrm[2], -1, 1);
      const cosI = dot(sun, nrm);

      // row-to-row shading for fixed open rack: fraction of the module shaded, beam only
      if (arr.tracking === "fixed" && arr.selfShade && cosI > 0) {
        const dAz = azSun - az;
        if (Math.cos(dAz) > 0.01) {
          const elev = Math.asin(cosZ);
          const psi = Math.atan(Math.tan(elev) / Math.cos(dAz)); // profile angle
          const bt = Math.acos(cosB);
          const sn = Math.sin(bt + psi);
          selfShade = sn > 0.01 ? clamp(1 - Math.sin(psi) / (g * sn), 0, 1) : 1;
        }
      }

      const rb = cosI > 0 ? Math.min(cosI / Math.max(cosZ, 0.087), 8) : 0;
      const beamT = Ib * rb;
      const ai = clamp(Ib / (GSC * e0 * cosZ), 0, 1);
      const diffT = Id * (ai * rb + (1 - ai) * (1 + cosB) / 2);
      const refl = I * rho * (1 - cosB) / 2;
      const poaRaw = beamT + diffT + refl;

      const iamB = cosI > 0 ? Math.max(0, 1 - s.iamB0 * (1 / Math.max(cosI, 0.05) - 1)) : 0;
      let front = beamT * (1 - selfShade) * iamB + (diffT + refl) * s.diffuseIam;
      let rear = 0;
      if (bifacialOn) rear = s.bifaciality * (rho * I * (1 + cosB) / 2 + Id * (1 - cosB) / 2) * (1 - g);
      const poaEff = (front + rear) * soilFrac;

      const tamb = s.tempMonthly[m]! + s.tempSwingC * Math.cos(2 * Math.PI * (h + 0.5 - 15) / 24);
      const tcell = tamb + (front * soilFrac * 1000) / (arr.u0 + arr.u1 * s.windSpeedMs);
      const tempFactor = Math.max(0, 1 + (gamma / 100) * (tcell - 25));

      const pIdeal = kw * poaRaw;
      const pOpt = kw * poaEff;
      const pTemp = pOpt * tempFactor;
      const pSys = pTemp * keep;
      const pInv = pSys * s.invEffPct / 100;
      const pAc = Math.min(pInv, acRating);
      dPoa += poaRaw; dIdeal += pIdeal; dOpt += pOpt; dTemp += pTemp; dSys += pSys; dInv += pInv; dAc += pAc;
      prof[h] = pAc;
    }
    poa[m] = dPoa * days; dc[m] = dSys * days; ac[m] = dAc * days;
    eIdeal += dIdeal * days; eOpt += dOpt * days; eTemp += dTemp * days;
    eSys += dSys * days; eInv += dInv * days; eAc += dAc * days;
  }

  const sum = (x: number[]) => x.reduce((p, c) => p + c, 0);
  const acAnnual = sum(ac);
  const solradAnnual = s.ghiMonthly.reduce((p, c, i) => p + c * DAYS_IN_MONTH[i]!, 0) / 365;
  return {
    poaMonthly: poa, dcMonthly: dc, acMonthly: ac, solradMonthly: [...s.ghiMonthly],
    acAnnual, dcAnnual: sum(dc), poaAnnual: sum(poa), solradAnnual,
    capacityFactorPct: kw > 0 ? (acAnnual / (kw * 8760)) * 100 : 0,
    specificYield: kw > 0 ? acAnnual / kw : 0,
    clippedKwh: eInv - eAc, lossPct,
    waterfall: [
      { label: "Nameplate on raw POA", kwh: eIdeal, kind: "total" },
      { label: "Shading, optics, soiling, bifacial", kwh: eOpt - eIdeal, kind: "delta" },
      { label: "Cell temperature", kwh: eTemp - eOpt, kind: "delta" },
      { label: "System losses", kwh: eSys - eTemp, kind: "delta" },
      { label: "Inverter efficiency", kwh: eInv - eSys, kind: "delta" },
      { label: "Inverter clipping", kwh: eAc - eInv, kind: "delta" },
      { label: "AC output", kwh: eAc, kind: "total" },
    ],
    dayProfileKw: profile,
  };
}

/** Year-by-year AC energy with a constant annual degradation. Year 1 is the modeled year (first-year LID is already in the losses). */
export function lifetimeProduction(acYear1: number, annualDegPct: number, years = 25): { year: number; kwh: number; cumulative: number }[] {
  const out: { year: number; kwh: number; cumulative: number }[] = [];
  let cum = 0;
  for (let y = 1; y <= years; y++) {
    const kwh = acYear1 * Math.pow(1 - annualDegPct / 100, y - 1);
    cum += kwh; out.push({ year: y, kwh, cumulative: cum });
  }
  return out;
}

// ---------------------------------------------------------------- optional check against NREL's service
export interface NrelCheck { acAnnual: number; acMonthly: number[]; solradAnnual: number; station: string }

export async function compareWithNrel(s: PvSettings, apiKey: string): Promise<NrelCheck> {
  const p = new URLSearchParams({
    api_key: apiKey, lat: String(s.latitude), lon: String(s.longitude),
    system_capacity: String(s.systemCapacityKw), module_type: String(s.moduleType),
    array_type: String(s.arrayType), tilt: String(s.tilt), azimuth: String(s.azimuth),
    losses: effectiveLossPct(s).toFixed(3), dc_ac_ratio: String(s.dcAcRatio), gcr: String(s.gcr),
    inv_eff: String(s.invEffPct), albedo: s.albedoMonthly.join("|"), timeframe: "monthly",
  });
  if (s.bifaciality > 0) p.set("bifaciality", String(s.bifaciality));
  if (s.useMonthlySoiling) p.set("soiling", s.soilingMonthly.join("|"));
  const res = await fetch(`https://developer.nrel.gov/api/pvwatts/v8.json?${p.toString()}`);
  const j = await res.json();
  if (!res.ok || (j.errors && j.errors.length)) throw new Error((j.errors && j.errors.join("; ")) || `NREL returned HTTP ${res.status}`);
  const o = j.outputs, st = j.station_info ?? {};
  return { acAnnual: o.ac_annual, acMonthly: o.ac_monthly, solradAnnual: o.solrad_annual, station: [st.city, st.state].filter(Boolean).join(", ") || String(st.location ?? "") };
}
