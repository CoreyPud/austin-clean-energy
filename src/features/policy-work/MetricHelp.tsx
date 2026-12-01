import { useState } from 'react';
import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

export const METRIC_HELP_DEFINITIONS = {
  L: ['Legal authority', '0–100 planning score for existing statutory or legal power without new legislation. Higher is better.'],
  D: ['Decision-maker alignment', '0–100 planning score for assumed 2027 agency leadership or board alignment with the initiative. Higher is better; this is not a verified approval probability.'],
  F: ['Low opposition friction', '0–100 planning score for routine political or procedural pushback. Higher means less opposition, not more friction (100 = minimal pushback). Kept separate from Vested-Interest Risk (V), which acts as a multiplicative discount for organized incumbent capture.'],
  R: ['Operational readiness', '0–100 planning score for available loan funds, dockets, templates, and other implementation vehicles. Higher is better.'],
  pWin: ['Win probability', 'Weighted average of L, D, F, and R, displayed as a percentage. A modeled 12-month execution score, not a statistically calibrated probability or forecast.'],
  capturePenalty: ['Vested-interest penalty', 'α discounts base win probability for initiative-specific vested-interest risk. Workbook default: 0.5. Formula: P(Adj) = P(Base) × (1 − α × V). A scenario assumption, not an empirically fitted penalty.'],
  vestedRisk: ['Vested-interest risk', 'Supplied opposition/capture-risk assumption V, displayed as a percentage. Higher means stronger organized incumbent resistance (utilities, trade groups, litigation). Modeled as a separate multiplicative discount rather than inside F so severe capture scales down overall odds even when legal authority looks strong.'],
  adjustedPWin: ['Capture-adjusted win probability', 'Formula: P(Adj) = P(Base) × (1 − α × V). Example: 82% × (1 − 0.5 × 25%) = 71.75%. An assumed execution score, not a calibrated forecast.'],
  directGhg: ['Direct emissions impact', 'Sum of supplied midpoint (halfway between low and high range) GHG estimates for filtered operational initiatives. Excludes Strategic Agency Appointments because its umbrella estimate overlaps downstream actions. Missing estimates are omitted, not treated as measured zero.'],
  impactM: ['Gross midpoint annual impact', 'Supplied single-number estimate halfway between the initiative’s low and high annual dollar range ($M/year). Costs are NOT subtracted: this is not benefit minus cost. May represent savings, avoided costs, incentive allocation, or mobilized capital, not a single comparable benefit stream.'],
  ev: ['Expected value', 'Formula: EV = P(Base) × (1 − α × vested-interest risk) × gross annual impact ($M/year). Example: 82% × (1 − 0.5 × 25%) × $1,400M/year = $1,004.5M/year. Implementation costs are NOT subtracted. This is a probability-weighted gross scenario, not net benefit or guaranteed savings.'],
  ghgMid: ['Estimated midpoint GHG reduction', 'Halfway point between the workbook’s low and high annual emissions-cut range, in million metric tons of CO₂-equivalent (MMT CO₂e/year). Unadjusted planning assumption, not measured emissions or a verified forecast.'],
  ghgRiskAdjusted: ['Workbook risk-adjusted GHG reduction', 'Formula: GHG adjusted = midpoint GHG × P(Base) × (1 − 0.5 × vested-interest risk). Imported from the supplied workbook using its baseline weights and risk inputs. Static source value: dashboard sliders do not change it, while dollar EV uses current dashboard scores and the same capture-penalty formula.'],
  keyStakeholders: ['Key executive & legislative stakeholders', 'Supplied workbook notes identifying the primary executive lead and key legislative champions or watchpoints for each initiative.'],
  effort: ['Launch effort', 'Planning score from 1.0 to 5.0 for administrative and legal lift. Lower is easier. Supplied endpoints: 1 = single directive ($0); 5 = heavy litigation. This is not a dollar budget or a measured staffing requirement.'],
  roe: ['Return-on-effort index', 'Expected value in $M/year ÷ launch effort score. Higher means more modeled impact per effort point. This is not financial ROI or a percentage return.'],
  rank: ['ROE rank', 'Position by descending return-on-effort across all initiatives, before search or policy-area filters. #1 has the highest ROE; filtered results retain their overall ranks.'],
  startDate: ['Campaign start date', 'First day of the supplied 2027 sprint window for this initiative, taken from the v2.6 campaign plan. A planning assumption, not a committed agency calendar.'],
  totalImpact: ['Unadjusted annual impact pool', 'Sum of midpoint (middle-of-range) annual impact assumptions for the currently filtered initiatives, displayed in $B/year. Overlapping benefits and mixed impact types are not reconciled, so this is not a verified combined savings total.'],
  totalEv: ['Portfolio expected value', 'Sum of capture-adjusted probability × midpoint annual impact for currently filtered initiatives, displayed in $B/year. Does not adjust for overlap, shared dependencies, or mixed impact types.'],
  avgPWin: ['Average win probability', 'Simple, equally weighted average of capture-adjusted win scores for currently filtered initiatives. Not weighted by dollar impact and not the probability that the whole portfolio succeeds.'],
  avgEffort: ['Average launch effort', 'Simple average of launch effort scores for currently filtered initiatives. Not a total budget, workload, or staffing estimate.'],
  totalInitiatives: ['Initiatives in view', 'Count of initiatives matching the current search and policy-area filter, out of the 17 in the supplied workbook. No initiative is added, removed, or weighted here.'],
} as const;

