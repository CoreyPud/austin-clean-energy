import { DC, CAP_ROWS, CAP_SOURCES, CAP_TOTAL_GW, RATE, RATE_SOURCES, rateRows } from './dataCenter';
import { Tag } from './Tag';

const n = (x: number) => x.toLocaleString('en-US');

// Short pointer for the Demand tab. The full analysis lives on Data Center Careers.
// Pass onOpen to show a button that opens that page; leave it out for text only.
export function DataCenterNote({ onOpen }: { onOpen?: () => void }) {
  const solar = rateRows()[0];
  const batt = rateRows()[2];
  const cleanGW = CAP_ROWS[0].gw + CAP_ROWS[1].gw;
  return (
    <section aria-labelledby="dcn-h" className="dc">
      <h3 id="dcn-h">Data centers are a separate wave of demand</h3>
      <ul className="plain">
        <li>Texas data center plans report about {n(DC.peakConstructionSum)} construction jobs, summed across sites at each site's own peak, and about {n(DC.permanent)} permanent jobs <Tag t="S" src="ercotDataCenter" />. These are developers' plans, not a forecast, and are not counted in the target math on this tab.</li>
        <li>Only about {Math.round(100 * cleanGW / CAP_TOTAL_GW)}% of the planned on-site power equipment is solar or wind <Tag t="D" source={CAP_SOURCES.capacity} detail="Solar plus wind planned capacity divided by all planned on-site generation." />. Building the planned on-site solar would add about {Math.round(solar.longPct! * 100)}% to {Math.round(solar.shortPct! * 100)}% on top of Texas's 2025 pace; batteries would add about {Math.round(batt.longPct! * 100)}% to {Math.round(batt.shortPct! * 100)}% <Tag t="D" source={RATE_SOURCES.seiaSolar} detail="Planned capacity divided over the assumed windows, compared with the published 2025 build pace. Battery pace uses the Modo Energy source on Data Center Careers." />. Windows are assumptions.</li>
        <li>Data centers, the airport, the convention center and transit would draw on the same electricians and construction trades, so they compete with clean energy for workers <Tag t="A" src="mine" />.</li>
      </ul>
      {onOpen && <p><button type="button" className="linklike" onClick={onOpen}>Open Data Center Careers for the numbers, sources and limits</button></p>}
      <p className="muted">Based on the ERCOT Data Center report, Dec 10, 2026; the {RATE.yearsLong}- and {RATE.yearsShort}-year windows run from 2027.</p>
    </section>
  );
}
