// Recomputes the City facility rooftop figures in public/data/city-facilities-2026.csv from saved
// Google Solar building readings, using the same buildable-layout rules as the full solar layout
// (setbacks, walkways, 80% sun and 2,000 sq ft surface minimums). Makes no Google calls.
// Usage: bun scripts/city_facility_layouts.ts <dir of raw readings> <all.json index file>
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import Papa from "papaparse";
import { applySolarFilters, type SolarPanel } from "../supabase/functions/_shared/solar-filters";

const [rawDir, indexFile] = process.argv.slice(2);
const CSV = "public/data/city-facilities-2026.csv";
const index: { name: string; address: string }[] = JSON.parse(readFileSync(indexFile, "utf8"));
const { data, meta } = Papa.parse<Record<string, string>>(readFileSync(CSV, "utf8"), { header: true, skipEmptyLines: true });
// Sizes and output are derived from the panel count in the app, so they are not stored twice.
const fields = [...new Set([...(meta.fields ?? []), "panels", "panel_watts", "sunshine_hours"])].filter((f) => f !== "solar_kw" && f !== "solar_kwh");

for (const row of data) {
  const i = index.findIndex((r) => r.name === row.name && r.address === row.address);
  const file = `${rawDir}/${i}.json`;
  if (row.solar_status !== "ok" || i < 0 || !existsSync(file)) continue;
  const sp = JSON.parse(readFileSync(file, "utf8")).solarPotential ?? {};
  const azimuths: Record<number, number> = {};
  const segmentAreas: Record<number, number> = {};
  (sp.roofSegmentStats ?? []).forEach((seg: any, n: number) => {
    if (seg.azimuthDegrees != null) azimuths[n] = seg.azimuthDegrees;
    if (seg.stats?.areaMeters2 != null) segmentAreas[n] = seg.stats.areaMeters2;
  });
  const panels: SolarPanel[] = (sp.solarPanels ?? []).map((p: any) => ({
    lat: p.center.latitude, lon: p.center.longitude,
    orientation: p.orientation === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT",
    yearlyEnergyDcKwh: p.yearlyEnergyDcKwh, segmentIndex: p.segmentIndex,
  }));
  const count = panels.length ? applySolarFilters(panels, { propertyType: "commercial", azimuths, segmentAreas }).panels.length : 0;
  row.panels = String(count);
  row.panel_watts = String(sp.panelCapacityWatts || 400);
  row.sunshine_hours = String(Math.round(sp.maxSunshineHoursPerYear || 2000));
}
writeFileSync(CSV, Papa.unparse(data, { columns: fields }) + "\n");
console.log("updated", data.filter((r) => r.panels).length, "rows");
