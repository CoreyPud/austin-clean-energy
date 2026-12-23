import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Outlet, useLocation, type Location } from "react-router-dom";
import Footer from "./components/Footer";
import ShareWidget from "./components/ShareWidget";
import Index from "./pages/Index";
import AustinAtGlance from "./pages/AustinAtGlance";
import WhatYouCanDo from "./pages/WhatYouCanDo";
import CityOverview from "./pages/CityOverview";
import SolarPermits from "./pages/SolarPermits";
import ContractorPermitTiming from "./pages/ContractorPermitTiming";
import EmbedAreaAnalysis from "./pages/EmbedAreaAnalysis";
import PropertyAssessment from "./pages/PropertyAssessment";
import AustinSolarOptions from "./pages/AustinSolarOptions";
import AustinSolarFinancing from "./pages/AustinSolarFinancing";
import { Navigate } from "react-router-dom";
import InstallationDetail from "./pages/InstallationDetail";
import ImportSolarData from "./pages/ImportSolarData";
import DataSources from "./pages/DataSources";
import FiscalYearStats from "./pages/FiscalYearStats";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import AdminCorrections from "./pages/AdminCorrections";
import AdminKnowledgeBase from "./pages/AdminKnowledgeBase";
import PIRImport from "./pages/PIRImport";
import DataComparison from "./pages/DataComparison";
import SolarMap from "./pages/SolarMap";
import Sitemap from "./pages/Sitemap";
import Guides from "./pages/Guides";
import GuideDetail from "./pages/GuideDetail";
import Contact from "./pages/Contact";
import Unsubscribe from "./pages/Unsubscribe";
import JoinCommunity from "./pages/JoinCommunity";
import AdminVolunteerSignups from "./pages/AdminVolunteerSignups";
import AdminSolarHelpRequests from "./pages/AdminSolarHelpRequests";
import AdminRebateApplications from "./pages/AdminRebateApplications";
import AdminProjectShares from "./pages/AdminProjectShares";
import ProjectPortal from "./pages/ProjectPortal";
import RebateApplications from "./pages/RebateApplications";

import AdminSchemaDocs from "./pages/AdminSchemaDocs";
import NotFound from "./pages/NotFound";
import TrailingSlashRedirect from "./components/TrailingSlashRedirect";
import ScrollToTop from "./components/ScrollToTop";
import EVComparison from "./pages/EVComparison";
import EVProgress from "./pages/EVProgress";
import CleanEnergyPlan from "./pages/CleanEnergyPlan";
import CommercialEnergyPlan from "./pages/CommercialEnergyPlan";
import PropertyViewer from "./pages/PropertyViewer";
import PropertyPage from "./pages/PropertyPage";
import Explore from "./pages/Explore";
import PropertyOverlay from "./pages/PropertyOverlay";
import BuildingEnergyUse from "./pages/BuildingEnergyUse";
import BuildingEnergyUsage from "./pages/BuildingEnergyUsage";
import LoadGrowth from "./pages/LoadGrowth";
import ImportCapacity from "./pages/ImportCapacity";
import PowerMoney from "./pages/PowerMoney";
import PeopleWithPower from "./pages/PeopleWithPower";
import EnergyTimeline from "./pages/EnergyTimeline";
import EnergyEducation from "./pages/EnergyEducation";
import CouncilOverview from "./pages/CouncilOverview";
import CouncilMembers from "./pages/CouncilMembers";
import CouncilMemberDetail from "./pages/CouncilMemberDetail";
import CouncilDecisions from "./pages/CouncilDecisions";
import CouncilVote from "./pages/CouncilVote";
import CleanCanvas from "./pages/CleanCanvas";
import CleanCalendar from "./pages/CleanCalendar";
import PricingPressurePage from "./pages/PricingPressure";
import SecretVoteCoursePage from "./pages/SecretVoteCourse";
import CourseLogin from "./pages/CourseLogin";
import AdminCourseResults from "./pages/AdminCourseResults";
import LoadEstimator from "./pages/LoadEstimator";
import PeakerVsBatteryPage from "./pages/PeakerVsBattery";
import GetsPage from "./pages/Gets";
import CaseForAustinEnergy from "./pages/CaseForAustinEnergy";
import AdminChartGenerator from "./pages/AdminChartGenerator";
import NonprofitSolarLender from "./pages/NonprofitSolarLender";
import KwhCostPage from "./pages/KwhCost";
import AtbOptions from "./pages/AtbOptions";
import PeakerProforma from "./pages/PeakerProforma";
import PeakShavePage from "./pages/PeakShave";
import DemandDistribution from "./pages/DemandDistribution";
import AustinIRPPlanning from "./pages/AustinIRPPlanning";
import AustinLoadZoneOutlook from "./pages/AustinLoadZoneOutlook";
import DigitalTwinMap from "./pages/DigitalTwinMap";
import Rfp2026 from "./pages/Rfp2026";
import CityOfAustinProperty from "./pages/CityOfAustinProperty";
import SolarDetails from "./pages/SolarDetails";
import PermitKpi from "./pages/PermitKpi";
import SolarCrm from "./pages/SolarCrm";
import SolarMarketplace from "./pages/SolarMarketplace";
import CleanEnergyCareers from "./pages/CleanEnergyCareers";
import DataCenterCareers from "./pages/DataCenterCareers";
import SolarPeakPage from "./pages/SolarPeakPage";
import PeakSavingsCalculatorPage from "./pages/PeakSavingsCalculatorPage";
import BuildingLoadCurves from "./pages/BuildingLoadCurves";
import InnovationGapPage from "./pages/InnovationGap";
import RegistryPage from "./features/utility-registry/UtilityRegistryPage";
import MoneyballPolicyDashboardPage from "./pages/MoneyballPolicyDashboard";
import TexasClimatePolicyChatPage from "./pages/TexasClimatePolicyChat";
import { SolarBomPage, SolarDraftPage, SolarFlowPage } from "./pages/SolarSuite";
import LegacyPublicUrlRedirect from "./components/LegacyPublicUrlRedirect";
import { PUBLIC_URL_RENAMES } from "./lib/public-url-renames";

