import { DC, DC_REPORT, dcDerived, CAP_ROWS, CAP_SOURCES, CAP_TOTAL_GW, EPA_BATTERY_CON_PER_MW, capEstimates, RATE, RATE_SOURCES, rateRows, solarWorkforce } from './dataCenter';
import { Tag } from './Tag';

const n = (x: number) => x.toLocaleString('en-US');
const pct = (x: number, d = 0) => `${(100 * x).toFixed(d)}%`;
const REPORT_DERIVED = 'Calculated from the supplied ERCOT report figures; developer plans, not a forecast or current vacancies.';
const CAP_DERIVED = 'Planned equipment capacity multiplied by the stated national jobs-per-megawatt factor. A rough ceiling, not a forecast or a count of actual jobs.';
const TRADES_SOURCE = {
  label: 'Austin Current, March 23, 2026: Austin construction and skilled-labor shortage',
  url: 'https://austincurrent.org/2026/03/23/austin-construction-abbott-skilledlabor-shortage-employment/',
  note: 'The supplied notes say a summary of the page was read, not every line. The article does not mention data centers; the shared-trades comparison is an interpretation.',
};
const rateSource = (label: string) => label === 'Solar PV' ? RATE_SOURCES.seiaSolar : label === 'Batteries' ? RATE_SOURCES.modo : RATE_SOURCES.wind;

