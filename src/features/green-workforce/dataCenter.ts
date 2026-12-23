// Data center jobs, from ERCOT's Data Center State and Community Impact Report (Dec 10, 2026).
// Tags: S = the report states it, D = calculated here from those figures, A = my reading.
// Every figure is a developer's own projection from ERCOT's request for information (RFI), not a forecast.
export const DC_REPORT = {
  label: 'ERCOT, Data Center State and Community Impact Report, Dec 10, 2026',
  url: 'https://www.ercot.com/files/docs/2026/12/10/ERCOT-Data-Center-State-and-Community-Impact-Report-2026-.pdf',
  pages: 'Executive Summary p. 10; Section E, pp. 100 to 108 (printed page numbers)',
  note: 'Based on 429 facilities of 25 MW or more that asked to connect to the ERCOT grid, representing 177.4 GW requested. The report says its figures are what respondents reported and are not a forecast, that not every facility will be built or energized on schedule, and that many respondents answered N/A on some topics.',
};

export const DC = {
  facilities: 429,
  peakConstructionSum: 598_000, // sum of each site's own peak; sites peak at different times
  permanent: 74_000,
  concurrentConstructionPeak: 418_000, // early 2028, upper bound
  concurrentAllPeak: 450_000, // early 2028
  concurrentLate2032: 84_000,
  txConstructionJobs: 924_000, // Texas construction jobs, Sept 2026, as cited in the report
  txHostingJobs2024: 48_000, // Texas data processing and hosting industry, mid-2024, as cited in the report
  localConstructionShare: 0.33,
  localPermanentShare: 0.41,
  localConstructionJobs: 195_000,
  localPermanentJobs: 31_000,
  smallProjectLocalShare: 0.63, // projects under $0.5B
  smallProjectCapitalB: 0.5,
  largeProjectLocalShareUnder: 0.2, // projects over $25B: "under a fifth"
  bigProjectLocalShare: 0.18, // projects over $50B
  constructionPerMW: 3.4,
  permanentPerMW: 0.42,
  taxExemptMinJobs: [20, 40] as const,
  taxExemptWagePct: 120,
  virginiaPeak: 1500,
  virginiaPermanent: 50,
};

export function dcDerived() {
  return {
    constructionPerPermanent: DC.peakConstructionSum / DC.permanent,
    concurrentShareOfTexasConstruction: DC.concurrentConstructionPeak / DC.txConstructionJobs,
    permanentVsHosting2024: DC.permanent / DC.txHostingJobs2024,
    nonLocalConstruction: DC.peakConstructionSum - DC.localConstructionJobs,
    dropAfterPeak: DC.concurrentAllPeak - DC.concurrentLate2032,
  };
}

// ---------------------------------------------------------------------------------------------
// Clean-energy related capacity and a rough jobs ceiling.
// Capacity: ERCOT report Figure B.3.3, on-site generation nameplate, GW (printed p. 38).
// Factors: US EPA, Methodology for Power Sector-Specific Employment Analysis (2023), Table 8, 2019 factors.
//   Construction = full-time-equivalent jobs per MW of NEW capacity, treated by EPA as a total over the build.
//   Operations   = full-time-equivalent jobs per MW of existing capacity, per year.
// NREL's state projection page gives a different kind of number (see NREL below).
// ---------------------------------------------------------------------------------------------
export type CapRow = {
  key: string;
  label: string;
  cleanNote: string;
  gw: number;
  conPerMW: number | null; // EPA construction FTE per MW new capacity
  opsPerMW: number | null; // EPA operations FTE per MW-yr
  factorNote: string;
  existingTx: number | null;
  existingNote: string;
};

export const CAP_ROWS: CapRow[] = [
  { key: 'solar', label: 'Solar PV', cleanNote: 'Yes', gw: 15.9, conPerMW: 10.559, opsPerMW: 0.2859,
    factorNote: 'EPA Table 8', existingTx: 12_820, existingNote: 'Texas solar jobs, SEIA state page updated Dec 2026 (all solar work, not only utility-scale)' },
  { key: 'wind', label: 'Wind', cleanNote: 'Yes', gw: 6.5, conPerMW: 9.96, opsPerMW: 0.2128,
    factorNote: 'EPA Table 8', existingTx: 26_135, existingNote: 'Texas wind-related power generation jobs in 2022, DOE USEER as cited by the Texas Comptroller' },
  { key: 'battery', label: 'Batteries', cleanNote: 'Partly: about 64% (32.5 GW) sit at sites with diesel or gas for site power management; the other 36% (about 18.3 GW) are at renewable or battery-only sites', gw: 50.8,
    conPerMW: 6.1, opsPerMW: null,
    factorNote: 'NREL 2025 construction jobs per MW, not EPA (see notes). EPA gives no operations factor for batteries', existingTx: null, existingNote: 'Not found for Texas' },
  { key: 'gasT', label: 'Natural gas turbines', cleanNote: 'No', gw: 23.9, conPerMW: 3.808, opsPerMW: 0.1093,
    factorNote: 'EPA Table 8, combustion turbine', existingTx: null, existingNote: 'Not found by technology' },
  { key: 'gasE', label: 'Natural gas engines', cleanNote: 'No', gw: 15.2, conPerMW: 3.808, opsPerMW: 0.1093,
    factorNote: 'Assumption: EPA combustion-turbine factor used as a stand-in; EPA has no engine factor', existingTx: null, existingNote: 'Not found by technology' },
  { key: 'diesel', label: 'Diesel generators', cleanNote: 'No (all backup)', gw: 71.4, conPerMW: null, opsPerMW: null,
    factorNote: 'No factor found', existingTx: null, existingNote: 'Not found' },
];