const queryClient = new QueryClient();

const PublicLayout = () => (
  <>
    <Outlet />
    <ShareWidget />
    <Footer />
  </>
);

const AppRoutes = () => {
  const location = useLocation();
  // Set by Explore when it opens a property as an overlay (see PropertyOverlay.tsx). A direct
  // visit to /property/:pid carries no background, so it renders as a normal full page.
  const background = (location.state as { background?: Location } | null)?.background;

  return (
    <>
      <Routes location={background || location}>
        {/* Public pages with footer */}
        <Route element={<PublicLayout />}>
          {Object.keys(PUBLIC_URL_RENAMES).map((path) => (
            <Route key={path} path={path} element={<LegacyPublicUrlRedirect />} />
          ))}
          <Route path="/" element={<Index />} />
          <Route path="/austin-at-a-glance" element={<AustinAtGlance />} />
          <Route path="/what-you-can-do" element={<WhatYouCanDo />} />
          <Route path="/progress-resources" element={<Navigate to="/austin-at-a-glance" replace />} />
          <Route path="/city-overview" element={<CityOverview />} />
          <Route path="/solar-permits" element={<SolarPermits />} />
          <Route path="/solar-permits/contractors" element={<ContractorPermitTiming />} />
          <Route path="/solar-savings-austin" element={<PropertyAssessment />} />
          <Route path="/austin-solar-options" element={<AustinSolarOptions />} />
          <Route path="/austin-solar-financing" element={<AustinSolarFinancing />} />
          <Route path="/solar-savings-austin/:shareSlug" element={<PropertyAssessment />} />
          <Route path="/rebate-applications" element={<RebateApplications />} />
          <Route path="/installation/:id" element={<InstallationDetail />} />
          <Route path="/data-sources" element={<DataSources />} />
          <Route path="/fiscal-year-stats" element={<FiscalYearStats />} />
          <Route path="/decarb-dashboard" element={<SolarMap />} />
          <Route path="/ev-comparison" element={<EVComparison />} />
          <Route path="/ev-progress" element={<EVProgress />} />
          <Route path="/clean-energy-plan" element={<CleanEnergyPlan />} />
          <Route path="/commercial-energy-plan" element={<CommercialEnergyPlan />} />
          <Route path="/council" element={<CouncilOverview />} />
          <Route path="/council-members" element={<CouncilMembers />} />
          <Route path="/council-members/:slug" element={<CouncilMemberDetail />} />
          <Route path="/council-decisions" element={<CouncilDecisions />} />
          <Route path="/council-vote" element={<CouncilVote />} />
          <Route path="/clean-energy-ideas-actions" element={<CleanCanvas />} />
          <Route path="/austin-clean-energy-calendar" element={<CleanCalendar />} />
          <Route path="/council-climate-record" element={<Navigate to="/council" replace />} />
          <Route path="/council-lobbying" element={<Navigate to="/council" replace />} />

          <Route path="/guides" element={<Guides />} />
          <Route path="/guides/:slug" element={<GuideDetail />} />
          <Route path="/sitemap" element={<Sitemap />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/unsubscribe" element={<Unsubscribe />} />
          <Route path="/join-the-community" element={<JoinCommunity />} />
          <Route path="/building-energy-use" element={<BuildingEnergyUse />} />
          <Route path="/building-energy-usage" element={<BuildingEnergyUsage />} />
          <Route path="/load-growth" element={<LoadGrowth />} />
          <Route path="/austin-transmission-capacity-calculator" element={<ImportCapacity />} />
          <Route path="/austin-energy-generation-costs" element={<PowerMoney />} />
          <Route path="/people-with-power" element={<PeopleWithPower />} />
          <Route path="/energy-timeline" element={<EnergyTimeline />} />
          <Route path="/energy-education" element={<EnergyEducation />} />
          <Route path="/pricing-pressure" element={<PricingPressurePage />} />
          <Route path="/course" element={<SecretVoteCoursePage />} />
          <Route path="/course/login" element={<CourseLogin />} />
          <Route path="/load-estimator" element={<LoadEstimator />} />
          <Route path="/peaker-vs-battery" element={<PeakerVsBatteryPage />} />
          <Route path="/grid-enhancing-technologies" element={<GetsPage />} />
          <Route path="/case-for-austin-energy" element={<CaseForAustinEnergy />} />
          <Route path="/nonprofit-solar-lender" element={<NonprofitSolarLender />} />
          <Route path="/austin-electricity-price-arbitrage" element={<KwhCostPage />} />
          <Route path="/clean-energy-technology-database" element={<AtbOptions />} />
          <Route path="/gas-peaker-plant-cost-calculator" element={<PeakerProforma />} />
          <Route path="/peak-shaving-calculator" element={<PeakShavePage />} />
          <Route path="/austin-electricity-demand-map" element={<DemandDistribution />} />
          <Route path="/austin-irp-planning" element={<AustinIRPPlanning />} />
          <Route path="/austin-load-zone-outlook" element={<AustinLoadZoneOutlook />} />
          <Route path="/digital-twin-map" element={<DigitalTwinMap />} />
          <Route path="/austin-der-planning" element={<Rfp2026 />} />
          <Route path="/city-of-austin-property" element={<CityOfAustinProperty />} />
          <Route path="/solar-details" element={<SolarDetails />} />
          <Route path="/austin-permit-kpi" element={<PermitKpi />} />
          <Route path="/solar-crm" element={<SolarCrm />} />
          <Route path="/used-solar-equipment-austin" element={<SolarMarketplace />} />
          <Route path="/clean-energy-careers" element={<CleanEnergyCareers />} />
          <Route path="/data-center-careers" element={<DataCenterCareers />} />
          <Route path="/solar-peak" element={<SolarPeakPage />} />
          <Route path="/peak-savings-irr-calculator" element={<PeakSavingsCalculatorPage />} />
          <Route path="/building-load-curves-battery" element={<BuildingLoadCurves />} />
          <Route path="/innovation-gap" element={<InnovationGapPage />} />
          <Route path="/us-utility-innovation-registry" element={<RegistryPage />} />
          <Route path="/us-utility-innovation-registry/states" element={<RegistryPage />} />
          <Route path="/us-utility-innovation-registry/solar" element={<RegistryPage />} />
          <Route path="/us-utility-innovation-registry/efficiency" element={<RegistryPage />} />
          <Route path="/us-utility-innovation-registry/about" element={<RegistryPage />} />
          <Route path="/texas-climate-policy" element={<MoneyballPolicyDashboardPage />} />
          <Route path="/texas-climate-policy/chat" element={<TexasClimatePolicyChatPage />} />
          <Route path="/texas-climate-policy/chat/:threadId" element={<TexasClimatePolicyChatPage />} />
        </Route>

        {/* Pages without footer */}
        <Route path="/property-viewer" element={<PropertyViewer />} />
        <Route path="/property/:pid/:slug?" element={<PropertyPage />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/embed/area-analysis" element={<EmbedAreaAnalysis />} />
        <Route path="/solar-bom" element={<SolarBomPage />} />
        <Route path="/solar-draft" element={<SolarDraftPage />} />
        <Route path="/solar-flow" element={<SolarFlowPage />} />
        <Route path="/import-solar-data" element={<ImportSolarData />} />
        <Route path="/admin" element={<AdminLogin />} />
        <Route path="/admin/dashboard" element={<AdminDashboard />} />
        <Route path="/admin/corrections" element={<AdminCorrections />} />
        <Route path="/admin/knowledge-base" element={<AdminKnowledgeBase />} />
        <Route path="/admin/pir-import" element={<PIRImport />} />
        <Route path="/admin/data-comparison" element={<DataComparison />} />
        <Route path="/admin/volunteer-signups" element={<AdminVolunteerSignups />} />
        <Route path="/admin/solar-help-requests" element={<AdminSolarHelpRequests />} />
        <Route path="/admin/rebate-applications" element={<AdminRebateApplications />} />
        <Route path="/admin/project-links" element={<AdminProjectShares />} />
        <Route path="/p/:token" element={<ProjectPortal />} />

        <Route path="/admin/schema-docs" element={<AdminSchemaDocs />} />
        <Route path="/admin/agenda-items" element={<CouncilVote admin />} />
        <Route path="/admin/course-results" element={<AdminCourseResults />} />
        <Route path="/admin/chart-generator" element={<AdminChartGenerator />} />

        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>

      {background && (
        <Routes>
          <Route path="/property/:pid/:slug?" element={<PropertyOverlay />} />
        </Routes>
      )}
    </>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ScrollToTop />
        <TrailingSlashRedirect />
        <AppRoutes />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
