import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import SolarPeak from "@/components/solar-peak/SolarPeak";
import { useSeo } from "@/hooks/use-seo";
import "./SolarPeakPage.css";

export default function SolarPeakPage() {
  useSeo({
    title: "Solar Peak: Austin Solar in 15 Minutes | Austin Clean Energy",
    description: "Explore when local solar could exceed Austin's estimated demand, how much battery storage would help, and the limits of neighborhood circuits.",
  });

  return (
    <div className="solar-peak-page pt-4">
      <div className="mx-auto max-w-[920px] px-4">
        <Link to="/austin-at-a-glance" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />
          Back to Forecasts &amp; Tools
        </Link>
      </div>
      <SolarPeak />
    </div>
  );
}
