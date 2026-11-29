import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useSeo } from "@/hooks/use-seo";
import MoneyballPolicyDashboard from "@/features/policy-work/MoneyballPolicyDashboard";

const MoneyballPolicyDashboardPage = () => {
  useSeo({
    title: "2027 Texas Climate Policy & Task Manager | Austin Clean Energy",
    description:
      "Compare 17 Texas executive-branch climate initiatives and manage their 68-task 2027 execution plan.",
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
          <strong className="font-semibold text-foreground">Planning assumptions:</strong> scores, gross annual dollar impacts, and GHG reductions are supplied scenario inputs, not verified forecasts, official agency commitments, or guaranteed savings. Dollar impacts do not subtract implementation costs. GHG figures use the workbook’s fixed baseline, not current dashboard weights. Scoring edits last only for this visit; task-plan edits and custom team members are saved in this browser.
        </aside>
      </div>
      <MoneyballPolicyDashboard />
    </div>
  );
};

export default MoneyballPolicyDashboardPage;
