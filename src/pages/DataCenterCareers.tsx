import PageHeader from '@/components/PageHeader';
import { useSeo } from '@/hooks/use-seo';
import { DataCenterJobs } from '@/features/green-workforce/DataCenterJobs';
import '@/features/green-workforce/styles.css';

export default function DataCenterCareers() {
  useSeo({
    title: 'Data Center Careers | Austin Clean Energy',
    description: 'Explore reported Texas data center job plans, clean-energy equipment estimates, local hiring, build-rate comparisons, sources and limitations.',
  });

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        title="Data Center Careers"
        subtitle="Texas data center job plans, clean-energy equipment estimates and shared-trades demand, with sources and limitations."
        backTo="/austin-at-a-glance"
        backLabel="Back to Forecasts & Tools"
      />
      <div className="green-workforce">
        <div className="app">
          <main>
            <aside className="callout" aria-label="Relationship to clean energy careers">
              <strong>Separate from Clean Energy Careers.</strong> The report does not identify actual solar, battery or wind job counts. This page's technology estimates are rough scenarios, not forecasts, and are not included in Clean Energy Careers or its workforce totals.
            </aside>
            <DataCenterJobs />
          </main>
        </div>
      </div>
    </div>
  );
}