export const METRIC_WHY_IT_MATTERS: Partial<Record<MetricKey, string>> = {
  totalImpact: 'This is the size of the prize before politics. It shows how much money the executive branch could move each year, so you can see which levers are big enough to be worth organizing around.',
  totalEv: 'This is the realistic planning number. It discounts every initiative by how likely it is to actually happen, so you can compare levers on what they are likely to deliver rather than their headline figure.',
  avgPWin: 'This tells you how much of the plan is winnable with authority the state already has. A high average means most of it needs no new law; a low average means it depends on political change you do not control.',
  avgEffort: 'This is the cost side of the ranking. A large impact that takes one directive is a better target than one that needs years of litigation, so effort is what tells you whether the wins come cheap.',
  totalInitiatives: 'Every number on this page covers only what is on screen. Filter to one policy area and the totals change with it, so this tells you how much of the workbook you are actually looking at.',
  directGhg: 'This is the climate payoff in one number. It lets you weigh pollution avoided against dollars when deciding which initiatives to push first.',
};

export type MetricKey = keyof typeof METRIC_HELP_DEFINITIONS;

export function MetricHelp({ metric, children }: { metric: MetricKey; children: React.ReactNode }) {
  const [name, description] = METRIC_HELP_DEFINITIONS[metric];
  const [clickOpen, setClickOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const open = clickOpen || hoverOpen;
  return (
    <span className="inline-flex items-center gap-1">
      {children}
      <Popover
        open={open}
        onOpenChange={(next) => {
          setClickOpen(next);
          if (!next) setHoverOpen(false);
        }}
      >
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`About ${name}`}
            className="h-6 w-6 shrink-0 text-muted-foreground"
            onClick={(event) => event.stopPropagation()}
            onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHoverOpen(true); }}
            onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHoverOpen(false); }}
          >
            <Info aria-hidden="true" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          side="top"
          align="center"
          collisionPadding={12}
          className="z-50 w-80 max-w-[calc(100vw-2rem)] whitespace-normal p-3 text-left text-sm font-normal normal-case tracking-normal"
          onClick={(event) => event.stopPropagation()}
          onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHoverOpen(true); }}
          onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHoverOpen(false); }}
        >
          <p className="font-semibold text-foreground">{name}</p>
          <p className="mt-1 text-muted-foreground">{description}</p>
        </PopoverContent>
      </Popover>
    </span>
  );
}

