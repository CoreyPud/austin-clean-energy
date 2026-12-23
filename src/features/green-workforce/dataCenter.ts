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
