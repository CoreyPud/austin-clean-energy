import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ReactNode } from 'react';
import { GATES } from './data';
import { gateHourly } from './engine';
import { LADDERS, LADDER_NOTES, SCALE_MAX } from './pathways';
import type { Ladder } from './pathways';
import { Slideshow } from './Slideshow';
import type { Slide } from './Slideshow';
import { Tag } from './Tag';

const money = (n: number) => `$${n.toFixed(2)}`;
export const AUSTIN_GATE = gateHourly('Austin');

export function LadderView({ ladder }: { ladder: Ladder }) {
  const gatePct = (100 * AUSTIN_GATE) / SCALE_MAX;
  return (
    <ol className="ladder" aria-label={`${ladder.name} steps`}>
      {ladder.steps.map((s, i) => (
        <li key={i}>
          <div className="step-head"><span className="step-n">{i + 1}</span><strong>{s.step}</strong></div>
          <div className="pay-track" aria-hidden="true">
            {s.pay !== null && <div className={`pay-fill ${s.pay >= AUSTIN_GATE ? 'ok' : 'low'}`} style={{ width: `${(100 * s.pay) / SCALE_MAX}%` }} />}
            <div className="gate-line" style={{ left: `${gatePct}%` }} />
          </div>
          <div className="step-meta">
            {s.pay === null ? <span className="muted">No pay figure found</span> : <span>{money(s.pay)}/hr <Tag t={s.tag} /> · {s.pay >= AUSTIN_GATE ? 'passes' : 'below'} the Austin pay check</span>}
            {s.pay !== null && <span className="muted"> · {s.basis}</span>}
          </div>
          <div className="muted">Needs: {s.entry || 'not recorded'} {s.link && <a href={s.link} target="_blank" rel="noreferrer noopener">Source</a>}</div>
        </li>
      ))}
    </ol>
  );
}

const P = ({ children, className }: { children: ReactNode; className?: string }) => <p className={className}>{children}</p>;

export function ladderSlides(): Slide[] {
  const slides: Slide[] = [{
    title: 'How to read these ladders',
    body: (<>
      <P>Each ladder shows steps people take in one kind of work, with the posted starting pay for each step. The bar shows the pay. The vertical line marks the Austin pay check of <strong>{money(AUSTIN_GATE)}/hr</strong> <Tag t="D" src="tsw" />, which is the Texas Self-Sufficient Wage for Travis County ({GATES.Austin.annual.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} a year for a two-adult household, divided between two adults) <Tag t="S" src="tsw" />.</P>
      <P>Green bars pass the check and amber bars fall below it. A step with no bar had no pay in the data we found.</P>
      <P className="muted">Pay comes from postings seen Dec 15 to 17, 2026, one employer per step. Ladders that cross employers are a picture, not one employer's published ladder. Time between steps is not recorded.</P>
    </>) as ReactNode,
  }];
  LADDERS.forEach(l => slides.push({ title: l.name, body: <LadderView ladder={l} /> }));
  slides.push({ title: 'What is not covered yet', body: (<>{LADDER_NOTES.map((n, i) => <p key={i} className="muted">{n}</p>)}</>) });
  return slides;
}

const Row = ({ stage, pay }: { stage: string; pay: number }) => (
  <tr><td>{stage}</td><td>{money(pay)}/hr <Tag t="S" /></td><td>{`$${Math.round(pay * 2080).toLocaleString('en-US')}`} <Tag t="D" /></td><td>{pay >= AUSTIN_GATE ? 'Passes' : 'Below'}</td></tr>
);