export const CAP_TOTAL_GW = 185.0; // all on-site generation, Figure B.3.3
export const EPA_BATTERY_CON_PER_MW = 87.239; // EPA 2019 battery construction factor, shown only to explain why it is not used

export function capEstimates(r: CapRow) {
  const mw = r.gw * 1000;
  return {
    construction: r.conPerMW === null ? null : Math.round(mw * r.conPerMW),
    operations: r.opsPerMW === null ? null : Math.round(mw * r.opsPerMW),
  };
}

export const CAP_SOURCES = {
  capacity: { label: 'ERCOT report, Figure B.3.3 (printed p. 38) and Section B.5 (battery pairing, printed p. 45)', url: DC_REPORT_URL() },
  epa: { label: 'US EPA, Methodology for Power Sector-Specific Employment Analysis (2023), Table 8', url: 'https://www.epa.gov/system/files/documents/2023-04/U.S.%20EPA%20Methodology%20for%20Power%20Sector-Specific%20Employment%20Analysis_.pdf' },
  nrel: { label: 'NREL, State Clean Energy Employment Projection Support', url: 'https://www.nrel.gov/state-local-tribal/state-employment-projection-support' },
  seia: { label: 'SEIA, Texas state overview', url: 'https://seia.org/texas' },
  comptroller: { label: 'Texas Comptroller, wind energy in Texas (USEER 2022 figure)', url: 'https://comptroller.texas.gov/economy/economic-data/energy/2023/wind.php' },
};
function DC_REPORT_URL() { return 'https://www.ercot.com/files/docs/2026/12/10/ERCOT-Data-Center-State-and-Community-Impact-Report-2026-.pdf'; }

// ---------------------------------------------------------------------------------------------
// Build-rate comparison: what Texas builds per year now versus what the planned on-site equipment needs.
// Today's solar: SEIA / Wood Mackenzie, Texas installed about 11 GW in 2025 (DC basis as published).
// Today's batteries: Modo Energy, 6 GW of grid-scale batteries began operating in ERCOT in 2025.
// Today's wind: no Texas 2025 additions figure found. US total 8.2 GW in 2025 (Wood Mackenzie, via Electrek).
// Windows are Assumptions: the report covers facilities energizing by 2032 and says 84% of demand is wanted by 2030.
// ---------------------------------------------------------------------------------------------
export const RATE = {
  solarNowGW: 11,
  batteryNowGW: 6,
  windNowGW: null as number | null,
  yearsLong: 6,  // 2027 to 2032 (Assumption)
  yearsShort: 4, // 2027 to 2030 (Assumption)
  solarWorkers: 12_820, // SEIA Texas, all solar jobs
  ppaSolarGW: 5.5,      // off-site contracted solar, report
};
export function rateRows() {
  const g = (k: string) => CAP_ROWS.find(r => r.key === k)!.gw;
  const mk = (label: string, gw: number, now: number | null) => ({
    label, gw, now,
    long: gw / RATE.yearsLong, short: gw / RATE.yearsShort,
    longPct: now ? (gw / RATE.yearsLong) / now : null,
    shortPct: now ? (gw / RATE.yearsShort) / now : null,
  });
  return [mk('Solar PV', g('solar'), RATE.solarNowGW), mk('Wind', g('wind'), RATE.windNowGW), mk('Batteries', g('battery'), RATE.batteryNowGW)];
}
export function solarWorkforce() {
  const perGW = RATE.solarWorkers / RATE.solarNowGW;
  const gw = CAP_ROWS.find(r => r.key === 'solar')!.gw;
  const epaAtToday = RATE.solarNowGW * 1000 * 10.559;
  return {
    perGW,
    extraLong: perGW * gw / RATE.yearsLong,
    extraShort: perGW * gw / RATE.yearsShort,
    totalObserved: perGW * gw,
    epaAtToday,
    epaRatio: epaAtToday / RATE.solarWorkers,
    withPpaPct: ((gw + RATE.ppaSolarGW) / RATE.yearsLong) / RATE.solarNowGW,
  };
}
export const RATE_SOURCES = {
  seiaSolar: { label: 'SEIA and Wood Mackenzie, 2025 Year in Review', url: 'https://seia.org/news/report-u-s-adds-43-gw-of-new-solar-capacity-in-2025/' },
  modo: { label: 'Modo Energy, ERCOT Annual Buildout Report 2025', url: 'https://modoenergy.com/research/ercot-battery-buildout-2025-annual-report' },
  wind: { label: 'Wood Mackenzie US wind monitor, via Electrek', url: 'https://electrek.co/?p=464366' },
};
