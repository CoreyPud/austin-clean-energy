import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useSeo } from "@/hooks/use-seo";
import PvWattsAdminSettings from "@/features/solar-details/PvWattsAdminSettings";

// Public for testing; a sign-in will be placed in front of this page later, so it stays out of search results and the sitemap.
export default function SolarDetails() {
  useSeo({
    title: "Solar Details | Austin Clean Energy",
    description: "Detailed solar production settings: weather, system, losses, equipment spec sheets, a test run and a run on a real Google-measured roof.",
  });
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-[1040px] px-4 pt-4">
        <Link to="/solar-savings-austin" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back to Solar Savings
        </Link>
        <p className="mt-3 text-2xl font-bold text-foreground">Solar Details</p>
        <aside className="mt-2 rounded-lg border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
          <strong className="font-semibold text-foreground">Test page.</strong> Detailed Solar combines Google's roof and shade data with a simplified PVWatts-style production model and published Austin Camp Mabry TMY3 monthly sunshine and temperature. It is not NREL's official PVWatts calculator or a forecast. Annual output is the sum of monthly output; it does not change the solar proposal tool's numbers. Settings and the equipment library are saved only in this browser. Uploaded spec sheets are sent to an AI service to be read; check every value against the printed sheet.
        </aside>
      </div>
      <PvWattsAdminSettings />
    </div>
  );
}
