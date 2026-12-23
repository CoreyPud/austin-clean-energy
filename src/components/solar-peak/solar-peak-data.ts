// Data, settings and source notes for the "Austin Solar in 15 Minutes" page.
// Tags: sourced = published by the named source; derived = calculated here; assumption = this page's choice.

export type PathKey = "goal" | "stretch" | "roofs";
export type DayKey = "spring" | "summer";
export type Tag = "sourced" | "derived" | "assumption";

// Estimated Austin demand in MW, 96 quarter hours (derived; see SOURCES).
// Sunday, March 29, 2026
export const SPRING_DEMAND: number[] = [
  1276, 1260, 1244, 1230, 1214, 1202, 1195, 1187, 1192, 1183, 1175, 1172,
  1157, 1148, 1143, 1137, 1127, 1124, 1122, 1122, 1131, 1135, 1143, 1154,
  1173, 1191, 1204, 1224, 1251, 1262, 1263, 1264, 1265, 1273, 1279, 1289,
  1304, 1316, 1325, 1334, 1343, 1353, 1361, 1370, 1382, 1391, 1399, 1406,
  1414, 1422, 1430, 1439, 1448, 1458, 1465, 1475, 1484, 1492, 1500, 1507,
  1513, 1521, 1532, 1544, 1555, 1567, 1577, 1586, 1598, 1612, 1625, 1630,
  1614, 1615, 1620, 1627, 1628, 1633, 1642, 1652, 1674, 1688, 1693, 1683,
  1673, 1658, 1630, 1590, 1541, 1499, 1457, 1414, 1366, 1331, 1305, 1281,
];
// Wednesday, July 22, 2026
export const SUMMER_DEMAND: number[] = [
  1890, 1857, 1823, 1791, 1752, 1725, 1703, 1687, 1671, 1658, 1642, 1630,
  1614, 1603, 1594, 1588, 1585, 1577, 1578, 1576, 1572, 1576, 1587, 1605,
  1668, 1703, 1719, 1733, 1727, 1725, 1722, 1735, 1768, 1795, 1825, 1862,
  1904, 1945, 1989, 2032, 2079, 2128, 2179, 2234, 2296, 2352, 2403, 2449,
  2499, 2543, 2580, 2616, 2642, 2672, 2695, 2723, 2748, 2769, 2792, 2816,
  2849, 2875, 2891, 2901, 2899, 2905, 2907, 2911, 2913, 2922, 2927, 2919,
  2897, 2880, 2862, 2836, 2811, 2781, 2759, 2736, 2715, 2701, 2692, 2679,
  2672, 2645, 2610, 2559, 2509, 2455, 2395, 2329, 2257, 2198, 2147, 2099,
];

export const SPRING_LOW = 1343; // lowest 10am-3pm value in SPRING_DEMAND (derived)
export const DEFAULT_LOW = 1340; // slider start
export const LOW_RANGE = { min: 900, max: 1900, step: 10 };

export const YEARS: number[] = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035];
export const DEMAND_GROWTH = 0.015; // per year (assumption)
export const SOLAR_FY2025_MW = 189; // installed local solar (sourced)
export const SOLAR_2027_GOAL_MW = 205; // sourced
export const SOLAR_2035_GOAL_MW = 405; // sourced
export const BATTERIES_APPROVED_MW = 140; // 100 utility-scale + 40 distributed (sourced)
export const BATTERY_ROUND_TRIP = 0.85; // assumption
export const DISCHARGE_HOURS = { start: 18, end: 22 }; // assumption

export const PATHS: Record<PathKey, { name: string; button: string; legend: string; column: string; end: number; color: string }> = {
  goal: { name: "Austin Energy goal", button: "Goal: 405 MW", legend: "Austin Energy goal (405 MW)", column: "Goal", end: 405, color: "var(--sp-sun)" },
  stretch: { name: "Stretch", button: "Stretch: 600 MW", legend: "Stretch (600 MW)", column: "Stretch", end: 600, color: "var(--sp-dem)" },
  roofs: { name: "Every suitable roof", button: "Every roof: 2,400 MW", legend: "Every suitable roof (2,400 MW)", column: "Every roof", end: 2400, color: "var(--sp-over)" },
};
export const PATH_KEYS: PathKey[] = ["goal", "stretch", "roofs"];