// Standalone data center careers content. It is not part of Clean Energy Careers or its workforce totals.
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
      <h2 id="dc-h">Data center jobs in Texas</h2>
      <p className="lead">
        Developers' own plans for {DC.facilities} planned data centers, from ERCOT's December 2026 report. These are reported plans, not a forecast or a count of current vacancies. Clean-energy-related estimates below are rough scenarios and stay separate from Clean Energy Careers workforce totals.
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
        <p>About <strong>{d.constructionPerPermanent.toFixed(1)}</strong> construction jobs for each permanent one <Tag t="D" src="ercotDataCenter" detail={REPORT_DERIVED} />. The report says "roughly eight."</p>
        <p>The early 2028 construction peak is about <strong>{pct(d.concurrentShareOfTexasConstruction)}</strong> of the {n(DC.txConstructionJobs)} construction jobs Texas had in September 2026 <Tag t="D" src="ercotDataCenter" detail={REPORT_DERIVED} />.</p>
        <p>
          Total data center employment peaks near {n(DC.concurrentAllPeak)} in early 2028 and falls to about {n(DC.concurrentLate2032)} by late 2032 <Tag t="S" src="ercotDataCenter" />, a drop of about {n(d.dropAfterPeak)} <Tag t="D" src="ercotDataCenter" detail={REPORT_DERIVED} />. The report's window ends with facilities that energize by 2032, so later builds are not counted.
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
        That leaves about {n(d.nonLocalConstruction)} construction workers coming from farther away <Tag t="D" src="ercotDataCenter" detail={REPORT_DERIVED} />. At projects over $25 billion, local hiring is under a fifth <Tag t="S" src="ercotDataCenter" />.
      </p>

      <h4>What else the report says about pay and job quality</h4>
      <ul className="plain">
        <li>Texas's data center sales tax exemption requires {DC.taxExemptMinJobs[0]} or {DC.taxExemptMinJobs[1]} qualifying jobs per project, depending on the tier. They must be full-time and permanent, paying at least {DC.taxExemptWagePct}% of the county average weekly wage <Tag t="S" src="ercotDataCenter" />. That is a rule for the tax break, not a pay figure for any actual job.</li>
        <li>The report cites a Virginia review of a typical site: about {n(DC.virginiaPeak)} workers at the build peak and about {DC.virginiaPermanent} full-time workers afterward, roughly half of them contractors <Tag t="S" src="ercotDataCenter" />. That is Virginia, not Texas.</li>
        <li>About {n(DC.txHostingJobs2024)} Texans worked in the broader data processing and hosting industry in mid-2024 <Tag t="S" src="ercotDataCenter" />. {n(DC.permanent)} permanent jobs would be about {d.permanentVsHosting2024.toFixed(1)} times that <Tag t="D" src="ercotDataCenter" detail={REPORT_DERIVED} />, if every plan came true.</li>
      </ul>

      <h4>Which of this is clean energy, and how many jobs might that be?</h4>
      <p className="lead">
        The report does not split jobs by technology, so this is an estimate: the on-site power equipment the developers plan, times published jobs-per-megawatt factors. It is a rough ceiling, not a forecast.
      </p>
      <div className="scroll">
        <table className="wrap">
          <caption className="sr">Planned on-site power equipment at Texas data centers, with estimated construction and operating jobs and existing Texas jobs</caption>
          <thead>
            <tr>
              <th scope="col">Equipment</th>
              <th scope="col">Clean energy?</th>
              <th scope="col">Planned, GW</th>
              <th scope="col">Construction jobs per MW</th>
              <th scope="col">Estimated construction jobs, total</th>
              <th scope="col">Operating jobs per MW</th>
              <th scope="col">Estimated operating jobs, per year</th>
              <th scope="col">Existing Texas jobs</th>
            </tr>
          </thead>
          <tbody>
            {CAP_ROWS.map(r => {
              const e = capEstimates(r);
              const factorSource = r.key === 'battery' ? CAP_SOURCES.nrel : CAP_SOURCES.epa;
              return (
                <tr key={r.key}>
                  <th scope="row">{r.label}</th>
                  <td>{r.cleanNote} <Tag t="A" src="mine" /></td>
                  <td>{r.gw.toFixed(1)} <Tag t="S" source={CAP_SOURCES.capacity} /></td>
                  <td>{r.conPerMW === null ? 'None found' : <>{r.conPerMW} <Tag t={r.key === 'gasE' || r.key === 'battery' ? 'A' : 'S'} src={r.key === 'gasE' ? 'mine' : undefined} source={r.key === 'gasE' ? undefined : factorSource} detail={r.key === 'gasE' ? 'EPA combustion-turbine factor used as a stand-in because no engine factor was found.' : r.key === 'battery' ? 'NREL ratio used instead of the much larger EPA factor; low confidence and not a measure of new-build labor.' : undefined} /></>}<div className="muted">{r.factorNote}</div></td>
                  <td>{e.construction === null ? '—' : <>{n(e.construction)} <Tag t="D" source={factorSource} detail={CAP_DERIVED} /></>}</td>
                  <td>{r.opsPerMW === null ? 'None found' : <>{r.opsPerMW} <Tag t={r.key === 'gasE' ? 'A' : 'S'} src={r.key === 'gasE' ? 'mine' : undefined} source={r.key === 'gasE' ? undefined : CAP_SOURCES.epa} detail={r.key === 'gasE' ? 'EPA combustion-turbine factor used as a stand-in because no engine factor was found.' : undefined} /></>}</td>
                  <td>{e.operations === null ? '—' : <>{n(e.operations)} <Tag t="D" source={CAP_SOURCES.epa} detail={CAP_DERIVED} /></>}</td>
                  <td>{r.existingTx === null ? 'Not found' : <>{n(r.existingTx)} <Tag t="S" source={r.key === 'solar' ? CAP_SOURCES.seia : CAP_SOURCES.comptroller} /></>}<div className="muted">{r.existingNote}</div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted">All on-site generation in the report totals {CAP_TOTAL_GW.toFixed(1)} GW <Tag t="S" source={CAP_SOURCES.capacity} />. Nearly all of it is still to be built: about 86% is in planning, 10% under construction and 3% operating <Tag t="S" source={CAP_SOURCES.capacity} />, so almost all of these jobs would be new.</p>

      <h4>How to read this table</h4>
      <ul className="plain">
        <li>Clean-energy related: solar and wind clearly; batteries only in part. Gas and diesel are not. About {n(Math.round(CAP_ROWS[0].gw + CAP_ROWS[1].gw))} of the {CAP_TOTAL_GW.toFixed(0)} GW is solar and wind (about {Math.round(100 * (CAP_ROWS[0].gw + CAP_ROWS[1].gw) / CAP_TOTAL_GW)}%) <Tag t="D" source={CAP_SOURCES.capacity} detail="Solar plus wind planned capacity divided by all planned on-site generation." />.</li>
        <li>Construction jobs are full-time equivalents over the whole build, which EPA treats as one to three years depending on the technology, not people on site at once. Existing Texas jobs are people employed today, so the two are not like for like.</li>
        <li>The construction totals above compare plans with today's workforce in a misleading way, because today's solar and wind workers will also build much of this. The next section compares build rates instead, which is the better test.</li>
        <li>These factors are far apart from other sources. For batteries, EPA's 2019 construction factor ({EPA_BATTERY_CON_PER_MW} per MW) would give about 4.4 million jobs for batteries alone, several times the report's entire construction count, so it was not used. NREL's 2025 battery figure is used instead, which is a ratio of 2020 national construction jobs to installed megawatts, not a measure of new-build labor, so treat the battery row as low confidence <Tag t="A" src="mine" />.</li>
        <li>Added together, the construction estimates in the table are more than the 598,000 construction jobs the whole report counts. So they cannot all be inside that figure, or the factors run high for this kind of site. The supplied analysis cannot tell which.</li>
      </ul>
      <p className="muted">
        Sources: capacity from <a href={CAP_SOURCES.capacity.url} target="_blank" rel="noreferrer noopener">{CAP_SOURCES.capacity.label}</a>; factors from <a href={CAP_SOURCES.epa.url} target="_blank" rel="noreferrer noopener">{CAP_SOURCES.epa.label}</a> (read through a summarizing tool; the unit label in its table is per GW and in its text per MW, which the supplied analysis treated as the same factor per MW) and <a href={CAP_SOURCES.nrel.url} target="_blank" rel="noreferrer noopener">{CAP_SOURCES.nrel.label}</a>; existing jobs from <a href={CAP_SOURCES.seia.url} target="_blank" rel="noreferrer noopener">{CAP_SOURCES.seia.label}</a> and <a href={CAP_SOURCES.comptroller.url} target="_blank" rel="noreferrer noopener">{CAP_SOURCES.comptroller.label}</a>. The factors are national and not specific to data centers or Texas.
      </p>

      <h4>Is this faster than Texas builds today?</h4>
      <p className="lead">
        Today's solar and wind workers are already building at some yearly pace, so the question is how much faster the plans would need Texas to go. The planned equipment is spread over two windows: 2027 to 2032 ({RATE.yearsLong} years) and 2027 to 2030 ({RATE.yearsShort} years) <Tag t="A" src="mine" />. The report covers facilities energizing by 2032 and says about 84% of 2032 demand is wanted by 2030 <Tag t="S" src="ercotDataCenter" />.
      </p>
      <div className="scroll">
        <table className="wrap">
          <caption className="sr">Planned on-site equipment per year compared with what Texas installed in 2025</caption>
          <thead>
            <tr>
              <th scope="col">Equipment</th>
              <th scope="col">Planned, GW</th>
              <th scope="col">Texas built in 2025, GW</th>
              <th scope="col">Needed per year, {RATE.yearsLong} years</th>
              <th scope="col">Needed per year, {RATE.yearsShort} years</th>
              <th scope="col">Extra on top of 2025 pace</th>
            </tr>
          </thead>
          <tbody>
            {rateRows().map(r => (
              <tr key={r.label}>
                <th scope="row">{r.label}</th>
                <td>{r.gw.toFixed(1)} <Tag t="S" source={CAP_SOURCES.capacity} /></td>
                <td>{r.now === null ? 'Not found' : <>{r.now} <Tag t="S" source={rateSource(r.label)} /></>}</td>
                <td>{r.long.toFixed(1)} GW <Tag t="D" source={CAP_SOURCES.capacity} detail="Planned capacity divided by the assumed six-year window." /></td>
                <td>{r.short.toFixed(1)} GW <Tag t="D" source={CAP_SOURCES.capacity} detail="Planned capacity divided by the assumed four-year window." /></td>
                <td>{r.longPct === null || r.shortPct === null ? '—' : <>+{Math.round(r.longPct * 100)}% to +{Math.round(r.shortPct * 100)}% <Tag t="D" source={rateSource(r.label)} detail="Needed yearly capacity divided by the published 2025 pace. The windows are assumptions." /></>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="plain">
        <li>Solar: the data center plans would add roughly a quarter to a third to Texas's 2025 pace, not a multiple of it. With the about {RATE.ppaSolarGW} GW of off-site solar the report says is contracted, the {RATE.yearsLong}-year pace rises to about {Math.round(solarWorkforce().withPpaPct * 100)}% of today's <Tag t="D" source={RATE_SOURCES.seiaSolar} detail="On-site plus contracted off-site solar, divided over six years and compared with the 2025 pace. Some contracted solar may already be in the normal project pipeline." />. Some of that solar may already be in the normal project pipeline, so it may not be all extra.</li>
        <li>Batteries: this is where the plans outrun today. They would need roughly one and a half to two times the 2025 record pace, held for years. Developers are also filing fewer new battery connection requests than a year ago, so the pace is not assured.</li>
        <li>Wind: no Texas 2025 wind additions figure was found. The whole US added about 8.2 GW in 2025 <Tag t="S" source={RATE_SOURCES.wind} />, so the {(CAP_ROWS[1].gw / RATE.yearsLong).toFixed(1)} to {(CAP_ROWS[1].gw / RATE.yearsShort).toFixed(1)} GW a year the plans need would be a real share of that, but the supplied analysis cannot say how it compares with Texas alone.</li>
      </ul>

      <h4>What that means for workers</h4>
      <ul className="plain">
        <li>Texas counts {n(RATE.solarWorkers)} solar workers <Tag t="S" source={CAP_SOURCES.seia} /> and installed about {RATE.solarNowGW} GW in 2025 <Tag t="S" source={RATE_SOURCES.seiaSolar} />, or about {n(Math.round(solarWorkforce().perGW))} workers for each GW built in a year <Tag t="D" source={CAP_SOURCES.seia} detail="Texas solar worker count divided by 2025 installed GW. The worker count includes rooftop and commercial work, and the figures come from different years." />. That is rough: the worker count includes rooftop and commercial work, and the two figures come from different years.</li>
        <li>At that ratio, the on-site solar plans would need about {n(Math.round(solarWorkforce().extraLong))} more solar workers a year for {RATE.yearsLong} years, or about {n(Math.round(solarWorkforce().extraShort))} a year for {RATE.yearsShort} years <Tag t="D" source={CAP_SOURCES.seia} detail="Observed workers per GW multiplied by planned solar GW and divided by each assumed window." />. That is a gain of roughly a quarter to a third on today's workforce, much of it fillable by existing crews if work is steady.</li>
        <li>The EPA factor used above would imply about {n(Math.round(solarWorkforce().epaAtToday))} full-time-equivalent jobs a year at today's solar pace, about {Math.round(solarWorkforce().epaRatio)} times the {n(RATE.solarWorkers)} workers actually counted <Tag t="D" source={CAP_SOURCES.epa} detail="EPA construction factor applied to Texas's 2025 solar pace, compared with the reported Texas solar workforce." />. So the earlier solar construction estimate (about 168,000) is probably too high, and this rate-based figure, about {n(Math.round(solarWorkforce().totalObserved))} worker-years in total, is the better one <Tag t="A" src="mine" />.</li>
      </ul>
      <p className="muted">
        What this does not tell you: Texas storage and wind worker counts, so no jobs estimate for those; whether on-site solar would be built by the same crews that build grid solar; how much of the plan will be built; and the exact window. If the whole plan were built in two years instead, the extra workers would be several times larger.
      </p>
      <p className="muted">
        Sources: Texas 2025 solar from <a href={RATE_SOURCES.seiaSolar.url} target="_blank" rel="noreferrer noopener">{RATE_SOURCES.seiaSolar.label}</a>; batteries from <a href={RATE_SOURCES.modo.url} target="_blank" rel="noreferrer noopener">{RATE_SOURCES.modo.label}</a> (6 GW of grid-scale batteries began operating in ERCOT in 2025, which excludes batteries behind a data center's meter); US wind from <a href={RATE_SOURCES.wind.url} target="_blank" rel="noreferrer noopener">{RATE_SOURCES.wind.label}</a>.
      </p>

      <h4>Other big projects compete for the same trades</h4>
      <ul className="plain">
        <li>Austin Current reports three large city projects drawing on the same skilled trades: a $5 billion airport expansion, a $1.6 billion convention center overhaul and a $7.1 billion transit program <Tag t="S" source={TRADES_SOURCE} />. Electricians, plumbers, carpenters, HVAC workers, welders and pipe fitters are the trades it names.</li>
        <li>A 2023 CivicSol report, as cited there, says Austin would need more than 10,000 new skilled workers every year through 2040 <Tag t="S" source={TRADES_SOURCE} />. A local contractor says one qualified hire can take 30 to 90 days <Tag t="S" source={TRADES_SOURCE} />, and an industry group says homeowners wait weeks for service while big projects absorb crews <Tag t="S" source={TRADES_SOURCE} />.</li>
        <li>That article does not mention data centers. The overlap with data center, solar and storage work is the supplied analysis's reading, since all of them draw on electricians and construction labor <Tag t="A" src="mine" />. It means the extra workers above are not free: they would be pulled from the same limited pool, which pushes wages up and slows other work.</li>
        <li>For the program, that points to training for the shared trades, such as electrical and construction apprenticeships, so graduates can move between clean energy, data center and public projects as work shifts <Tag t="A" src="mine" />.</li>
      </ul>
      <p className="muted">Source: <a href={TRADES_SOURCE.url} target="_blank" rel="noreferrer noopener">Austin Current, March 23, 2026</a>. The supplied notes say a summary of the page was read, not every line.</p>

      <h4>What this might mean for our program</h4>
      <ul className="plain">
        <li>The biggest wave is construction, mostly in the trades, and most of it is expected to draw people from outside the local area. Whether graduates get those jobs depends on local hiring commitments that have not been seen <Tag t="A" src="mine" />.</li>
        <li>The jobs peak in early 2028 and fall afterward, so skills that carry over to solar, storage and grid work look safer than a data-center-only path <Tag t="A" src="mine" />.</li>
        <li>Permanent jobs are few, so the program should not promise participants a data center career <Tag t="A" src="mine" />.</li>
      </ul>

      <h4>What this does not tell you</h4>
      <ul className="plain">
        <li>It is not a forecast. {DC_REPORT.note}</li>
        <li>It has no breakdown by occupation, wage or hours, so it cannot say how many electrician, solar or battery jobs there would be.</li>
        <li>It is not specific to Austin or Travis County. The West Load Zone has the most requested demand, 41%.</li>
        <li>Figures are as the report states them. The supplied analysis did not check them against another source.</li>
      </ul>
      <p className="muted">
        Source: <a href={DC_REPORT.url} target="_blank" rel="noreferrer noopener">{DC_REPORT.label}</a>. {DC_REPORT.pages}.
      </p>
    </section>
  );
}
