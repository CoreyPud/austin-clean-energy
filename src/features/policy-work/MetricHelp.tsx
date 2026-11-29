import { Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const metrics = {
  L: ['Legal authority', '0–100 planning score for existing statutory or legal power without new legislation. Higher is better.'],
  D: ['Decision-maker alignment', '0–100 planning score for assumed 2027 agency leadership or board alignment with the initiative. Higher is better; this is not a verified approval probability.'],
  F: ['Low opposition friction', '0–100 planning score. Higher means less opposition, not more friction. The supplied scale describes 100 as zero pushback or a coalition neutralizing lobbying opposition.'],
  R: ['Operational readiness', '0–100 planning score for available loan funds, dockets, templates, and other implementation vehicles. Higher is better.'],
  pWin: ['Win probability', 'Weighted average of L, D, F, and R, displayed as a percentage. A modeled 12-month execution score, not a statistically calibrated probability or forecast.'],
  impactM: ['Midpoint annual impact', 'Supplied annual impact assumption in millions of dollars, before probability adjustment. May represent savings, avoided costs, or mobilized capital; these are not necessarily comparable or additive.'],
  ev: ['Expected value', 'Win probability as a fraction × midpoint annual impact. Reported in $M/year. This is a probability-weighted planning scenario, not guaranteed savings.'],
  effort: ['Launch effort', 'Planning score from 1.0 to 5.0 for administrative and legal lift. Lower is easier. Supplied endpoints: 1 = single directive ($0); 5 = heavy litigation. This is not a dollar budget or a measured staffing requirement.'],
  roe: ['Return-on-effort index', 'Expected value in $M/year ÷ launch effort score. Higher means more modeled impact per effort point. This is not financial ROI or a percentage return.'],
  rank: ['ROE rank', 'Position by descending return-on-effort across all initiatives, before search or policy-area filters. #1 has the highest ROE; filtered results retain their overall ranks.'],
  totalImpact: ['Unadjusted annual impact pool', 'Sum of midpoint annual impact assumptions for the currently filtered initiatives, displayed in $B/year. Overlapping benefits and mixed impact types are not reconciled, so this is not a verified combined savings total.'],
  totalEv: ['Portfolio expected value', 'Sum of probability × midpoint annual impact for currently filtered initiatives, displayed in $B/year. Does not adjust for overlap, shared dependencies, or mixed impact types.'],
  avgPWin: ['Average win probability', 'Simple, equally weighted average of modeled win scores for currently filtered initiatives. Not weighted by dollar impact and not the probability that the whole portfolio succeeds.'],
  avgEffort: ['Average launch effort', 'Simple average of launch effort scores for currently filtered initiatives. Not a total budget, workload, or staffing estimate.'],
} as const;

export type MetricKey = keyof typeof metrics;

export function MetricHelp({ metric, children }: { metric: MetricKey; children: React.ReactNode }) {
  const [name, description] = metrics[metric];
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
    <section aria-labelledby="policy-methodology" className="space-y-6 border-t border-border pt-8">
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
          <p className="text-sm leading-relaxed text-muted-foreground">Annual impact is the supplied midpoint assumption in $M/year. For example, a modeled 80% win score and $100M/year impact produce $80M/year expected value. This illustrative calculation is not a forecast.</p>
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
          {(['L', 'D', 'F', 'R', 'impactM', 'effort'] as const).map((key) => (
            <div key={key}>
              <dt className="font-medium">{metrics[key][0]}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{metrics[key][1]}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-muted-foreground">The supplied implementation does not define a validated point-by-point scoring rubric or intermediate effort bands. Initiative rationales explain the assumptions; additional evidence is needed to validate them.</p>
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