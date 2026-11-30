import { useMemo, useState } from 'react';
import { Building2, CalendarDays, ExternalLink, Users } from 'lucide-react';
import type { Initiative } from './policy-model';
import { filterInitiativesByQuery } from './initiative-search';
import { SearchField } from '@/components/ui/search-field';
import campaignsSource from './policy-campaign-v2.6.json';
import partnersSource from './execution-partners-v2.6.json';

export const executionPartnersData = partnersSource;
export const campaignPlaybookData = campaignsSource;

export function InitiativeDirectory({ items, onSelect }: { items: Initiative[]; onSelect: (item: Initiative) => void }) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => filterInitiativesByQuery(items, query), [items, query]);

  return (
    <section aria-labelledby="initiative-directory-heading" className="space-y-5">
      <div>
        <h2 id="initiative-directory-heading" className="text-2xl font-bold">17 Executive Initiatives</h2>
        <p className="mt-1 text-sm text-muted-foreground">Open an initiative for its source narrative, stakeholders, money-flow context, and emissions estimates.</p>
      </div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search initiatives, agencies (PUCT, SECO, GLO, TCEQ), venues, timelines…"
          label="Search initiatives"
          className="md:max-w-xl"
        />
        <p className="text-sm text-muted-foreground" role="status">
          Showing {filtered.length} of {items.length}
        </p>
      </div>
      {filtered.length === 0 ? (
        <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
          No initiative matches “{query.trim()}”. Try an agency (PUCT, TCEQ, GLO, SECO), a policy area, or a shorter phrase.
        </p>
      ) : (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((item) => (
          <button key={item.id} type="button" onClick={() => onSelect(item)} className="rounded-xl border border-border bg-card p-5 text-left shadow-sm transition hover:border-primary hover:shadow-md">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">{item.policyArea}</span>
            <h3 className="mt-2 text-lg font-semibold leading-snug">{item.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{item.venue}</p>
            <div className="mt-4 flex items-start gap-2 border-t border-border pt-3 text-sm">
              <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
              <span>{item.timeline}</span>
            </div>
          </button>
        ))}
      </div>
      )}
    </section>
  );
}

export function ExecutionPartners() {
  const [query, setQuery] = useState('');
  const [pillar, setPillar] = useState('All');
  const pillars = useMemo(() => [...new Set(executionPartnersData.map((partner) => partner.policyPillar))].sort(), []);
  const filtered = useMemo(() => executionPartnersData.filter((partner) => {
    const q = query.toLowerCase();
    return (pillar === 'All' || partner.policyPillar === pillar) && (!q || `${partner.company} ${partner.category} ${partner.initiativeTitle} ${partner.role}`.toLowerCase().includes(q));
  }), [query, pillar]);

  return (
    <section aria-labelledby="execution-partners-heading" className="space-y-5">
      <div>
        <h2 id="execution-partners-heading" className="text-2xl font-bold">Execution Partner Directory</h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">All 50 directory entries and their “Vetted Partner” labels come from the supplied v2.6 workbook. Inclusion is not an endorsement, procurement award, or independently verified qualification.</p>
      </div>
      <div className="flex flex-col gap-3 md:flex-row">
        <SearchField
          value={query}
          onChange={setQuery}
          placeholder="Search partners, roles, or initiatives…"
          label="Search execution partners"
          className="min-w-0 flex-1"
          inputClassName="h-auto border-border bg-card py-2 text-sm"
        />
        <select aria-label="Filter partners by policy pillar" value={pillar} onChange={(event) => setPillar(event.target.value)} className="rounded-md border border-border bg-card px-3 py-2 text-sm">
          <option value="All">All policy pillars</option>
          {pillars.map((value) => <option key={value}>{value}</option>)}
        </select>
      </div>
      <p className="text-sm text-muted-foreground">Showing {filtered.length} of {executionPartnersData.length} supplied entries</p>
      <div className="grid gap-4 lg:grid-cols-2">
        {filtered.map((partner) => (
          <article key={partner.id} className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-primary">{partner.category}</p>
                <h3 className="mt-1 text-lg font-semibold">{partner.company}</h3>
              </div>
              <a href={`https://${partner.website}`} target="_blank" rel="noreferrer" aria-label={`Visit ${partner.company} website`} className="rounded-md p-2 text-secondary hover:bg-muted">
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>
            <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground"><Building2 className="mt-0.5 h-4 w-4 shrink-0" />{partner.location}</p>
            <p className="mt-3 text-sm leading-relaxed">{partner.role}</p>
            <p className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground"><span className="font-medium text-foreground">Linked initiative:</span> {partner.initiativeTitle}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function CampaignPlaybook() {
  return (
    <section aria-labelledby="campaign-playbook-heading" className="space-y-5">
      <div>
        <h2 id="campaign-playbook-heading" className="text-2xl font-bold">2027 Campaign Playbook</h2>
        <p className="mt-1 text-sm text-muted-foreground">The supplied four-step tactical matrix for 17 initiatives and 68 campaign actions. Edit the working schedule in Gantt &amp; Tasks.</p>
      </div>
      <div className="space-y-4">
        {campaignPlaybookData.map((campaign) => (
          <details key={campaign.track} className="group rounded-xl border border-border bg-card shadow-sm" open={campaign.track <= 4}>
            <summary className="cursor-pointer list-none p-5">
              <div className="flex items-start gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">{campaign.track}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold leading-snug">{campaign.title}</h3>
                  <p className="mt-1 text-sm text-primary">{campaign.sprintWindow}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{campaign.policyPillar} · Source owner: {campaign.sourceOwner}</p>
                </div>
              </div>
            </summary>
            <div className="grid gap-4 border-t border-border p-5 md:grid-cols-2">
              {[
                ['Step 1: Micro-Site / Calculator', campaign.microSite],
                ['Step 2: Targeted Email Drip', campaign.emailCampaign],
                ['Step 3: Coalition Webinar', campaign.webinar],
                ['Step 4: PUCT / In-Person Action', campaign.agencyAction],
              ].map(([title, description]) => (
                <div key={title} className="rounded-lg bg-muted/50 p-4">
                  <h4 className="text-sm font-semibold text-primary">{title}</h4>
                  <p className="mt-2 text-sm leading-relaxed">{description}</p>
                </div>
              ))}
            </div>
          </details>
        ))}
      </div>
      <p className="flex items-center gap-2 text-sm text-muted-foreground"><Users className="h-4 w-4" />Source readiness label: {campaignPlaybookData[0].sourceStatus}. Dates and owners are campaign planning inputs, not confirmed agency events.</p>
    </section>
  );
}
