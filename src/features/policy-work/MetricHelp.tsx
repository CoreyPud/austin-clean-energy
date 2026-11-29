import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

export const METRIC_HELP_DEFINITIONS = {
  L: ['Legal authority', '0–100 planning score for existing statutory or legal power without new legislation. Higher is better.'],
  D: ['Decision-maker alignment', '0–100 planning score for assumed 2027 agency leadership or board alignment with the initiative. Higher is better; this is not a verified approval probability.'],
  F: ['Low opposition friction', '0–100 planning score. Higher means less opposition, not more friction. The supplied scale describes 100 as zero pushback or a coalition neutralizing lobbying opposition.'],
  R: ['Operational readiness', '0–100 planning score for available loan funds, dockets, templates, and other implementation vehicles. Higher is better.'],
  pWin: ['Win probability', 'Weighted average of L, D, F, and R, displayed as a percentage. A modeled 12-month execution score, not a statistically calibrated probability or forecast.'],
  impactM: ['Gross midpoint annual impact', 'Formula: Impact = supplied gross annual impact assumption ($M/year). Costs are NOT subtracted: this is not benefit minus cost. May represent savings, avoided costs, incentive allocation, or mobilized capital, not a single comparable benefit stream.'],
  ev: ['Expected value', 'Formula: EV = P(Win) × gross annual impact ($M/year). Example: 80% × $100M/year = $80M/year. Implementation costs are NOT subtracted. This is a probability-weighted gross scenario, not net benefit or guaranteed savings.'],
  ghgMid: ['Estimated midpoint GHG reduction', 'Supplied workbook estimate of annual cuts in million metric tons of CO₂-equivalent (MMT CO₂e/year). Unadjusted planning assumption, not measured emissions or a verified forecast.'],
  ghgRiskAdjusted: ['Workbook risk-adjusted GHG reduction', 'Formula: GHG adjusted = midpoint GHG × P(Base) × (1 − 0.5 × vested-interest risk). Imported from the supplied workbook using its baseline weights and risk inputs. Static source value: dashboard sliders do not change it, and the dashboard’s dollar EV does not use this additional risk penalty.'],
  keyStakeholders: ['Key executive & legislative stakeholders', 'Supplied workbook notes identifying the primary executive lead and key legislative champions or watchpoints for each initiative.'],
  effort: ['Launch effort', 'Planning score from 1.0 to 5.0 for administrative and legal lift. Lower is easier. Supplied endpoints: 1 = single directive ($0); 5 = heavy litigation. This is not a dollar budget or a measured staffing requirement.'],
  roe: ['Return-on-effort index', 'Expected value in $M/year ÷ launch effort score. Higher means more modeled impact per effort point. This is not financial ROI or a percentage return.'],
  rank: ['ROE rank', 'Position by descending return-on-effort across all initiatives, before search or policy-area filters. #1 has the highest ROE; filtered results retain their overall ranks.'],
  totalImpact: ['Unadjusted annual impact pool', 'Sum of midpoint annual impact assumptions for the currently filtered initiatives, displayed in $B/year. Overlapping benefits and mixed impact types are not reconciled, so this is not a verified combined savings total.'],
  totalEv: ['Portfolio expected value', 'Sum of probability × midpoint annual impact for currently filtered initiatives, displayed in $B/year. Does not adjust for overlap, shared dependencies, or mixed impact types.'],
  avgPWin: ['Average win probability', 'Simple, equally weighted average of modeled win scores for currently filtered initiatives. Not weighted by dollar impact and not the probability that the whole portfolio succeeds.'],
  avgEffort: ['Average launch effort', 'Simple average of launch effort scores for currently filtered initiatives. Not a total budget, workload, or staffing estimate.'],
} as const;

export type MetricKey = keyof typeof METRIC_HELP_DEFINITIONS;

