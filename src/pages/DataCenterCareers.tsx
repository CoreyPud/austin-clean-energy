import PageHeader from '@/components/PageHeader';
import { useSeo } from '@/hooks/use-seo';
import { DataCenterJobs } from '@/features/green-workforce/DataCenterJobs';
import '@/features/green-workforce/styles.css';

export default function DataCenterCareers() {
  useSeo({
    title: 'Data Center Careers | Austin Clean Energy',
    description: 'Explore reported construction and permanent job plans for Texas data centers, local hiring estimates, source notes and planning limitations.',
  });

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        title="Data Center Careers"
        subtitle="Texas data center construction and permanent job estimates, with source notes and limitations."
        backTo="/austin-at-a-glance"
        backLabel="Back to Forecasts & Tools"
      />
      <div className="green-workforce">
        <div className="app">
          <main>
            <aside className="callout" aria-label="Relationship to clean energy careers">
              <strong>Separate from Clean Energy Careers.</strong> The report does not identify solar, battery or wind jobs, so these figures are not included in that page or its workforce totals.
            </aside>
            <DataCenterJobs />
          </main>
        </div>
      </div>
    </div>
  );
}
