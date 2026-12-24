import Papa from "papaparse";
import { computeRecommendation, isSsoEligible } from "@/lib/property-solar";
import { batteryEstimate, DURATION_OPTIONS, DEFAULT_FILTERS as BATTERY_DEFAULTS } from "../rfp-2026/data";
export { DURATION_OPTIONS };

/** Facility groups, in the order of the legend on the City's 2026 facilities map. */
export const GROUPS = [
  "Austin Convention Center", "Austin Energy", "Austin Public Health", "Austin Public Library", "Austin Resource Recovery",
  "Austin Aviation", "Austin Water", "Austin Facilities Management", "Austin Economic Development", "Austin Fleet Mobility Services",
  "Austin Financial Services", "Austin Homeless Strategies & Operations", "Austin Parks & Recreation",
  "Austin Transportation & Public Works", "Public Safety",
] as const;

/** A Google roof result counts toward totals only when it sits this close to the City's address point. */
export const MAX_BUILDING_MATCH_FT = 164;

/** Site audit: everything on the facility's own City-owned parcels within this distance of its address point. */
export const SITE_RADIUS_FT = 500;
/** Planning assumptions for areas the roof model cannot lay out; shown on the page as assumptions. */
export const CANOPY_COVERAGE = 0.4;        // share of a parking lot's area under solar canopies
export const CANOPY_WATTS_PER_SQFT = 17;   // panel rating per sq ft of canopy
export const GROUND_ACRES_PER_MW = 2.1;    // fixed ground-mounted rows, including spacing
export const SQFT_PER_ACRE = 43560;
/** The City's stated projection for its April 2026 municipal solar contracts. */
export const CITY_PROJECTION_MW_AC = 30;

export const parkingCanopyKw = (sqft: number) => (sqft * CANOPY_COVERAGE * CANOPY_WATTS_PER_SQFT) / 1000;
export const openLandKw = (sqft: number) => (sqft / SQFT_PER_ACRE / GROUND_ACRES_PER_MW) * 1000;

/** How the site's land was confirmed: the City-owned parcel layer, or a tax parcel listed under the City. */
export type SiteBasis = "city" | "tcad";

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
  /** Buildable panels under the full layout's rules; every size below is derived from this. */
  panels: number | null;
  /** The most the roof fits (kW DC) and its yearly output — the layout page's "Solar potential". */
  solarKw: number | null;
  solarKwh: number | null;
  /** The size the full layout opens at, and why. */
  startKw: number | null;
  startKwh: number | null;
  startBasis: "standard-offer" | "bill" | null;
  googleMaxKw: number | null;
  roofSqft: number | null;
  buildingDistanceFt: number | null;
  imagery: string;
  imageryQuality: string;
  /** Site audit. Null basis means no City-owned parcel was found, so only the single building counts. */
  siteBasis: SiteBasis | null;
  /** Another facility at the same site that already carries this land in the totals. */
  countedUnder: string;
  siteBuildings: number;
  siteRoofSqft: number;
  /** Roof maximum across every City-owned building on the site (kW DC) and its yearly output. */
  siteRoofKw: number;
  siteRoofKwh: number;
  parkingSqft: number;
  parkingKw: number;
  openLandSqft: number;
  openLandKw: number;
}

const num = (v: unknown): number | null => {
  if (v == null || String(v).trim() === "") return null;
  const x = Number(v);
  return Number.isFinite(x) ? x : null;
};

/** City facilities open in the full layout as this property type, so both pages apply the same rules. */
export const LAYOUT_PROPERTY_TYPE = "commercial";

