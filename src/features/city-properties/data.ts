import Papa from "papaparse";

/** Facility groups, in the order of the legend on the City's 2026 facilities map. */
export const GROUPS = [
  "Austin Convention Center", "Austin Energy", "Austin Public Health", "Austin Public Library", "Austin Resource Recovery",
  "Austin Aviation", "Austin Water", "Austin Facilities Management", "Austin Economic Development", "Austin Fleet Mobility Services",
  "Austin Financial Services", "Austin Homeless Strategies & Operations", "Austin Parks & Recreation",
  "Austin Transportation & Public Works", "Public Safety",
] as const;

/** A Google roof result counts toward totals only when it sits this close to the City's address point. */
export const MAX_BUILDING_MATCH_FT = 164;

export type SolarStatus = "ok" | "no_building" | "not_located";
export type LocationMethod = "city" | "census" | "none";

export interface Facility {
  id: number;
  name: string;
  department: string;
  group: string;
  district: string;
  address: string;
  lat: number | null;
  lon: number | null;
  locationMethod: LocationMethod;
  matchedAddress: string;
  solarStatus: SolarStatus;
  solarKw: number | null;
  solarKwh: number | null;
  googleMaxKw: number | null;
  roofSqft: number | null;
  buildingDistanceFt: number | null;
  imagery: string;
  imageryQuality: string;
}

const num = (v: unknown): number | null => {
  if (v == null || String(v).trim() === "") return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};

export function parseFacilities(csv: string): Facility[] {
  const { data } = Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: true });
  return data.map((r, i) => ({
    id: i,
    name: r.name ?? "",
    department: r.department ?? "",
    group: r.group ?? "",
    district: String(r.district ?? "").trim(),
    address: r.address ?? "",
    lat: num(r.lat),
    lon: num(r.lon),
    locationMethod: (r.location_method as LocationMethod) || "none",
    matchedAddress: r.matched_address ?? "",
    solarStatus: (r.solar_status as SolarStatus) || "not_located",
    solarKw: num(r.solar_kw),
    solarKwh: num(r.solar_kwh),
    googleMaxKw: num(r.google_max_kw),
    roofSqft: num(r.roof_sqft),
    buildingDistanceFt: num(r.building_distance_ft),
    imagery: r.imagery ?? "",
    imageryQuality: r.imagery_quality ?? "",
  }));
}

/** True when the roof Google measured is close enough to the City's own address point to be
 *  treated as this facility. Census-located addresses are street estimates, so never confirmed. */
export function isRoofConfirmed(f: Facility): boolean {
  return f.solarStatus === "ok" && f.locationMethod === "city" && f.buildingDistanceFt != null && f.buildingDistanceFt <= MAX_BUILDING_MATCH_FT;
}

export interface Filters { q: string; group: string; district: string; minKw: number; confirmedOnly: boolean }
export const DEFAULT_FILTERS: Filters = { q: "", group: "", district: "", minKw: 0, confirmedOnly: false };

export function filterFacilities(list: Facility[], f: Filters): Facility[] {
  const q = f.q.trim().toLowerCase();
  return list.filter((s) => {
    if (f.group && s.group !== f.group) return false;
    if (f.district && s.district !== f.district) return false;
    if (f.confirmedOnly && !isRoofConfirmed(s)) return false;
    if (f.minKw > 0 && (s.solarKw ?? 0) < f.minKw) return false;
    if (q && !`${s.name} ${s.address} ${s.department} ${s.group}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function facilityStats(list: Facility[]) {
  const confirmed = list.filter(isRoofConfirmed);
  return {
    count: list.length,
    mapped: list.filter((s) => s.lat != null).length,
    confirmedCount: confirmed.length,
    solarMw: confirmed.reduce((a, s) => a + (s.solarKw ?? 0), 0) / 1000,
    solarGwh: confirmed.reduce((a, s) => a + (s.solarKwh ?? 0), 0) / 1e6,
  };
}

export function filtersFromParams(p: URLSearchParams): Filters {
  const minKw = Number(p.get("minKw"));
  return {
    q: p.get("q") ?? "",
    group: p.get("dept") ?? "",
    district: p.get("district") ?? "",
    minKw: Number.isFinite(minKw) && minKw > 0 ? minKw : 0,
    confirmedOnly: p.get("confirmed") === "1",
  };
}

export function filtersToParams(f: Filters, base?: URLSearchParams): URLSearchParams {
  const p = new URLSearchParams(base);
  const set = (k: string, v: string) => (v ? p.set(k, v) : p.delete(k));
  set("q", f.q); set("dept", f.group); set("district", f.district);
  set("minKw", f.minKw > 0 ? String(f.minKw) : ""); set("confirmed", f.confirmedOnly ? "1" : "");
  return p;
}

export const districtLabel = (d: string) => (d === "ETJ" ? "Outside city limits (ETJ)" : `District ${d}`);