export function MetricHelp({ metric, children }: { metric: MetricKey; children: React.ReactNode }) {
  const [name, description] = METRIC_HELP_DEFINITIONS[metric];
  return (
    <span className="inline-flex items-center gap-1">
      {children}
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button type="button" variant="ghost" size="icon" aria-label={`About ${name}`} className="h-6 w-6 shrink-0 text-muted-foreground" onClick={(event) => event.stopPropagation()}>
              <Info aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent className="max-w-[min(20rem,calc(100vw-2rem))] whitespace-normal text-left text-sm font-normal normal-case tracking-normal">
            <p className="font-semibold">{name}</p>
            <p>{description}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </span>
  );
}

export function PolicyMethodology() {
  return (
    <section aria-labelledby="policy-methodology" className="space-y-6 break-words border-t border-border pt-8">
      <div>
        <h2 id="policy-methodology" className="text-2xl font-bold text-foreground">Methodology &amp; Formulas</h2>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-muted-foreground">Source: the supplied Moneyball Policy Dashboard’s initiative inputs and calculation logic. Scores, leadership alignment, and dollar impacts are planning assumptions, not independently verified agency positions, calibrated probabilities, or forecasts. No external model was used to derive these formulas.</p>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <div className="space-y-2">
          <h3 className="font-semibold">1. Win probability</h3>
          <p className="break-words rounded-md bg-muted p-3 font-mono text-sm">P(Win) = (wL × L + wD × D + wF × F + wR × R) / (100 × W)</p>
          <p className="text-sm leading-relaxed text-muted-foreground">W is the sum of the four weights. Default weights: legal authority 35, alignment 30, low opposition friction 20, readiness 15. Positive weights normalize by their sum; P(Win) is a fraction displayed as a percentage. If all weights are zero, the current model returns zero.</p>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">2. Expected value</h3>
          <p className="rounded-md bg-muted p-3 font-mono text-sm">EV = P(Win) × annual impact</p>
          <p className="text-sm leading-relaxed text-muted-foreground">Annual impact is the supplied gross midpoint assumption in $M/year, not benefit minus cost. For example, a modeled 80% win score and $100M/year impact produce $80M/year expected value. Neither Impact nor EV subtracts implementation, equipment, compliance, or financing costs. This illustrative calculation is not a forecast.</p>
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
          {(['L', 'D', 'F', 'R', 'impactM', 'effort', 'ghgMid', 'ghgRiskAdjusted'] as const).map((key) => (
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
        <p>GHG &amp; stakeholder source: Texas_Executive-Branch_Climate_Initiatives_Tracker_Ranking_2027_v2.2.xlsx, “Moneyball Probability &amp; ROE” tab. MMT CO₂e/year means million metric tons of carbon-dioxide equivalent per year. These are supplied estimates, not measured reductions; no emissions baselines, calculation factors, or uncertainty ranges are supplied here.</p>
        <p>The workbook’s risk-adjusted GHG column uses P(Adj) = P(Base) × (1 − α × V), where α = 0.5 and V is its initiative-specific vested-interest risk. These imported values remain fixed when dashboard weights or scores change. This update does not add that penalty to the existing dollar EV model.</p>
        <p>The workbook excludes Strategic Agency Appointments from its emissions portfolio total because its 18.00 MMT CO₂e/year umbrella estimate overlaps downstream actions. Its stated operational totals are 44.45 midpoint and 30.070625 risk-adjusted MMT CO₂e/year (row 27; exclusion note in row 29). These are source totals, not filtered or independently verified totals.</p>
      </div>
      <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
        <h3 className="font-semibold text-foreground">Portfolio totals, ranking &amp; limitations</h3>
        <p>The four summary tiles use only the initiatives matching the current search and policy-area filters. Impact and EV are sums (converted from millions to billions); win probability and effort are simple averages. Empty results show zero. ROE ranks are assigned across the full initiative list before filtering, so filtered ranks may have gaps.</p>
        <p>The model does not reconcile overlapping savings, distinguish recurring savings from mobilized capital in its totals, model dependencies between initiatives, or subtract implementation costs. It provides no confidence intervals or empirical probability calibration. Use it to compare assumptions, not as an official economic estimate.</p>
        <p>Changing weights, scores, or effort recalculates the comparison. Edits and added initiatives last only for the current visit; Reset Baseline restores the supplied assumptions.</p>
      </div>
    </section>
  );
}