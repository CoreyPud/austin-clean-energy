import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useSeo } from "@/hooks/use-seo";
import MoneyballPolicyDashboard from "@/features/policy-work/MoneyballPolicyDashboard";

const MoneyballPolicyDashboardPage = () => {
  useSeo({
    title: "Moneyball Policy Dashboard | Austin Clean Energy",
    description:
      "Compare Texas executive-branch clean energy initiatives by win probability, expected annual impact, and return on effort.",
  });

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl px-4 pt-4">
        <Link
          to="/austin-at-a-glance"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Austin at a Glance
        </Link>
        <aside className="mt-3 rounded-lg border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground">Planning assumptions:</strong> scores, gross annual dollar impacts, and GHG reductions are supplied scenario inputs, not verified forecasts, official agency commitments, or guaranteed savings. Dollar impacts do not subtract implementation costs. GHG figures use the workbook’s fixed baseline, not current dashboard weights. Changes and added initiatives last only for the current visit.
        </aside>
      </div>
      <MoneyballPolicyDashboard />
    </div>
  );
};

export default MoneyballPolicyDashboardPage;
