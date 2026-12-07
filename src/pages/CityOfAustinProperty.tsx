import CityPropertyMap from "@/features/city-properties/CityPropertyMap";
import { useSeo } from "@/hooks/use-seo";

export default function CityOfAustinProperty() {
  useSeo({
    title: "City of Austin Property Solar Map | Austin Clean Energy",
    description: "Interactive map of 222 City of Austin facilities with a first-pass estimate of how much rooftop solar could fit on each building.",
  });
  return <CityPropertyMap />;
}