export const DAYS: Record<DayKey, { name: string; button: string; words: string; doy: number; noon: number; frac: number }> = {
  spring: { name: "Sunny, low-demand spring day", button: "Low-demand spring", words: "sunny, low-demand spring day", doy: 105, noon: 13.52, frac: 0.8 },
  summer: { name: "Hottest summer day", button: "Hottest summer", words: "hottest summer day", doy: 227, noon: 13.6, frac: 0.78 },
};
export const DAY_KEYS: DayKey[] = ["spring", "summer"];

export type Segment = string | { label: string; url: string };
export interface Note { tag: Tag; parts: Segment[] }

export const SOURCES: Note[] = [
  { tag: "sourced", parts: ["Local solar installed: 189 MW at the end of FY2025; goals of 205 MW by 2027 and 405 MW by 2035. ", { label: "Goals, Austin Energy", url: "https://services.austintexas.gov/edims/document.cfm?id=444662" }, "; ", { label: "installed MW, meeting archive copy", url: "https://bandc.crccheck.com/electric-utility-commission/465426-item-11-staff-briefing-austin-energys-resource-generation-and-climate-protection-plan-to-2035/" }] },
  { tag: "sourced", parts: ["Record year for new local solar, 18.8 MW (FY2025). Batteries approved: 100 MW utility-scale and 40 MW distributed. ", { label: "Austin Energy 2035 plan update", url: "https://services.austintexas.gov/edims/document.cfm?id=473102" }] },
  { tag: "sourced", parts: ["Rooftop potential of about 2,400 MW, half of a 2019 Google estimate. ", { label: "Commission working group, 2024", url: "https://services.austintexas.gov/edims/document.cfm?id=423164" }] },
  { tag: "derived", parts: ["Demand in 15-minute steps: ERCOT's 2026 ", { label: "load profiles", url: "https://www.ercot.com/mktinfo/loadprofile/alp" }, " for homes and businesses in the South Central weather zone, sized to Austin Energy's FY2025 sales of 14.5 million MWh (", { label: "annual report", url: "https://austinenergy.com/-/media/Project/Websites/AustinEnergy/About/PDFs/2025_Annual-Report.pdf" }, "). The spring day is Sunday, March 29; the summer day is July 22."] },
  { tag: "derived", parts: ["Check: the estimate's summer peak is 2,927 MW; Austin Energy reported 2,938 MW for FY2025. The estimate was not adjusted to hit it."] },
  { tag: "assumption", parts: ["Half of homes follow the electric-heat profile. Business mix 40/35/15/10 (high, medium, low load factor, small). Large industry runs flat. Line losses 4%. The nine months in the file hold about 75% to 79% of yearly use. Demand grows 1.5% a year."] },
  { tag: "derived", parts: ["Changing those assumptions one at a time put the lowest spring midday between about 1,290 and 1,370 MW."] },
  { tag: "assumption", parts: ["A clear day. Solar peaks at 80% of installed MW in spring and 78% in summer. Buildout rises in a straight line."] },
  { tag: "assumption", parts: ["Batteries return 85% of what they store, spread from 6 to 10 pm."] },
];

export const LIMITS: { before: Segment[]; tag?: Tag; after?: Segment[] }[] = [
  { before: ["Actual Austin Energy 15-minute demand. A year of it from the utility would replace this estimate. The ERCOT file also has no May, and it ends October 31."] },
  { before: ["The tightest day. Against every day in the estimate, assuming each was clear, October 18 leaves the least room: about 1,700 MW of local solar today, a little less than the spring day shown."] },
  { before: ["Which circuits are full, or what fixing them costs."] },
  { before: ["Cloud swings, voltage or protection problems."] },
  { before: ["Utility-scale solar bought from outside Austin. That is a question of market price, not of room on local lines. ERCOT solar earned $21 per MWh in 2025 against a $37 average"], tag: "sourced", after: [" (", { label: "market monitor", url: "https://www.potomaceconomics.com/wp-content/uploads/2026/06/2025-State-of-the-Market-Report-for-ERCOT.pdf" }, ")."] },
];

export const CIRCUIT_STUDY_URL = "https://services.austintexas.gov/edims/document.cfm?id=455507";
