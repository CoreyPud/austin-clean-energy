import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { siteAuditStats, auditRoofKw, parkingCanopyKw, openLandKw, layoutSizes, facilityBattery, DEFAULT_FILTERS, GROUPS, facilityStats, filterFacilities, filtersFromParams, filtersToParams, isRoofConfirmed, parseFacilities } from "./data";

const csv = `name,department,group,district,address,lat,lon,location_method,matched_address,solar_status,google_max_kw,roof_sqft,building_distance_ft,imagery,imagery_quality,panels,panel_watts,sunshine_hours
City Hall,Austin Facilities Management,Austin Facilities Management,9,301 W 2nd St,30.26,-97.74,city,301 W 2ND ST,ok,620,43000,90,2023-12,HIGH,1000,400,1740
Substation,Austin Energy,Austin Energy,3,900 Cardinal Ln,30.2,-97.7,city,900 CARDINAL LN,ok,1300,73000,360,2023-12,HIGH,3000,400,1740
Rose Garden,Austin Parks & Recreation,Austin Parks & Recreation,8,2200 Barton Springs Rd,30.2,-97.7,census,2200 BARTON SPRINGS RD,ok,60,5000,20,2023-12,HIGH,125,400,1740
Fire Station #29,Austin Fire Department,Public Safety,8,3704 Davis Ln,,,none,,not_located,,,,,,,,,`;

describe("city property solar screening", () => {
  const list = parseFacilities(csv);

  it("counts a roof only when Google's building is within 164 ft of a City address point", () => {
    assert.deepEqual(list.map(isRoofConfirmed), [true, false, false, false]);
  });

  it("totals the initial layout of confirmed roofs only and never treats missing solar as zero", () => {
    const s = facilityStats(list);
    assert.equal(s.count, 4);
    assert.equal(s.mapped, 3);
    assert.equal(s.confirmedCount, 1);
    assert.equal(s.solarMw, 0.24); // initial layout: 60% of the 400 kW roof maximum
    assert.equal(list[3].solarKw, null);
  });

  it("shows the roof maximum and the 60% Standard Offer size the full layout opens at", () => {
    const z = layoutSizes(126, 400, 1733);
    assert.equal(z.maxKw, 50.4);
    assert.equal(z.startKw, 30.2);
    assert.equal(z.startBasis, "standard-offer");
    assert.equal(layoutSizes(0, 400, 1733).maxKw, 0);
  });

  it("sizes a battery at half the initial solar layout for 2 hours by default, as on the DER planning map", () => {
    assert.deepEqual(facilityBattery(list[0], DEFAULT_FILTERS.ratio, DEFAULT_FILTERS.hours), { kw: 120, kwh: 240 });
    assert.deepEqual(facilityBattery(list[0], 1, 4), { kw: 240, kwh: 960 });
    assert.equal(facilityBattery(list[3], 0.5, 2), null);
    const s = facilityStats(list);
    assert.equal(s.batteryMw, 0.12);
    assert.equal(s.batteryMwh, 0.24);
  });

  it("sizes parking canopies at 40% of the lot and 17 W per sq ft, and open land at 2.1 acres per MW", () => {
    assert.equal(parkingCanopyKw(10000), 68);
    assert.equal(openLandKw(43560 * 2.1), 1000);
  });

  it("audits every City-owned roof on a confirmed site, keeps open land out of the total and falls back to one confirmed building", () => {
    const site = parseFacilities(`name,department,group,district,address,lat,lon,location_method,matched_address,solar_status,google_max_kw,roof_sqft,building_distance_ft,imagery,imagery_quality,panels,panel_watts,sunshine_hours,site_basis,site_buildings,site_roof_sqft,site_panels,parking_sqft,open_land_sqft,counted_under
Service Center,Fleet,Austin Fleet Mobility Services,2,1 Yard Rd,30.2,-97.7,city,1 YARD RD,ok,300,20000,50,2023-12,HIGH,500,400,1740,city,3,90000,2500,100000,91476,
Annex,Fleet,Austin Fleet Mobility Services,2,1 Yard Rd,30.2,-97.7,city,1 YARD RD,ok,300,20000,50,2023-12,HIGH,500,400,1740,city,0,0,0,0,0,Service Center
Leased Office,AFM,Austin Facilities Management,9,2 Main St,30.2,-97.7,city,2 MAIN ST,ok,300,20000,50,2023-12,HIGH,500,400,1740,,,,,,,
Far Roof,AFM,Austin Facilities Management,9,3 Main St,30.2,-97.7,city,3 MAIN ST,ok,300,20000,400,2023-12,HIGH,500,400,1740,,,,,,,`);
    assert.deepEqual(site.map(auditRoofKw), [1000, 0, 200, 0]);
    const a = siteAuditStats(site);
    assert.equal(a.audited, 1);
    assert.equal(a.singleBuilding, 2);
    assert.equal(a.roofMw, 1.2);
    assert.equal(a.parkingMw, 0.68);
    assert.equal(a.totalMw, 1.88);
    assert.equal(a.openLandMw, 1);
  });

  it("sizes the whole-site battery from roofs plus parking, excludes open land, and follows sizing controls", () => {
    const site = { ...list[0], siteBasis: "city", siteRoofKw: 1000, parkingKw: 1000, openLandKw: 5000 } as typeof list[number];
    const a = siteAuditStats([site]);
    assert.equal(a.batteryMw, 1);
    assert.equal(a.batteryMwh, 2);
    const adjusted = siteAuditStats([site], 0.75, 4);
    assert.equal(adjusted.batteryMw, 1.5);
    assert.equal(adjusted.batteryMwh, 6);
    assert.equal(siteAuditStats([]).batteryMw, 0);
    assert.deepEqual(facilityBattery(site, 0.5, 2), { kw: 120, kwh: 240 });
  });

  it("filters by search, department, district, size and confirmation", () => {
    assert.deepEqual(filterFacilities(list, { ...DEFAULT_FILTERS, q: "fire" }).map((s) => s.name), ["Fire Station #29"]);
    assert.equal(filterFacilities(list, { ...DEFAULT_FILTERS, group: "Public Safety" }).length, 1);
    assert.equal(filterFacilities(list, { ...DEFAULT_FILTERS, district: "8" }).length, 2);
    assert.deepEqual(filterFacilities(list, { ...DEFAULT_FILTERS, minKw: 100 }).map((s) => s.name), ["City Hall", "Substation"]);
    assert.deepEqual(filterFacilities(list, { ...DEFAULT_FILTERS, confirmedOnly: true }).map((s) => s.name), ["City Hall"]);
  });

  it("round-trips filters through the URL", () => {
    const f = { q: "pool", group: "Austin Water", district: "ETJ", minKw: 250, confirmedOnly: true, ratio: 0.75, hours: 4 };
    assert.deepEqual(filtersFromParams(filtersToParams(f)), f);
    assert.equal(filtersToParams(DEFAULT_FILTERS).toString(), "");
  });

  it("keeps all 222 supplied properties with known department groups", () => {
    const all = parseFacilities(readFileSync("public/data/city-facilities-2026.csv", "utf8"));
    assert.equal(all.length, 222);
    assert.ok(all.every((s) => (GROUPS as readonly string[]).includes(s.group)));
    assert.equal(all.filter((s) => s.lat == null).length, 3);
  });
});