/** Roof maximum and the full layout's opening size, from the same model the layout page runs. */
export function layoutSizes(panels: number, panelWatts: number, sunshineHours: number | null) {
  if (!(panels > 0)) return { maxKw: 0, maxKwh: 0, startKw: 0, startKwh: 0, startBasis: null };
  const site = { maxPanels: panels, panelCapacityWatts: panelWatts, sunshineHours, propertyType: LAYOUT_PROPERTY_TYPE };
  const maxKw = (panels * panelWatts) / 1000;
  const standardOffer = isSsoEligible({ maxKw }, "commercial", false);
  const max = computeRecommendation(site, { systemKwOverride: maxKw })!;
  const start = computeRecommendation(site, { billingMode: standardOffer ? "sso" : "vos" })!;
  return {
    maxKw: max.recommendedKw, maxKwh: max.annualProductionKwh,
    startKw: start.recommendedKw, startKwh: start.annualProductionKwh,
    startBasis: (standardOffer ? "standard-offer" : "bill") as "standard-offer" | "bill",
  };
}

export function parseFacilities(csv: string): Facility[] {
  const { data } = Papa.parse<Record<string, string>>(csv, { header: true, skipEmptyLines: true });
  return data.map((r, i) => {
    const panels = num(r.panels);
    const z = panels == null ? null : layoutSizes(panels, num(r.panel_watts) ?? 400, num(r.sunshine_hours));
    const siteBasis = r.site_basis === "city" || r.site_basis === "tcad" ? r.site_basis : null;
    // Site readings are stored as 400 W panels.
    const site = siteBasis ? layoutSizes(num(r.site_panels) ?? 0, 400, num(r.sunshine_hours)) : null;
    const parkingSqft = siteBasis ? num(r.parking_sqft) ?? 0 : 0;
    const openLandSqft = siteBasis ? num(r.open_land_sqft) ?? 0 : 0;
    return {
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
    panels,
    solarKw: z?.maxKw ?? null,
    solarKwh: z?.maxKwh ?? null,
    startKw: z?.startKw ?? null,
    startKwh: z?.startKwh ?? null,
    startBasis: z?.startBasis ?? null,
    googleMaxKw: num(r.google_max_kw),
    roofSqft: num(r.roof_sqft),
    buildingDistanceFt: num(r.building_distance_ft),
    imagery: r.imagery ?? "",
    imageryQuality: r.imagery_quality ?? "",
    siteBasis,
    countedUnder: r.counted_under ?? "",
    siteBuildings: siteBasis ? num(r.site_buildings) ?? 0 : 0,
    siteRoofSqft: siteBasis ? num(r.site_roof_sqft) ?? 0 : 0,
    siteRoofKw: site?.maxKw ?? 0,
    siteRoofKwh: site?.maxKwh ?? 0,
    parkingSqft,
    parkingKw: parkingCanopyKw(parkingSqft),
    openLandSqft,
    openLandKw: openLandKw(openLandSqft),
    };
  });
}

/** True when the roof Google measured is close enough to the City's own address point to be
 *  treated as this facility. Census-located addresses are street estimates, so never confirmed. */
export function isRoofConfirmed(f: Facility): boolean {
  return f.solarStatus === "ok" && f.locationMethod === "city" && f.buildingDistanceFt != null && f.buildingDistanceFt <= MAX_BUILDING_MATCH_FT;
}

/** Roof maximum counted for a facility in the site audit: all City-owned buildings on an audited
 *  site, otherwise the single confirmed building. */
export function auditRoofKw(f: Facility): number {
  if (f.siteBasis) return f.siteRoofKw;
  return isRoofConfirmed(f) ? f.solarKw ?? 0 : 0;
}

/** Roofs plus parking canopies. Open land is reported beside it, never inside it. */
export const auditTotalKw = (f: Facility) => auditRoofKw(f) + f.parkingKw;

export function siteAuditStats(list: Facility[], ratio = BATTERY_DEFAULTS.ratio, hours = BATTERY_DEFAULTS.hours) {
  const sum = (pick: (f: Facility) => number) => list.reduce((a, f) => a + pick(f), 0);
  const roofMw = sum(auditRoofKw) / 1000, parkingMw = sum((f) => f.parkingKw) / 1000;
  const battery = batteryEstimate((roofMw + parkingMw) * 1000, ratio, hours);
  return {
    audited: list.filter((f) => f.siteBasis && !f.countedUnder).length,
    singleBuilding: list.filter((f) => !f.siteBasis && f.solarStatus === "ok").length,
    buildings: sum((f) => f.siteBuildings),
    roofMw, parkingMw, totalMw: roofMw + parkingMw,
    batteryMw: battery.kw / 1000, batteryMwh: battery.kwh / 1000,
    parkingAcres: sum((f) => f.parkingSqft) / SQFT_PER_ACRE,
    openLandAcres: sum((f) => f.openLandSqft) / SQFT_PER_ACRE,
    openLandMw: sum((f) => f.openLandKw) / 1000,
  };
}

