import { DC, DC_REPORT, dcDerived } from './dataCenter';
import { Tag } from './Tag';

const n = (x: number) => x.toLocaleString('en-US');
const pct = (x: number, d = 0) => `${(100 * x).toFixed(d)}%`;

// Data center jobs, a separate section of the Demand tab. Not included in the 570 target math above it.
export function DataCenterJobs() {
  const d = dcDerived();
  const max = DC.peakConstructionSum;
  const bars: { label: string; v: number; note: string; tag: 'S' }[] = [
    { label: 'Construction jobs, each site at its own peak, added up', v: DC.peakConstructionSum, note: 'Not all on site at once.', tag: 'S' },
    { label: 'Construction jobs on site at the same time, at the early 2028 peak', v: DC.concurrentConstructionPeak, note: 'An upper bound: assumes every project runs on schedule.', tag: 'S' },
    { label: 'Permanent jobs once built', v: DC.permanent, note: 'Texas does not count data center jobs separately.', tag: 'S' },
  ];
  const local: { label: string; v: number; jobs?: number }[] = [
    { label: 'Permanent staff', v: DC.localPermanentShare, jobs: DC.localPermanentJobs },
    { label: 'Construction, all projects', v: DC.localConstructionShare, jobs: DC.localConstructionJobs },
    { label: `Construction, projects under $${DC.smallProjectCapitalB} billion`, v: DC.smallProjectLocalShare },
    { label: 'Construction, projects over $50 billion', v: DC.bigProjectLocalShare },
  ];
  return (
    <section aria-labelledby="dc-h" className="dc">
      <h3 id="dc-h">Data center jobs in Texas</h3>
      <p className="lead">
        A different kind of number from the openings above: developers' own plans for {DC.facilities} planned data centers, from ERCOT's December 2026 report. A plan, not a forecast, and not counted in the 570 target math above.
      </p>

      <ul className="bars">
        {bars.map(b => (
          <li key={b.label}>
            <div className="bar-label"><strong>{b.label}</strong> <span>{n(b.v)} <Tag t={b.tag} src="ercotDataCenter" detail={b.note} /></span></div>
            <div className="bar-track" aria-hidden="true"><div className="bar-fill" style={{ width: `${(100 * b.v) / max}%` }} /></div>
            <div className="muted">{b.note}</div>
          </li>
        ))}
      </ul>

      <div className="callout">
        <p>About <strong>{d.constructionPerPermanent.toFixed(1)}</strong> construction jobs for each permanent one <Tag t="D" src="ercotDataCenter" detail="Calculated from the supplied ERCOT report figures; developer plans, not a forecast or current vacancies." />. The report says "roughly eight."</p>
        <p>The early 2028 construction peak is about <strong>{pct(d.concurrentShareOfTexasConstruction)}</strong> of the {n(DC.txConstructionJobs)} construction jobs Texas had in September 2026 <Tag t="D" src="ercotDataCenter" detail="Calculated from the supplied ERCOT report figures; developer plans, not a forecast or current vacancies." />.</p>
        <p>
          Total data center employment peaks near {n(DC.concurrentAllPeak)} in early 2028 and falls to about {n(DC.concurrentLate2032)} by late 2032 <Tag t="S" src="ercotDataCenter" />, a drop of about {n(d.dropAfterPeak)} <Tag t="D" src="ercotDataCenter" detail="Calculated from the supplied ERCOT report figures; developer plans, not a forecast or current vacancies." />. The report's window ends with facilities that energize by 2032, so later builds are not counted.
        </p>
      </div>

      <h4>How much would go to people who live nearby?</h4>
      <p className="muted">Share of workers expected to live within 30 miles of the site <Tag t="S" src="ercotDataCenter" />.</p>
      <ul className="bars">
        {local.map(l => (
          <li key={l.label}>
            <div className="bar-label"><strong>{l.label}</strong> <span>{pct(l.v)}{l.jobs ? ` (about ${n(l.jobs)} jobs)` : ''} <Tag t="S" src="ercotDataCenter" /></span></div>
            <div className="bar-track" aria-hidden="true"><div className="bar-fill" style={{ width: `${100 * l.v}%` }} /></div>
          </li>
        ))}
      </ul>
      <p>
        That leaves about {n(d.nonLocalConstruction)} construction workers coming from farther away <Tag t="D" src="ercotDataCenter" detail="Calculated from the supplied ERCOT report figures; developer plans, not a forecast or current vacancies." />. At projects over $25 billion, local hiring is under a fifth <Tag t="S" src="ercotDataCenter" />.
      </p>

      <h4>What else the report says about pay and job quality</h4>
      <ul className="plain">
        <li>Texas's data center sales tax exemption requires {DC.taxExemptMinJobs[0]} or {DC.taxExemptMinJobs[1]} qualifying jobs per project, depending on the tier. They must be full-time and permanent, paying at least {DC.taxExemptWagePct}% of the county average weekly wage <Tag t="S" src="ercotDataCenter" />. That is a rule for the tax break, not a pay figure for any actual job.</li>
        <li>The report cites a Virginia review of a typical site: about {n(DC.virginiaPeak)} workers at the build peak and about {DC.virginiaPermanent} full-time workers afterward, roughly half of them contractors <Tag t="S" src="ercotDataCenter" />. That is Virginia, not Texas.</li>
        <li>About {n(DC.txHostingJobs2024)} Texans worked in the broader data processing and hosting industry in mid-2024 <Tag t="S" src="ercotDataCenter" />. {n(DC.permanent)} permanent jobs would be about {d.permanentVsHosting2024.toFixed(1)} times that <Tag t="D" src="ercotDataCenter" detail="Calculated from the supplied ERCOT report figures; developer plans, not a forecast or current vacancies." />, if every plan came true.</li>
      </ul>

      <h4>What this might mean for our program</h4>
      <ul className="plain">
        <li>The biggest wave is construction, mostly in the trades, and most of it is expected to draw people from outside the local area. Whether our graduates get those jobs depends on local hiring commitments we have not seen <Tag t="A" src="mine" />.</li>
        <li>The jobs peak in early 2028 and fall afterward, so skills that carry over to solar, storage and grid work look safer than a data-center-only path <Tag t="A" src="mine" />.</li>
        <li>Permanent jobs are few, so we should not promise participants a data center career <Tag t="A" src="mine" />.</li>
      </ul>

      <h4>What this does not tell you</h4>
      <ul className="plain">
        <li>It is not a forecast. {DC_REPORT.note}</li>
        <li>It has no breakdown by occupation, wage or hours, so it cannot say how many electrician, solar or battery jobs there would be.</li>
        <li>It is not specific to Austin or Travis County. The West Load Zone has the most requested demand, 41%.</li>
        <li>Figures are as the report states them. I did not check them against another source.</li>
      </ul>
      <p className="muted">
        Source: <a href={DC_REPORT.url} target="_blank" rel="noreferrer noopener">{DC_REPORT.label}</a>. {DC_REPORT.pages}.
      </p>
    </section>
  );
}
