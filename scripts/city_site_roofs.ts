// Second step of the City site audit: turns the Google Solar readings saved by
// scripts/city_site_audit.py into buildable panel counts with the same commercial layout rules as
// the full solar layout, and writes the site columns of public/data/city-facilities-2026.csv.
// Usage: bun scripts/city_site_roofs.ts <work dir used by city_site_audit.py>
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import Papa from "papaparse";
import { applySolarFilters, type SolarPanel } from "../supabase/functions/_shared/solar-filters";

const work = process.argv[2];
const CSV = "public/data/city-facilities-2026.csv";
const { sites } = JSON.parse(readFileSync(`${work}/sites.json`, "utf8"));
const { data, meta } = Papa.parse<Record<string, string>>(readFileSync(CSV, "utf8"), { header: true, skipEmptyLines: true });
const SITE_FIELDS = ["site_basis", "site_buildings", "site_roof_sqft", "site_panels", "parking_sqft", "open_land_sqft", "counted_under"];
const fields = [...new Set([...(meta.fields ?? []), ...SITE_FIELDS])];

const seen = new Set<string>();
let read = 0, unmatched = 0;
data.forEach((row, i) => {
  const s = sites[i];
  for (const f of SITE_FIELDS) row[f] = "";
  if (!s) return;
  row.site_basis = s.basis;
  if (!s.basis) return;
  row.counted_under = s.counted_under == null ? "" : data[s.counted_under].name;
  let panels = 0, buildings = 0;
  for (const b of s.buildings) {
    const file = `${work}/raw/${b.id}.json`;
    const g = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
    const sp = g.solarPotential;
    if (!sp || !g.center) continue;
    // The reading must sit on the facility's own parcels, and each Google building counts once.
    if (!b.accept) { unmatched++; continue; }
    if (seen.has(g.name)) continue;
    seen.add(g.name); read++;
    const azimuths: Record<number, number> = {}, segmentAreas: Record<number, number> = {};
    (sp.roofSegmentStats ?? []).forEach((seg: any, n: number) => {
      if (seg.azimuthDegrees != null) azimuths[n] = seg.azimuthDegrees;
      if (seg.stats?.areaMeters2 != null) segmentAreas[n] = seg.stats.areaMeters2;
    });
    const list: SolarPanel[] = (sp.solarPanels ?? []).map((p: any) => ({
      lat: p.center.latitude, lon: p.center.longitude, orientation: p.orientation === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT",
      yearlyEnergyDcKwh: p.yearlyEnergyDcKwh, segmentIndex: p.segmentIndex,
    }));
    const count = list.length ? applySolarFilters(list, { propertyType: "commercial", azimuths, segmentAreas }).panels.length : 0;
    // Readings assume 400 W panels; scale any other rating so one panel count serves the site.
    panels += Math.round((count * (sp.panelCapacityWatts || 400)) / 400);
    if (count > 0) buildings++;
  }
  row.site_buildings = String(buildings);
  row.site_roof_sqft = String(s.buildings.reduce((a: number, b: any) => a + b.sqft, 0));
  row.site_panels = String(panels);
  row.parking_sqft = String(s.parking_sqft);
  row.open_land_sqft = String(s.open_land_sqft);
});
writeFileSync(CSV, Papa.unparse(data, { columns: fields }) + "\n");
console.log({ buildingsRead: read, unmatched, cityParcel: data.filter((r) => r.site_basis === "city").length, taxParcel: data.filter((r) => r.site_basis === "tcad").length });
