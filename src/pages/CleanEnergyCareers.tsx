import PageHeader from '@/components/PageHeader';
import { useSeo } from '@/hooks/use-seo';
import GreenWorkforce from '@/features/green-workforce/App';

export default function CleanEnergyCareers() {
  useSeo({
    title: 'Clean Energy Careers | Austin Clean Energy',
    description: 'Explore Texas green job samples, wage comparisons, career ladders, skills practice and workforce demand, with source notes and planning limitations.',
  });
  return (
    <div className="min-h-screen bg-background">
      <PageHeader title="Clean Energy Careers" subtitle="Texas green jobs, career pathways and skills practice." backTo="/austin-at-a-glance" backLabel="Back to Forecasts & Tools" />
      <GreenWorkforce />
    </div>
  );
}