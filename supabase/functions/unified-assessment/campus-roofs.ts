import { panelTsrf, TSRF_MIN } from "../_shared/solar-filters.ts";

export const CAMPUS_RADIUS_M = 152.4;
const MIN_ROOF_AREA_M2 = 2000 / 10.76391041671;
export const CAMPUS_NOTICE = "Nearby roofs within about 500 feet are included as a campus estimate. Property boundaries and ownership are not verified; review and deselect roofs that do not belong to this site.";

export function campusProbePoints(center: { latitude: number; longitude: number }) {
  const points: { latitude: number; longitude: number }[] = [];
  for (let north = -150; north <= 150; north += 50) {
    for (let east = -150; east <= 150; east += 50) {
      if (Math.hypot(north, east) > CAMPUS_RADIUS_M || (!north && !east)) continue;
      points.push({ latitude: center.latitude + north / 111320,
        longitude: center.longitude + east / (111320 * Math.cos(center.latitude * Math.PI / 180)) });
    }
  }
  return points;
}

export function mergeCampusRoofs(main: any, candidates: any[], center = main?.center): any {
  if (!main?.solarPotential || !center) return main;
  const sp = main.solarPotential;
  const segments = [...(sp.roofSegmentStats ?? [])];
  const panels = [...(sp.solarPanels ?? [])];
  const identity = (b: any) => b.name || `${b.center?.latitude.toFixed(6)},${b.center?.longitude.toFixed(6)}`;
  const seen = new Set([identity(main)]);
  let added = 0, area = sp.maxArrayAreaMeters2 ?? 0;
  for (const b of candidates) {
    if (!b?.center || !b.solarPotential?.solarPanels?.length || seen.has(identity(b))) continue;
    seen.add(identity(b));
    const distance = Math.hypot((b.center.latitude - center.latitude) * 111320,
      (b.center.longitude - center.longitude) * 111320 * Math.cos(center.latitude * Math.PI / 180));
    const roofArea = (b.solarPotential.roofSegmentStats ?? []).reduce((sum: number, seg: any) => sum + (seg.stats?.areaMeters2 ?? 0), 0);
    if (distance > CAMPUS_RADIUS_M || roofArea < MIN_ROOF_AREA_M2) continue;
    const capacity = (b.solarPotential.panelCapacityWatts ?? 400) / 1000;
    const good = b.solarPotential.solarPanels.filter((p: any) => panelTsrf(p.yearlyEnergyDcKwh, capacity) >= TSRF_MIN);
    if (!good.length) continue;
    const offset = segments.length;
    segments.push(...(b.solarPotential.roofSegmentStats ?? []));
    panels.push(...good.map((p: any) => ({ ...p, segmentIndex: (p.segmentIndex ?? 0) + offset })));
    area += b.solarPotential.maxArrayAreaMeters2 ?? 0;
    added++;
  }
  return { ...main, extraBuildings: added, campusNotice: CAMPUS_NOTICE,
    solarPotential: { ...sp, roofSegmentStats: segments, solarPanels: panels,
      maxArrayPanelsCount: panels.length, maxArrayAreaMeters2: area } };
}

export async function mergeNearbyBuildings(main: any, propertyType: string, key: string | undefined,
  center = main?.center): Promise<any> {
  if (!key || !main?.solarPotential || !center || ["single-family", "residential", "townhome", "condo"].includes(propertyType)) return main;
  const results: any[] = [];
  const points = campusProbePoints(center);
  // Small waves avoid overwhelming the upstream service. These are discovery samples,
  // not parcel boundaries or a guarantee of exhaustive building coverage.
  for (let i = 0; i < points.length; i += 7) {
    results.push(...await Promise.all(points.slice(i, i + 7).map(p =>
      fetch(`https://solar.googleapis.com/v1/buildingInsights:findClosest?location.latitude=${p.latitude}&location.longitude=${p.longitude}&key=${key}`)
        .then(r => r.ok ? r.json() : null).catch(() => null))));
  }
  return mergeCampusRoofs(main, results, center);
}