/** ratio and hours are the Austin DER Planning battery sizing rule: battery kW = solar kW × ratio, kWh = kW × hours. */
export interface Filters { q: string; group: string; district: string; minKw: number; confirmedOnly: boolean; ratio: number; hours: number }
export const DEFAULT_FILTERS: Filters = { q: "", group: "", district: "", minKw: 0, confirmedOnly: false, ratio: BATTERY_DEFAULTS.ratio, hours: BATTERY_DEFAULTS.hours };

/** Battery screening size for one facility, from its initial solar layout. Null when no solar fits. */
export function facilityBattery(f: Facility, ratio: number, hours: number) {
  return f.solarStatus === "ok" && (f.startKw ?? 0) > 0 ? batteryEstimate(f.startKw!, ratio, hours) : null;
}

export function filterFacilities(list: Facility[], f: Filters): Facility[] {
  const q = f.q.trim().toLowerCase();
  return list.filter((s) => {
    if (f.group && s.group !== f.group) return false;
    if (f.district && s.district !== f.district) return false;
    if (f.confirmedOnly && !isRoofConfirmed(s)) return false;
    if (f.minKw > 0 && (s.startKw ?? 0) < f.minKw) return false;
    if (q && !`${s.name} ${s.address} ${s.department} ${s.group}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function facilityStats(list: Facility[], ratio = DEFAULT_FILTERS.ratio, hours = DEFAULT_FILTERS.hours) {
  const confirmed = list.filter(isRoofConfirmed);
  return {
    count: list.length,
    mapped: list.filter((s) => s.lat != null).length,
    confirmedCount: confirmed.length,
    solarMw: confirmed.reduce((a, s) => a + (s.startKw ?? 0), 0) / 1000,
    solarGwh: confirmed.reduce((a, s) => a + (s.startKwh ?? 0), 0) / 1e6,
    batteryMw: confirmed.reduce((a, s) => a + (facilityBattery(s, ratio, hours)?.kw ?? 0), 0) / 1000,
    batteryMwh: confirmed.reduce((a, s) => a + (facilityBattery(s, ratio, hours)?.kwh ?? 0), 0) / 1000,
  };
}

export function filtersFromParams(p: URLSearchParams): Filters {
  const minKw = Number(p.get("minKw"));
  const ratio = Number(p.get("ratio")), hours = Number(p.get("hours"));
  return {
    q: p.get("q") ?? "",
    group: p.get("dept") ?? "",
    district: p.get("district") ?? "",
    minKw: Number.isFinite(minKw) && minKw > 0 ? minKw : 0,
    confirmedOnly: p.get("confirmed") === "1",
    ratio: ratio >= 0.25 && ratio <= 1 ? ratio : DEFAULT_FILTERS.ratio,
    hours: (DURATION_OPTIONS as readonly number[]).includes(hours) ? hours : DEFAULT_FILTERS.hours,
  };
}

export function filtersToParams(f: Filters, base?: URLSearchParams): URLSearchParams {
  const p = new URLSearchParams(base);
  const set = (k: string, v: string) => (v ? p.set(k, v) : p.delete(k));
  set("q", f.q); set("dept", f.group); set("district", f.district);
  set("minKw", f.minKw > 0 ? String(f.minKw) : ""); set("confirmed", f.confirmedOnly ? "1" : "");
  set("ratio", f.ratio === DEFAULT_FILTERS.ratio ? "" : String(f.ratio)); set("hours", f.hours === DEFAULT_FILTERS.hours ? "" : String(f.hours));
  return p;
}

export const districtLabel = (d: string) => (d === "ETJ" ? "Outside city limits (ETJ)" : `District ${d}`);
