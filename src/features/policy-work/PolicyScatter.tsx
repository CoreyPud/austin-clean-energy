import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import type { ScoredInitiative } from './policy-model';

export function PolicyScatter({ items, onSelect }: { items: ScoredInitiative[]; onSelect: (item: ScoredInitiative) => void }) {
  const points = items.map((item) => ({ ...item, opposition: (item.vestedRisk ?? 0) * 100 }));
  return (
    <section className="space-y-3 border-t border-border pt-6" aria-labelledby="policy-scatter-heading">
      <h2 id="policy-scatter-heading" className="text-xl font-semibold">Capture-Adjusted EV vs. Vested-Interest Risk</h2>
      <div className="h-[340px] w-full" role="img" aria-label={`Expected value and opposition risk for ${items.length} filtered initiatives`}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 15, right: 20, bottom: 30, left: 15 }}>
            <CartesianGrid stroke="hsl(var(--border))" />
            <XAxis type="number" dataKey="opposition" domain={[0, 100]} tick={{ fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(value) => `${value}%`} label={{ value: 'Vested-interest risk (%)', position: 'bottom', fill: 'hsl(var(--foreground))' }} />
            <YAxis type="number" dataKey="evM" tick={{ fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(value) => `$${value}M`} width={80} />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ active, payload }) => {
              const point = payload?.[0]?.payload as ScoredInitiative | undefined;
              if (!active || !point) return null;
              return <div className="max-w-xs rounded-md border border-border bg-popover p-3 text-sm text-popover-foreground shadow-md"><p className="font-semibold">{point.title}</p><p>Capture-adjusted EV: ${point.evM.toFixed(1)}M/yr</p><p>Vested-interest risk: {((point.vestedRisk ?? 0) * 100).toFixed(0)}%</p><p>ROE: {point.roe.toFixed(1)}</p></div>;
            }} />
            <Scatter data={points} fill="hsl(var(--secondary))" onClick={(point) => onSelect(point as ScoredInitiative)} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}