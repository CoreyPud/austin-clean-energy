import ArbitrageWindow from "@/components/kwh-cost/ArbitrageWindow";
import PageHeader from "@/components/PageHeader";
import { useSeo } from "@/hooks/use-seo";

export default function KwhCostPage() {
  useSeo({
    title: "Austin Electricity Prices & Battery Arbitrage | Austin Clean Energy",
    description:
      "Explore Austin electricity price spreads and the daily window batteries use to charge low and discharge high.",
  });

  return (
    <>
      <PageHeader backTo="/austin-at-a-glance" backLabel="Back to Austin at a Glance"
        title="kWh Cost"
        subtitle="Explore Austin electricity price spreads and the daily window batteries use to charge low and discharge high."
      />
      <ArbitrageWindow />
    </>
  );
}