import PeakerVsBatteryView from "@/components/peaker-vs-battery/PeakerVsBattery";
import PageHeader from "@/components/PageHeader";
import { useSeo } from "@/hooks/use-seo";

export default function PeakerVsBatteryPage() {
  useSeo({
    title: "Peaker vs. Battery: Austin Dispatch Economics",
    description:
      "Real Austin LZ_AEN price data comparing a 400 MW gas peaker with a 485 MW battery on hours run, revenue, and cost.",
  });

  return (
    <>
      <PageHeader backTo="/austin-at-a-glance" backLabel="Back to Austin at a Glance"
        title="Peaker vs. Battery"
        subtitle="Compare a gas peaker and battery using Austin's real 15-minute electricity prices."
      />
      <PeakerVsBatteryView />
    </>
  );
}