export function journeySlides(): Slide[] {
  const pec = LADDERS.find(l => l.name.startsWith('PEC'))!.steps;
  return [
    { title: 'The goal', body: (<>
      <P>Place people into <strong>570</strong> good green jobs: a living wage, full time, with room to advance <Tag t="S" src="plan" />. This is what the EarthShare grant manager said in our meeting. The federal award record says "approximately 570 Texans," so whether 570 means people served, trained or placed is not confirmed.</P>
      <P>Money available to this role: <strong>$1.786M</strong> <Tag t="S" src="plan" />. It is set aside until the grant revision is approved. My estimate for approval is around April <Tag t="A" src="mine" />.</P>
    </>) },
    { title: 'Two routes into a job', body: (<>
      <P><strong>Fast route.</strong> People who already have skills that transfer, such as a career switcher from trucking, retail or the military. They can be placed sooner.</P>
      <P><strong>Training route.</strong> People new to the field. They need training and paid work experience first, so it takes longer.</P>
      <P>Timing matters because NOAA counts only jobs filled within the project period, and internships do not count <Tag t="S" src="plan" />. We plan on a 23-month term, February 2027 to December 2028 <Tag t="A" src="mine" />; an extension may be possible.</P>
    </>) },
    { title: '1. Start with interests and goals', body: (<>
      <P>A short interest inventory plus a look at real jobs and what they pay. The research favors interest inventories like the O*NET Interest Profiler over personality-type tests <Tag t="S" src="plan" />.</P>
      <P className="muted">Not built yet. The Jobs tab already shows real postings against the pay check.</P>
    </>) },
    { title: '2. Practice people skills', body: (<>
      <P>Three practice tabs in this tool: People skills, Skills check, and Reading people. They show what to work on, not who to turn away. EarthShare's grant manager said training should include soft skills and wraparound support <Tag t="S" src="plan" />.</P>
    </>) },
    { title: '3. Train with providers that already exist', body: (<>
      <ul className="plain">
        <li>Austin Community College renewable energy and power programs</li>
        <li>Austin Infrastructure Academy: free core construction and infrastructure training</li>
        <li>Skillpoint Alliance: pre-apprentice electrical, plumbing and HVAC</li>
        <li>Workforce Solutions Capital Area: employer links and support funding</li>
      </ul>
      <P className="muted">Our plan is to add only the gaps. Confirm what each provider runs today before citing it to a funder.</P>
    </>) },
    { title: '4. Get paid work experience', body: (<>
      <P>A paid pre-apprenticeship or an apprentice role. For example, Pedernales Electric's paid lineworker cohort pays {money(pec[0].pay ?? 0)}/hr <Tag t="S" />. Solar Austin's own pathways program saw internships lead to job offers <Tag t="S" src="plan" />.</P>
      <P className="muted">An internship does not count as a placement for NOAA. The hire does.</P>
    </>) },
    { title: '5. Place into a job that passes the pay check', body: (<>
      <P>Each job must clear the Texas Self-Sufficient Wage for its county (Austin: {money(AUSTIN_GATE)}/hr <Tag t="D" src="tsw" />) and then gets a quality score. The aim is signed employer hiring commitments before anyone is enrolled <Tag t="S" src="plan" />.</P>
    </>) },
    { title: '6. Stay and move up', body: (<>
      <P>Track 12 months of retention and wage growth, because that is where low-quality jobs show up <Tag t="S" src="plan" />. Each person sees their next step on a career ladder and what it pays.</P>
    </>) },
    { title: 'Support the whole way', body: (<>
      <P>Childcare, transportation, tools and exam fees, and a navigator who stays with the person after placement. NOAA requires wraparound services <Tag t="S" src="plan" />.</P>
    </>) },
    { title: 'An example (invented person)', body: (<>
      <P>Sam is an invented example. Say Sam moves up the Pedernales Electric lineworker ladder. Pay is the posted starting figure at each step, from four different offices <Tag t="S" />. The time between steps is not recorded, so none is shown.</P>
      <div className="scrollx"><table className="sheet" aria-label="Example lineworker path">
        <thead><tr><th>Step</th><th>Pay</th><th>A year at 2,080 hours</th><th>Austin pay check</th></tr></thead>
        <tbody>{pec.filter(s => s.pay !== null).map((s, i) => <Row key={i} stage={s.step} pay={s.pay as number} />)}</tbody>
      </table></div>
      <P className="muted">The journeyworker figure is approximate: PEC's page also shows $41.67 as a range midpoint.</P>
    </>) },
    { title: 'What is not decided', body: (<>
      <ul className="plain">
        <li>Which role we take in the collaborative: training provider, employer and host-site network, or data and job-quality partner.</li>
        <li>What 570 counts: people served, trained or placed.</li>
        <li>Which household type sets the pay check. This tool uses the per-adult figure for a two-adult household.</li>
        <li>No participant tracking is built, and training providers are not yet matched to jobs.</li>
      </ul>
      <P className="muted">This flow is my proposal for the program we are developing. The collaborative has not approved it.</P>
    </>) },
  ];
}

export function Path() {
  const [params, setParams] = useSearchParams();
  const deck = params.get('deck') === 'ladders' ? 'ladders' : 'journey';
  const setDeck = (value: 'journey' | 'ladders') => setParams(previous => { const next = new URLSearchParams(previous); next.set('deck', value); return next; });
  const slides = useMemo(() => (deck === 'journey' ? journeySlides() : ladderSlides()), [deck]);
  return (
    <section aria-labelledby="path-h">
      <h2 id="path-h">Your path</h2>
      <p className="lead">Two short slideshows: how a person moves through the program, and what moving up looks like in different careers.</p>
      <div className="seg" role="group" aria-label="Choose a slideshow">
        <button type="button" className={deck === 'journey' ? 'on' : ''} aria-pressed={deck === 'journey'} onClick={() => setDeck('journey')}>How the program works</button>
        <button type="button" className={deck === 'ladders' ? 'on' : ''} aria-pressed={deck === 'ladders'} onClick={() => setDeck('ladders')}>Career ladders</button>
      </div>
      <Slideshow slides={slides} label={deck === 'journey' ? 'How the program works' : 'Career ladders'} />
    </section>
  );
}
