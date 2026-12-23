import { Link } from "react-router-dom";
import { Home, BarChart3, MapPin, Building2, Database, CalendarDays, Zap, BookOpen, Users, Gauge, TrendingUp, Activity, Network, Lightbulb, ShoppingBag, Sun, Server } from "lucide-react";
import { useSeo } from "@/hooks/use-seo";

const publicPages = [
  {
    path: "/",
    title: "Home",
    description: "Austin's clean energy dashboard — explore solar adoption trends, get personalized recommendations, and track progress.",
    icon: Home,
  },
  {
    path: "/austin-at-a-glance",
    title: "Austin at a Glance",
    description: "Solar and EV growth, energy spending, utility decisions, and Austin's clean energy progress.",
    icon: BarChart3,
  },
  {
    path: "/what-you-can-do",
    title: "What You Can Do",
    description: "Explore solar savings, compare electric and gas vehicles, and build a personalized clean energy plan.",
    icon: Home,
  },
  {
    path: "/city-overview",
    title: "City Overview",
    description: "City-wide solar installation statistics, year-over-year trends, and quarterly comparisons.",
    icon: BarChart3,
  },
  {
    path: "/solar-permits",
    title: "Austin Solar Permits",
    description: "Search permit addresses, system sizes, recorded property owners, contractors, and project details.",
    icon: Database,
  },
  {
    path: "/solar-savings-austin",
    title: "Calculate Solar Savings in Austin",
    description: "Address-driven profile: neighborhood snapshot, solar potential, savings, council member, and recommendations.",
    icon: Home,
  },
  {
    path: "/fiscal-year-stats",
    title: "Fiscal Year Stats",
    description: "Solar permit data broken down by City of Austin fiscal year periods.",
    icon: CalendarDays,
  },
  {
    path: "/guides",
    title: "Clean Energy Guide",
    description: "Your complete guide to Austin's clean energy programs, rebates, and resources.",
    icon: BookOpen,
  },
  {
    path: "/decarb-dashboard",
    title: "Austin's Decarb Dashboard",
    description: "Interactive Austin Energy Power Simulator for exploring decarbonization scenarios.",
    icon: Zap,
  },
  {
    path: "/data-sources",
    title: "Data Sources & Methodology",
    description: "Detailed documentation of data sources, calculation methods, and update frequencies used across the site.",
    icon: Database,
  },
  {
    path: "/building-energy-use",
    title: "Commercial Building Energy Use",
    description: "How Austin tracks commercial building energy performance through the ECAD ordinance.",
    icon: Gauge,
  },
  {
    path: "/building-energy-usage",
    title: "Building Energy Usage",
    description: "Estimated annual energy load of newly permitted Austin buildings by property type.",
    icon: Gauge,
  },
  {
    path: "/load-growth",
    title: "Austin Load Growth Projections",
    description: "How building permits and EV registrations are driving Austin's electric load growth since 2020.",
    icon: TrendingUp,
  },
  {
    path: "/city-of-austin-property",
    title: "City of Austin Property",
    description: "Map of City facilities with a first-pass estimate of how much rooftop solar could fit on each building.",
    icon: Building2,
  },
  {
    path: "/austin-der-planning",
    title: "Austin DER Planning",
    description: "Candidate battery sites ranked by existing solar and ZIP-level new load, with a map and ranked table.",
    icon: TrendingUp,
  },
  {
    path: "/load-estimator",
    title: "Austin Load Growth Estimator",
    description: "Build a scenario for how housing, data centers, industry, EV fleets, and planned development affect peak demand.",
    icon: Gauge,
  },
  {
    path: "/peaker-vs-battery",
    title: "Peaker vs. Battery",
    description: "Real Austin price data comparing a gas peaker with a battery on hours run, revenue, and cost.",
    icon: Gauge,
  },
  {
    path: "/gas-peaker-plant-cost-calculator",
    title: "Gas Peaker Proforma",
    description: "Interactive financial model for a natural gas peaker in ERCOT South.",
    icon: Gauge,
  },
  {
    path: "/austin-electricity-demand-map",
    title: "Demand Distribution",
    description: "Map of estimated electricity demand by building type and size.",
    icon: Gauge,
  },
  {
    path: "/austin-irp-planning",
    title: "Austin IRP Planning",
    description: "Resource-planning inputs, system costs, resource mix, and capacity balance with source notes.",
    icon: Network,
  },
  {
    path: "/digital-twin-map",
    title: "Digital Twin Map",
    description: "Hourly Austin Energy sources, allocated substation flows and commercial-building demand in a schematic map.",
    icon: Network,
  },
  {
    path: "/austin-load-zone-outlook",
    title: "Austin Load Zone Outlook",
    description: "Wholesale price scenarios, supply investments, and large-load projects with a map and source notes.",
    icon: TrendingUp,
  },
  {
    path: "/innovation-gap",
    title: "Innovation Gap",
    description: "Austin Energy program milestones compared with peer utilities, with timelines and source citations.",
    icon: Zap,
  },
  {
    path: "/us-utility-innovation-registry",
    title: "US Utility Innovation Registry",
    description: "Utility pilots, state profiles, solar adoption and efficiency funding across the US.",
    icon: Zap,
  },
  {
    path: "/peak-shaving-calculator",
    title: "Peak Shave Calculator",
    description: "Estimate how a battery can shave peak demand and cut demand charges.",
    icon: Gauge,
  },
  {
    path: "/grid-enhancing-technologies",
    title: "GETs vs. Peaker",
    description: "How grid-enhancing technologies compare with a gas peaker for adding grid capacity.",
    icon: Gauge,
  },
  {
    path: "/case-for-austin-energy",
    title: "The Case for Austin Energy",
    description: "How Austin's municipal utility compares to deregulated Texas markets on price, reliability, mix, and city revenue.",
    icon: Gauge,
  },
  {
    path: "/nonprofit-solar-lender",
    title: "Non-Profit Solar Bridge Loan Calculator",
    description: "Model a 25-year non-profit solar pro forma with the Austin Energy rebate, IRS Direct Pay, and a bridge loan.",
    icon: Gauge,
  },
  {
    path: "/clean-energy-technology-database",
    title: "Clean Energy Technology Database",
    description: "Browse and filter NREL's projected costs for solar, wind, storage, gas and more.",
    icon: Zap,
  },
  {
    path: "/austin-electricity-price-arbitrage",
    title: "kWh Cost",
    description: "Explore Austin electricity price spreads and the daily arbitrage window batteries use.",
    icon: Zap,
  },
  {
    path: "/course",
    title: "The Grid Primer Course",
    description: "An interactive course on the Texas grid, electricity prices, and Austin's energy decisions.",
    icon: Zap,
  },
  {
    path: "/austin-transmission-capacity-calculator",
    title: "Austin Energy Import Capacity",
    description: "Model Austin's Total Transfer Capability (TTC) and see when ERCOT price separation triggers.",
    icon: Activity,
  },
  {
    path: "/people-with-power",
    title: "People With Power",
    description: "Which Austin Energy general manager was in office when each type of fuel first entered the portfolio.",
    icon: Users,
  },
  {
    path: "/energy-timeline",
    title: "Energy Timeline",
    description: "Eight years of Austin Energy decisions leading up to the May 2026 closed-session gas peaker approval.",
    icon: CalendarDays,
  },
  {
    path: "/energy-education",
    title: "Energy Education",
    description: "Self-paced quiz on Austin utility finance, generation economics, water rates, mobility funding, and demand response.",
    icon: BookOpen,
  },
  {
    path: "/join-the-community",
    title: "Join the Community",
    description: "Sign up to join the Austin Clean Energy volunteer Slack community.",
    icon: Users,
  },
  {
    path: "/clean-energy-plan",
    title: "Residential Clean Energy Plan",
    description: "A personalized clean energy plan for Austin homeowners, with rebates and savings.",
    icon: Home,
  },
  {
    path: "/commercial-energy-plan",
    title: "Commercial Clean Energy Plan",
    description: "Rebates, demand response, and savings returns for Austin commercial buildings.",
    icon: Building2,
  },
  {
    path: "/ev-comparison",
    title: "EV vs. Gas Comparison",
    description: "Compare electric and gas vehicle costs for Austin drivers.",
    icon: Zap,
  },
  {
    path: "/ev-progress",
    title: "EV Progress",
    description: "Electric vehicle adoption trends in Austin.",
    icon: TrendingUp,
  },
  {
    path: "/council",
    title: "Council & Utility Oversight",
    description: "Austin City Council members, votes, and campaign finance related to energy decisions.",
    icon: Users,
  },
  {
    path: "/council-decisions",
    title: "Council Energy Decisions",
    description: "A record of Austin City Council decisions on energy and utility policy.",
    icon: CalendarDays,
  },
  {
    path: "/used-solar-equipment-austin",
    title: "Used Solar Equipment Marketplace",
    description: "Community listings of used solar panels, inverters, batteries and hardware around Austin.",
    icon: ShoppingBag,
  },
  {
    path: "/clean-energy-careers",
    title: "Clean Energy Careers",
    description: "Texas green job samples, wage comparisons, career pathways, skills practice and demand projections.",
    icon: BookOpen,
  },
  {
    path: "/data-center-careers",
    title: "Data Center Careers",
    description: "Reported Texas data center construction and permanent job plans, local hiring estimates and limitations.",
    icon: Server,
  },
  {
    path: "/solar-peak",
    title: "Solar Peak: Austin in 15 Minutes",
    description: "Compare local solar buildouts with estimated Austin demand in 15-minute steps, with battery and circuit limits.",
    icon: Sun,
  },
  {
    path: "/austin-clean-energy-calendar",
    title: "Clean Calendar",
    description: "Community calendar of Austin clean energy meetings, deadlines, workshops and campaigns.",
    icon: CalendarDays,
  },
  {
    path: "/clean-energy-ideas-actions",
    title: "Clean Canvas",
    description: "Community clean energy ideas with supporting resources, voting, and discussion.",
    icon: Lightbulb,
  },
  {
    path: "/texas-climate-policy",
    title: "Moneyball Policy Dashboard",
    description: "Rank Texas clean energy policy initiatives by win probability, expected impact, and return on effort.",
    icon: TrendingUp,
  },
  {
    path: "/pricing-pressure",
    title: "Load Zone Pricing Pressure",
    description: "Austin Energy's fleet-wide adverse basis cost per MWh, 2018-2026, with projections.",
    icon: TrendingUp,
  },
  {
    path: "/contact",
    title: "Contact",
    description: "Get in touch with the Austin Clean Energy Initiative.",
    icon: Users,
  },
];

const Sitemap = () => {
  useSeo({
    title: "Sitemap",
    description: "Complete list of all pages on the Austin Clean Energy dashboard.",
  });
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="mb-8">
          <Link to="/" className="text-sm text-primary hover:underline">
            ← Back to Home
          </Link>
        </div>

        <h1 className="text-3xl font-bold text-foreground mb-2">Sitemap</h1>
        <p className="text-muted-foreground mb-10">
          All public pages on Austin Clean Energy Tracker.
        </p>

        <div className="grid gap-4">
          {publicPages.map((page) => {
            const Icon = page.icon;
            return (
              <Link
                key={page.path}
                to={page.path}
                className="group flex items-start gap-4 p-4 rounded-lg border border-border bg-card hover:bg-accent/50 transition-colors"
              >
                <div className="mt-0.5 p-2 rounded-md bg-primary/10 text-primary group-hover:bg-primary/20 transition-colors">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                    {page.title}
                  </h2>
                  <p className="text-sm text-muted-foreground mt-0.5">
                    {page.description}
                  </p>
                  <span className="text-xs text-muted-foreground/60 mt-1 block">
                    {page.path}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Sitemap;