export function MetricCardTooltip({ metric, children }: { metric: MetricKey; children: React.ReactNode }) {
  const [name, description] = METRIC_HELP_DEFINITIONS[metric];
  const why = METRIC_WHY_IT_MATTERS[metric];
  const [clickOpen, setClickOpen] = useState(false);
  const [hoverOpen, setHoverOpen] = useState(false);
  const open = clickOpen || hoverOpen;
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setClickOpen(next);
        if (!next) setHoverOpen(false);
      }}
    >
      <PopoverTrigger asChild>
        <div
          role="button"
          tabIndex={0}
          aria-label={`About ${name}`}
          className="h-full cursor-help rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              setClickOpen((prev) => !prev);
            }
          }}
          onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHoverOpen(true); }}
          onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHoverOpen(false); }}
        >
          {children}
        </div>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="center"
        collisionPadding={12}
        className="z-50 w-80 max-w-[calc(100vw-2rem)] whitespace-normal p-3 text-left text-sm font-normal normal-case tracking-normal"
        onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHoverOpen(true); }}
        onPointerLeave={(event) => { if (event.pointerType === 'mouse') setHoverOpen(false); }}
      >
        <p className="font-semibold text-foreground">{name}</p>
        <p className="mt-1 text-muted-foreground">{description}</p>
        {why ? (
          <p className="mt-2 border-t border-border pt-2 text-muted-foreground">
            <span className="font-semibold text-foreground">Why it matters: </span>
            {why}
          </p>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

export function PolicyMethodology() {
  return (
    <section aria-labelledby="policy-methodology" className="space-y-6 break-words border-t border-border pt-8">
      <div>
        <h2 id="policy-methodology" className="text-2xl font-bold text-foreground">Methodology &amp; Formulas</h2>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-muted-foreground">Source: the supplied v2.6 workbook’s Moneyball Probability & ROE inputs and calculation logic. Scores, leadership alignment, and dollar impacts are planning assumptions, not independently verified agency positions, calibrated probabilities, or forecasts. No external model was used to derive these formulas.</p>
      </div>
      <div className="space-y-3 rounded-xl border border-border bg-muted/30 p-5 text-sm leading-relaxed text-muted-foreground">
        <h3 className="text-base font-semibold text-foreground">Why this Moneyball approach — and who Bill James is</h3>
        <p>
          <strong className="text-foreground">Who Bill James is:</strong> Bill James is the baseball analyst and historian who founded <em>sabermetrics</em> in the late 1970s and 1980s — using structured, repeatable numbers to spot undervalued players that conventional scouts overlooked. His framework inspired Oakland A’s general manager Billy Beane (featured in Michael Lewis’s book <em>Moneyball</em>) to compete against far wealthier teams by focusing on expected value per dollar rather than headline star power.
        </p>
        <p>
          <strong className="text-foreground">Why these factors (L, D, F, R) and Return on Effort:</strong> This dashboard applies that same prioritization heuristic to Texas executive-branch climate policy. Rather than chasing whichever policy has the biggest headline dollar figure, it asks which levers are most likely to actually happen within 12 months and deliver the most impact per unit of administrative and legal lift. The four base inputs represent four practical conditions for executive action: existing statutory power (<strong>L</strong>, 35% default weight), aligned agency leadership (<strong>D</strong>, 30%), manageable routine pushback (<strong>F</strong>, 20%), and ready-to-use dockets, templates, or funds (<strong>R</strong>, 15%). Legal authority and leadership alignment carry the heaviest default weights because without them an initiative stalls before staff can even begin — and the sliders let you change those weights if you disagree. This is a transparent decision-ranking heuristic, not an empirically proven formula.
        </p>
        <p>
          <strong className="text-foreground">Why Vested-Interest Risk (V) is separate from Friction (F):</strong> Friction (F) sits inside the <em>additive</em> base formula (20% default weight) and captures general political, bureaucratic, or public pushback. Because F is additive, even a score of 0 only trims 20 points from P(Base) when legal authority and readiness are high. Vested-Interest Risk (V) models a structurally different hazard: organized incumbent industry or regulatory-capture opposition (for example, utilities or trade groups lobbying or litigating to protect existing revenue). Applying it as a <em>multiplicative</em> discount — <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-foreground">P(Adj) = P(Base) × (1 − α × V)</code> — means strong incumbent capture scales down the entire probability of success even when a policy looks strong on paper, and the global <strong>α</strong> slider lets you stress-test capture resistance across the whole portfolio at once without re-scoring every initiative’s F value.
        </p>
        <p>
          <strong className="text-foreground">What “midpoint” means:</strong> Because future policy impacts and emissions cuts are uncertain, the workbook estimates them as a low-to-high range (for example, $1.0B–$1.8B/year or 4–8 MMT CO₂e/year). The <strong>midpoint</strong> is simply the middle number halfway between the low and high ends of that range (such as $1.4B/year or 6 MMT CO₂e/year), used as a single consistent number so initiatives can be compared side by side.
        </p>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-2">
          <h3 className="font-semibold">1. Win probability</h3>
          <p className="break-words rounded-md bg-muted p-3 font-mono text-sm">P(Base) = (wL × L + wD × D + wF × F + wR × R) / (100 × W)</p>
          <p className="text-sm leading-relaxed text-muted-foreground">W is the sum of the four weights. Default weights: legal authority 35, alignment 30, low opposition friction 20, readiness 15. Positive weights normalize by their sum; P(Base) is a fraction displayed as a percentage. If all weights are zero, the current model returns zero.</p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">2. Expected value</h3>
          <p className="rounded-md bg-muted p-3 font-mono text-sm">P(Adj) = P(Base) × (1 − α × V); EV = P(Adj) × annual impact</p>
          <p className="text-sm leading-relaxed text-muted-foreground">Annual impact is the supplied gross midpoint assumption in $M/year, not benefit minus cost. With α = 0.5, base probability 82%, vested-interest risk 25%, and $1,400M/year gross impact, adjusted probability is 71.75% and EV is $1,004.5M/year. Neither Impact nor EV subtracts implementation, equipment, compliance, or financing costs. This illustrative calculation is not a forecast.</p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">3. Return on effort</h3>
          <p className="rounded-md bg-muted p-3 font-mono text-sm">ROE = EV / launch effort</p>
          <p className="text-sm leading-relaxed text-muted-foreground">With $80M/year EV and effort 2, the index is 40 ($M/year per effort point). Higher values rank first. Effort is a subjective 1–5 score, not dollars; ROE is not a financial return rate.</p>
        </div>
      </div>
      <div>
        <h3 className="mb-3 font-semibold">Input definitions &amp; scoring direction</h3>
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {(['L', 'D', 'F', 'R', 'vestedRisk', 'capturePenalty', 'adjustedPWin', 'impactM', 'effort', 'ghgMid', 'ghgRiskAdjusted'] as const).map((key) => (
            <div key={key}>
              <dt className="font-medium">{METRIC_HELP_DEFINITIONS[key][0]}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{METRIC_HELP_DEFINITIONS[key][1]}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">The supplied implementation does not define a validated point-by-point scoring rubric or intermediate effort bands. Initiative rationales explain the assumptions; additional evidence is needed to validate them.</p>
      </div>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
        <h3 className="font-semibold text-foreground">Money flows &amp; emissions sources</h3>
        <p>Financial mechanism labels and money-flow descriptions interpret each supplied initiative narrative. They distinguish who funds an action from who receives its benefits; they are not a verified budget, ledger, or allocation of the headline Impact amount. Unspecified funding amounts and costs remain unspecified.</p>
        <p>GHG &amp; stakeholder source: Texas_Executive-Branch_Climate_Initiatives_Tracker_Ranking_2027_v2.6.xlsx, “Moneyball Probability &amp; ROE” tab. MMT CO₂e/year means million metric tons of carbon-dioxide equivalent per year. These are supplied estimates, not measured reductions; no emissions baselines, calculation factors, or uncertainty ranges are supplied here.</p>
        <p>The workbook’s risk-adjusted GHG column uses P(Adj) = P(Base) × (1 − α × V), where α = 0.5 and V is its initiative-specific vested-interest risk. These imported values remain fixed when dashboard weights or scores change. Dollar EV and ROE use this same formula with current editable assumptions. Fixed GHG estimates remain independently source-attributed.</p>
        <p>The workbook excludes Strategic Agency Appointments from its emissions portfolio total because its 18.00 MMT CO₂e/year umbrella estimate overlaps downstream actions. Its stated operational totals are 58.95 midpoint and 39.679375 risk-adjusted MMT CO₂e/year. These are source totals, not filtered or independently verified totals.</p>
      </div>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
        <h3 className="font-semibold text-foreground">Portfolio totals, ranking &amp; limitations</h3>
        <p>The summary tiles use only the initiatives matching the current search and policy-area filters. Impact and EV are sums (converted from millions to billions); capture-adjusted win probability and effort are simple averages. Direct emissions sum supplied operational midpoint estimates, excluding the overlapping appointments umbrella. Empty results show zero. ROE ranks are assigned across the full initiative list before filtering, so filtered ranks may have gaps.</p>
        <p>The model does not reconcile overlapping savings, distinguish recurring savings from mobilized capital in its totals, model dependencies between initiatives, or subtract implementation costs. It provides no confidence intervals or empirical probability calibration. Use it to compare assumptions, not as an official economic estimate.</p>
        <p>Changing weights, capture penalty, vested-interest risk, scores, or effort recalculates the comparison. Edits and added initiatives last only for the current visit; Reset Baseline restores the supplied assumptions.</p>
      </div>
    </section>
  );
}