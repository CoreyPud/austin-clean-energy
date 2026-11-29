import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Trophy,
  Sliders,
  RotateCcw,
  Plus,
  Search,
  ArrowUpDown,
  DollarSign,
  TrendingUp,
  Scale,
  CheckCircle2,
  Info,
  X
} from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { MetricHelp, PolicyMethodology } from './MetricHelp';
import { INITIATIVE_CONTEXT, GHG_SOURCE, GHG_SHEET, formatGhg } from './initiative-context';

export interface Initiative {
  id: number;
  title: string;
  policyArea: string;
  venue: string;
  L: number; // Legal Authority (0-100)
  D: number; // Decision-Maker Alignment (0-100)
  F: number; // Low Opposition Friction (0-100)
  R: number; // Operational Readiness (0-100)
  impactM: number; // Midpoint Annual Dollar Impact ($M/yr)
  effort: number; // Launch Effort & Cost Score (1.0 - 5.0)
  problem: string;
  solution: string;
  whoItHelps: string;
  rationale: string;
}

const INITIAL_INITIATIVES: Initiative[] = [
  {
    id: 9,
    title: 'Strategic Agency Appointments (TCEQ Chair & PUCT/ERCOT Boards)',
    policyArea: 'Climate Budget & Finance / Governance',
    venue: 'Office of the Governor (Gov-elect Gina Hinojosa)',
    L: 95,
    D: 95,
    F: 60,
    R: 90,
    impactM: 5000.0,
    effort: 1.5,
    problem: 'Legacy agency leadership has slowed air-permitting enforcement, industrial water oversight, and distributed clean-energy integration.',
    solution: 'Appoint reform-minded leaders to the TCEQ Chairmanship (opening Aug 2027) and vacant PUCT/ERCOT board seats.',
    whoItHelps: 'All 31M+ Texans affected by air quality, water availability, and electricity reliability/rates.',
    rationale: 'Highest-leverage executive action (#1 ROE): unlocks $5B+ in downstream clean energy and grid modernization alignment with minimal direct staff cost.'
  },
  {
    id: 1,
    title: 'Day-One Ratepayer & Grid Affordability Executive Directive',
    policyArea: 'Clean Electricity Affordability',
    venue: 'Office of the Governor (Gov-elect Gina Hinojosa)',
    L: 95,
    D: 98,
    F: 70,
    R: 95,
    impactM: 2250.0,
    effort: 1.5,
    problem: 'Hyperscale data centers and industrial loads threaten to socialize billions in new transmission costs onto residential ratepayers.',
    solution: 'Issue a Day-One Executive Directive instructing PUCT and ERCOT to prioritize large-load cost allocation and audit retail bill-credit pricing traps.',
    whoItHelps: '11M+ Texas residential households (~26M+ residents) and small businesses across ERCOT.',
    rationale: 'Single-executive Day-One directive requiring zero new legislation and minimal staff cost; sets PUCT/ERCOT priorities immediately.'
  },
  {
    id: 10,
    title: "Governor's Economic Development (EDT / JETI) Clean Power & Water Criteria",
    policyArea: 'Climate Budget & Finance',
    venue: "Governor's Office of Economic Development & Tourism (EDT)",
    L: 88,
    D: 92,
    F: 60,
    R: 80,
    impactM: 1000.0,
    effort: 2.0,
    problem: 'State economic development grants and JETI tax abatements subsidize massive data center/industrial projects without clean energy or water safeguards.',
    solution: 'Update EDT and JETI grant/incentive scoring criteria to require clean-energy matching, closed-loop cooling, and ERCOT curtailment participation.',
    whoItHelps: '15M+ Texans in fast-growing industrial and water-stressed metro/rural corridors.',
    rationale: 'Administrative scoring update to state incentive grants; requires clean power matching and closed-loop cooling with low launch cost.'
  },
  {
    id: 2,
    title: 'Large-Load & Data Center "Pay-Their-Own-Way" Tariff Rules',
    policyArea: 'Clean Electricity Affordability',
    venue: 'Public Utility Commission of Texas (PUCT) & ERCOT',
    L: 85,
    D: 80,
    F: 55,
    R: 80,
    impactM: 2000.0,
    effort: 4.0,
    problem: 'Under current Transmission Cost of Service (TCOS) rules, 75MW+ data center interconnections socialize high-voltage grid build-out costs across retail ratepayers.',
    solution: 'Revise PUCT TCOS recovery and large-load interconnection rules so 75MW+ loads fund dedicated transmission upgrades and co-located clean generation/BESS.',
    whoItHelps: '11M+ ERCOT residential accounts and ~1.5M small commercial meters.',
    rationale: 'Massive dollar impact ($2.0B/yr) under existing PURA/SB 6 authority, though it requires contested PUCT tariff litigation against hyperscale intervenors.'
  },
  {
    id: 3,
    title: 'Standardized VPP & K–12 School/Commercial BESS Market Rules',
    policyArea: 'Clean Electricity Affordability',
    venue: 'PUCT, ERCOT & Municipal Utilities (Austin Energy, CPS Energy)',
    L: 85,
    D: 82,
    F: 75,
    R: 75,
    impactM: 1400.0,
    effort: 3.0,
    problem: 'Distributed batteries at homes, schools, and businesses sit idle or face friction participating in ERCOT wholesale/ancillary markets during summer peaks.',
    solution: 'Finalize standardized PUCT/ERCOT Virtual Power Plant (VPP) aggregation protocols and municipal VPP tariffs to dispatch distributed BESS during top 100 peak hours.',
    whoItHelps: '11M+ households (lower wholesale peaks), 1,200+ school districts, and 50,000+ BESS owners.',
    rationale: 'Strong ratepayer and school support paired with active ERCOT aggregation protocols; moderate technical rulemaking lift.'
  },
  {
    id: 4,
    title: 'SECO Direct-Pay Bridge Loan Facility for K–12 Schools & Cities',
    policyArea: 'Climate Budget & Finance',
    venue: 'Texas Comptroller (Sarah Eckhardt) / SECO',
    L: 92,
    D: 95,
    F: 85,
    R: 85,
    impactM: 525.0,
    effort: 2.0,
    problem: 'Public school districts and cities qualify for 30–50% IRS Sec. 6417 Direct Pay cash rebates on solar+BESS, but lack upfront capital to bridge the 12–18 month IRS lag.',
    solution: 'Dedicate revolving funds inside SECO LoanSTAR to provide 0%–2% short-term bridge loans repaid via IRS Direct Pay checks, with net CapEx paid from Day-1 bill savings.',
    whoItHelps: '5.5M Texas K–12 public school students, ~1,200 school districts, and local taxpayers.',
    rationale: 'Unilateral Comptroller administrative rule inside existing LoanSTAR revolving fund; 90.5% Win Probability with strong school board backing.'
  },
  {
    id: 5,
    title: 'Ban Deceptive 1,000 kWh Bill-Credit Cliffs & Rate Transparency',
    policyArea: 'Clean Electricity Affordability',
    venue: 'Public Utility Commission of Texas (PUCT)',
    L: 85,
    D: 80,
    F: 50,
    R: 75,
    impactM: 1100.0,
    effort: 4.0,
    problem: 'Predatory Retail Electric Provider (REP) plans advertise low rates only inside a narrow 1,000–1,250 kWh band, penalizing renters and families during hot summer AC peaks.',
    solution: 'Enforce PUCT consumer protection rulemaking banning artificial bill-credit cliffs and mandating standardized, transparent flat or Time-of-Use (TOU) rates.',
    whoItHelps: '8.5M competitive ERCOT residential households, renters, and fixed-income seniors.',
    rationale: 'Clear PUCT consumer protection authority, but faces intense Retail Electric Provider (REP) lobbying and contested rulemaking.'
  },
  {
    id: 11,
    title: 'State–Muni Clean Energy, VPP & Resilience Hub Compact',
    policyArea: 'Clean Electricity Affordability',
    venue: 'Office of the Governor, SECO, Austin Energy, CPS Energy & Major Cities',
    L: 95,
    D: 92,
    F: 88,
    R: 85,
    impactM: 425.0,
    effort: 2.0,
    problem: 'State agencies and municipal utilities operate in silos, missing opportunities to replicate municipal solar/BESS tariffs and co-fund neighborhood resilience hubs.',
    solution: 'Launch a formal State–Municipal Compact connecting SECO/TDEM with Austin Energy, CPS Energy, and major cities to standardize VPP tariffs and equip schools as resilience hubs.',
    whoItHelps: '14M+ residents across Austin, San Antonio, Houston, Dallas, and El Paso.',
    rationale: 'Highest Win Probability (91.2%) because aligned municipal utilities and state offices can launch immediately via MOUs.'
  },
  {
    id: 7,
    title: 'Off-Grid Flare-to-Compute & Stranded-Gas Microgrids',
    policyArea: 'Clean Electricity Affordability / Methane',
    venue: 'TCEQ, Railroad Commission (RRC) & Comptroller',
    L: 80,
    D: 72,
    F: 82,
    R: 65,
    impactM: 650.0,
    effort: 3.0,
    problem: 'Permian pipeline bottlenecks cause operators to flare stranded gas while 100+ MW data centers strain ERCOT; slow TCEQ permits and tax forms stall on-site capture.',
    solution: 'Create a 30-day TCEQ Permit-by-Rule fast-track for modular generators replacing active flares, paired with a 1-page RRC/Comptroller certificate for Tax Code § 201.061.',
    whoItHelps: '2.5M Permian/West Texas residents (cleaner air), 11M ERCOT households (grid relief), and oil/gas + compute operators.',
    rationale: 'Rare coalition uniting oil/gas producers, AI compute builders, and ratepayers; requires multi-agency coordination across TCEQ, RRC, and Comptroller.'
  },
  {
    id: 12,
    title: 'TCEQ Transportation Electrification (TxVEMP / TERP) Acceleration',
    policyArea: 'Clean Transportation',
    venue: 'Texas Commission on Environmental Quality (TCEQ)',
    L: 90,
    D: 70,
    F: 75,
    R: 80,
    impactM: 450.0,
    effort: 2.5,
    problem: 'Hundreds of millions in Volkswagen Settlement (TxVEMP) and TERP heavy-duty clean transportation grants suffer from slow application cycles and payout bottlenecks.',
    solution: 'Streamline TCEQ grant scoring and fast-track payouts for electric school buses, municipal transit fleets, and port drayage trucks along I-35, I-10, and I-45.',
    whoItHelps: '12M+ Texans living near major highway freight corridors and ports, plus school districts.',
    rationale: 'Funds are already appropriated; administrative grant-scoring and payout speedups require moderate agency staff coordination.'
  },
  {
    id: 13,
    title: 'State SmartBuy / BuyBoard Turnkey Solar+BESS & EV Procurement',
    policyArea: 'Climate Budget & Finance / Clean Transportation',
    venue: 'Texas Comptroller (SmartBuy / DIR) & TASB BuyBoard',
    L: 92,
    D: 92,
    F: 85,
    R: 80,
    impactM: 175.0,
    effort: 1.5,
    problem: 'Smaller school districts and rural cities pay 20–30% extra in soft costs because they lack in-house engineers to run complex solar+BESS and EV fleet RFPs.',
    solution: 'Establish pre-competed, standardized statewide cooperative procurement contracts with transparent $/W pricing, Domestic Content tax-bonus verification, and TCO scoring.',
    whoItHelps: '800+ rural and mid-sized school districts and 254 Texas counties.',
    rationale: 'Low-effort cooperative contracting upgrade eliminating 20–30% soft costs for rural ISDs and counties.'
  },
  {
    id: 15,
    title: 'Insurance & Climate Resilience: Fortified Roof & BESS Credits',
    policyArea: 'Insurance & Climate Resilience',
    venue: 'Texas Department of Insurance (TDI) & TDEM',
    L: 70,
    D: 60,
    F: 55,
    R: 60,
    impactM: 650.0,
    effort: 4.5,
    problem: 'Surging Texas homeowners insurance premiums driven by hail, wind, and grid outages fail to discount homes equipped with fortified roofs and backup solar+storage.',
    solution: 'Issue TDI actuarial guidance encouraging property insurers to offer discounts for IBHS Fortified roofs and islandable solar+BESS paired with TDEM mitigation grants.',
    whoItHelps: '6.5M+ Texas owner-occupied households facing rising property insurance premiums.',
    rationale: 'Heavy property-insurer lobbying and statutory limits on mandatory rate discounts make this a higher-effort, lower-odds play for a 1-year contract.'
  },
  {
    id: 14,
    title: 'RRC Orphaned & High-Leaking Marginal Well Prioritization',
    policyArea: 'Methane / Environmental Remediation',
    venue: 'Railroad Commission of Texas (Commissioner-elect Jon Rosenthal)',
    L: 75,
    D: 45,
    F: 70,
    R: 75,
    impactM: 300.0,
    effort: 3.5,
    problem: 'Tens of thousands of inactive and orphaned wells leak chronic methane and threaten groundwater, while plugging programs often lack aerial plume targeting.',
    solution: 'Use RRC FY 2027–2031 Strategic Plan implementation and federal IIJA orphaned-well funds to target top-leaking wells via infrared/aerial plume data and SB 1150 bonding.',
    whoItHelps: '3M+ rural landowners, agricultural producers, groundwater districts, and oilfield communities.',
    rationale: 'Lower win probability (65.0%) because Rosenthal is 1 of 3 commissioners until future cycles; relies on persuasion and IIJA targeting.'
  },
  {
    id: 8,
    title: 'Enforce & Expand Zero-Routine-Flaring Lease Rules on State Lands',
    policyArea: 'Climate Budget & Finance / Methane',
    venue: 'Texas General Land Office (Land Commissioner-elect Benjamin Flores)',
    L: 95,
    D: 95,
    F: 68,
    R: 85,
    impactM: 85.0,
    effort: 1.5,
    problem: 'Routine flaring and venting on state mineral leases wastes public school royalty revenue and releases potent near-term methane pollution.',
    solution: 'Tighten GLO lease-extension approvals to deny Statewide Rule 32 flaring exceptions on 13M acres of state lands unless operators connect to pipelines or deploy on-site capture.',
    whoItHelps: '5.5M Texas public school students (Permanent School Fund beneficiaries) and Permian/Gulf Coast communities.',
    rationale: 'Direct contractual/mineral-lease authority over 13M state acres; very low effort to tighten lease-extension rules.'
  },
  {
    id: 6,
    title: '30-Day Fast-Track Interconnection for Public Schools & Munis',
    policyArea: 'Clean Electricity Affordability',
    venue: 'PUCT & Municipal Utilities (Austin Energy, CPS Energy)',
    L: 80,
    D: 78,
    F: 65,
    R: 70,
    impactM: 112.5,
    effort: 3.0,
    problem: 'Public school and municipal solar+storage projects under 2 MW face multi-month utility engineering reviews, custom study fees, and punitive demand charges.',
    solution: 'Mandate a binding 30-day fast-track interconnection review, standardized agreement, and storage-friendly TOU tariffs for public schools and local governments.',
    whoItHelps: '5.5M K–12 students and municipal facility users statewide.',
    rationale: 'Achievable via PUCT/muni interconnection tariff updates; strongest when bundled with VPP and SECO LoanSTAR bridge financing.'
  }
];

export default function MoneyballPolicyDashboard() {
  const [initiatives, setInitiatives] = useState<Initiative[]>(INITIAL_INITIATIVES);
  const [weights, setWeights] = useState({ L: 35, D: 30, F: 20, R: 15 });
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'roe' | 'ev' | 'pWin' | 'impactM'>('roe');
  const [selectedInitiative, setSelectedInitiative] = useState<Initiative | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const topScrollRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const syncingScrollRef = useRef<'top' | 'table' | null>(null);
  const [tableScrollWidth, setTableScrollWidth] = useState(0);

  useEffect(() => {
    const table = tableRef.current;
    if (!table) return;
    const updateWidth = () => setTableScrollWidth(table.scrollWidth);
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(table);
    return () => observer.disconnect();
  }, []);

  const handleTopScroll = () => {
    if (syncingScrollRef.current === 'table') return;
    if (!topScrollRef.current || !tableScrollRef.current) return;
    if (tableScrollRef.current.scrollLeft === topScrollRef.current.scrollLeft) return;
    syncingScrollRef.current = 'top';
    tableScrollRef.current.scrollLeft = topScrollRef.current.scrollLeft;
    requestAnimationFrame(() => {
      if (syncingScrollRef.current === 'top') syncingScrollRef.current = null;
    });
  };

  const handleTableScroll = () => {
    if (syncingScrollRef.current === 'top') return;
    if (!topScrollRef.current || !tableScrollRef.current) return;
    if (topScrollRef.current.scrollLeft === tableScrollRef.current.scrollLeft) return;
    syncingScrollRef.current = 'table';
    topScrollRef.current.scrollLeft = tableScrollRef.current.scrollLeft;
    requestAnimationFrame(() => {
      if (syncingScrollRef.current === 'table') syncingScrollRef.current = null;
    });
  };

  // New initiative form state
  const [newForm, setNewForm] = useState({
    title: '',
    policyArea: 'Clean Electricity Affordability',
    venue: '',
    L: 85,
    D: 85,
    F: 70,
    R: 80,
    impactM: 500,
    effort: 2.0,
    problem: '',
    solution: '',
    whoItHelps: '',
    rationale: ''
  });

  const weightSum = weights.L + weights.D + weights.F + weights.R;

  const computedList = useMemo(() => {
    const norm = weightSum > 0 ? weightSum : 100;
    const enriched = initiatives.map((item) => {
      const pWin =
        (item.L * (weights.L / norm) +
          item.D * (weights.D / norm) +
          item.F * (weights.F / norm) +
          item.R * (weights.R / norm)) /
        100;
      const evM = pWin * item.impactM;
      const roe = item.effort > 0 ? evM / item.effort : 0;
      return { ...item, pWin, evM, roe };
    });

    // Assign ROE Rank based on overall ROE
    const sortedByRoe = [...enriched].sort((a, b) => b.roe - a.roe);
    const rankMap = new Map<number, number>();
    sortedByRoe.forEach((item, idx) => rankMap.set(item.id, idx + 1));

    return enriched
      .map((item) => ({ ...item, roeRank: rankMap.get(item.id) || 0 }))
      .filter((item) => {
        const matchesArea = areaFilter === 'All' || item.policyArea.includes(areaFilter);
        const q = searchQuery.toLowerCase();
        const matchesSearch =
          !q ||
          item.title.toLowerCase().includes(q) ||
          item.venue.toLowerCase().includes(q) ||
          item.policyArea.toLowerCase().includes(q);
        return matchesArea && matchesSearch;
      })
      .sort((a, b) => b[sortBy] - a[sortBy]);
  }, [initiatives, weights, weightSum, searchQuery, areaFilter, sortBy]);

  const portfolioStats = useMemo(() => {
    const totalImpact = computedList.reduce((sum, i) => sum + i.impactM, 0);
    const totalEv = computedList.reduce((sum, i) => sum + i.evM, 0);
    const avgPWin =
      computedList.length > 0
        ? (computedList.reduce((sum, i) => sum + i.pWin, 0) / computedList.length) * 100
        : 0;
    const avgEffort =
      computedList.length > 0
        ? computedList.reduce((sum, i) => sum + i.effort, 0) / computedList.length
        : 0;
    return { totalImpact, totalEv, avgPWin, avgEffort };
  }, [computedList]);

  const updateField = (id: number, field: keyof Initiative, value: number) => {
    setInitiatives((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
    if (selectedInitiative && selectedInitiative.id === id) {
      setSelectedInitiative({ ...selectedInitiative, [field]: value });
    }
  };

  const resetDefaults = () => {
    setInitiatives(INITIAL_INITIATIVES);
    setWeights({ L: 35, D: 30, F: 20, R: 15 });
    setSearchQuery('');
    setAreaFilter('All');
    setSortBy('roe');
  };

  const handleAddInitiative = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.title.trim()) return;
    const nextId = Math.max(0, ...initiatives.map((i) => i.id)) + 1;
    setInitiatives((prev) => [{ id: nextId, ...newForm }, ...prev]);
    setShowAddModal(false);
    setNewForm({
      title: '',
      policyArea: 'Clean Electricity Affordability',
      venue: '',
      L: 85,
      D: 85,
      F: 70,
      R: 80,
      impactM: 500,
      effort: 2.0,
      problem: '',
      solution: '',
      whoItHelps: '',
      rationale: ''
    });
  };

  return (
    <div className="bg-background px-4 pb-10 pt-6 text-foreground md:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-primary">
              <Trophy className="w-4 h-4" />
              <span>2027 TEXAS EXECUTIVE-BRANCH CLIMATE STRATEGY • SABERMETRIC DECISION ENGINE</span>
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              Moneyball Policy Probability & Return-on-Effort (ROE) Matrix
            </h1>
            <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
              Quantifies 12-month executive execution odds <span className="text-foreground font-medium">P(Win)</span>, risk-adjusted Expected Value <span className="text-foreground font-medium">(EV)</span>, and <span className="text-primary font-medium">Return-on-Effort (ROE)</span> across Texas agencies without waiting on new legislation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition"
            >
              <Plus className="w-4 h-4" />
              Add Initiative
            </button>
            <button
              onClick={resetDefaults}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-muted hover:bg-muted/80 text-foreground font-medium text-sm border border-border transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Baseline
            </button>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-card border border-border rounded-xl shadow-sm p-4">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <MetricHelp metric="totalImpact">Unadjusted Annual Impact Pool</MetricHelp>
              <DollarSign className="w-4 h-4 text-secondary" />
            </div>
            <div className="text-2xl font-bold text-foreground mt-1.5">
              ${(portfolioStats.totalImpact / 1000).toFixed(2)}B <span className="text-sm font-normal text-muted-foreground">/ yr</span>
            </div>
            <div className="text-sm text-muted-foreground mt-1">Across {computedList.length} filtered executive levers</div>
          </div>

          <div className="bg-card border border-primary/30 rounded-xl p-4">
            <div className="flex items-center justify-between text-sm text-primary">
              <MetricHelp metric="totalEv">Risk-Adjusted Expected Value (EV)</MetricHelp>
              <TrendingUp className="w-4 h-4 text-primary" />
            </div>
            <div className="text-2xl font-bold text-primary mt-1.5">
              ${(portfolioStats.totalEv / 1000).toFixed(2)}B <span className="text-sm font-normal text-muted-foreground">/ yr</span>
            </div>
            <div className="text-sm text-muted-foreground mt-1">Probability-weighted annual savings & capital</div>
          </div>

          <div className="bg-card border border-border rounded-xl shadow-sm p-4">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <MetricHelp metric="avgPWin">Portfolio Avg Win Probability</MetricHelp>
              <CheckCircle2 className="w-4 h-4 text-accent" />
            </div>
            <div className="text-2xl font-bold text-foreground mt-1.5">
              {portfolioStats.avgPWin.toFixed(1)}%
            </div>
            <div className="text-sm text-muted-foreground mt-1">12-month administrative execution odds</div>
          </div>

          <div className="bg-card border border-border rounded-xl shadow-sm p-4">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <MetricHelp metric="avgEffort">Avg Launch Effort Score (E)</MetricHelp>
              <Scale className="w-4 h-4 text-secondary" />
            </div>
            <div className="text-2xl font-bold text-foreground mt-1.5">
              {portfolioStats.avgEffort.toFixed(1)} <span className="text-sm font-normal text-muted-foreground">/ 5.0</span>
            </div>
            <div className="text-sm text-muted-foreground mt-1">1 = Single directive ($0) • 5 = Heavy litigation</div>
          </div>
        </div>

        {/* Sabermetric Weight Calibration Bar */}
        <div className="bg-card border border-border rounded-xl shadow-sm p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">
                Moneyball Formula Weights: P(Win) = w₁L + w₂D + w₃F + w₄R
              </h2>
            </div>
            <span
              className={`text-sm font-semibold px-2.5 py-0.5 rounded ${
                weightSum === 100
                  ? 'bg-primary/10 text-primary'
                  : 'bg-accent/15 text-accent-foreground'
              }`}
            >
              Total Weight: {weightSum}% {weightSum !== 100 && '(Auto-normalized)'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-foreground font-medium"><MetricHelp metric="L">L: Statutory / Legal Authority</MetricHelp></span>
                <span className="text-secondary font-bold">{weights.L}%</span>
              </div>
              <Slider
                aria-label="Statutory and legal authority weight"
                min={0}
                max={60}
                step={5}
                value={[weights.L]}
                onValueChange={([value]) => setWeights({ ...weights, L: value })}
                className="my-3 cursor-pointer"
              />
              <p className="text-xs text-muted-foreground mt-0.5">Existing statutory power without new bills</p>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-foreground font-medium"><MetricHelp metric="D">D: Decision-Maker Alignment</MetricHelp></span>
                <span className="text-primary font-bold">{weights.D}%</span>
              </div>
              <Slider
                aria-label="Decision-maker alignment weight"
                min={0}
                max={60}
                step={5}
                value={[weights.D]}
                onValueChange={([value]) => setWeights({ ...weights, D: value })}
                className="my-3 cursor-pointer"
              />
              <p className="text-xs text-muted-foreground mt-0.5">2027 agency head / board voting alignment</p>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-foreground font-medium"><MetricHelp metric="F">F: Low Opposition Friction</MetricHelp></span>
                <span className="text-foreground font-bold">{weights.F}%</span>
              </div>
              <Slider
                aria-label="Low opposition friction weight"
                min={0}
                max={60}
                step={5}
                value={[weights.F]}
                onValueChange={([value]) => setWeights({ ...weights, F: value })}
                className="my-3 cursor-pointer"
              />
              <p className="text-xs text-muted-foreground mt-0.5">100% = zero pushback; coalition neutralizes lobby</p>
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-foreground font-medium"><MetricHelp metric="R">R: Operational Readiness</MetricHelp></span>
                <span className="text-muted-foreground font-bold">{weights.R}%</span>
              </div>
              <Slider
                aria-label="Operational readiness weight"
                min={0}
                max={60}
                step={5}
                value={[weights.R]}
                onValueChange={([value]) => setWeights({ ...weights, R: value })}
                className="my-3 cursor-pointer"
              />
              <p className="text-xs text-muted-foreground mt-0.5">Existing loan funds, dockets, or templates ready</p>
            </div>
          </div>
        </div>

        {/* Filters & Sort Controls */}
        <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search initiatives, agencies (PUCT, SECO, GLO, TCEQ)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-card border border-border rounded-md pl-9 pr-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="bg-card border border-border rounded-md px-3 py-2 text-sm text-foreground focus:outline-none focus:border-primary"
            >
              <option value="All">All Policy Areas</option>
              <option value="Clean Electricity Affordability">Clean Electricity Affordability</option>
              <option value="Climate Budget & Finance">Climate Budget & Finance</option>
              <option value="Methane">Methane & Stranded Gas</option>
              <option value="Clean Transportation">Clean Transportation</option>
              <option value="Insurance">Insurance & Resilience</option>
            </select>

            <div className="flex max-w-full flex-wrap items-center gap-1 bg-card border border-border rounded-md p-1">
              <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground ml-2 mr-1" />
              {[
                { key: 'roe', label: 'ROE Rank' },
                { key: 'ev', label: 'Expected Value' },
                { key: 'pWin', label: 'Win Prob %' },
                { key: 'impactM', label: 'Gross Impact' }
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setSortBy(tab.key as typeof sortBy)}
                  className={`px-2.5 py-1 rounded text-sm font-medium transition ${
                    sortBy === tab.key
                      ? 'bg-primary text-primary-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Interactive Table */}
        <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div
            ref={topScrollRef}
            onScroll={handleTopScroll}
            aria-label="Scroll table horizontally"
            className="table-top-scrollbar border-b border-border bg-muted"
          >
            <div style={{ width: tableScrollWidth }} className="h-px" />
          </div>
          <div
            ref={tableScrollRef}
            onScroll={handleTableScroll}
            className="max-h-[70vh] overflow-auto"
          >
            <table ref={tableRef} className="w-full text-left border-separate border-spacing-0">
              <thead>
                <tr className="text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="sticky top-0 md:left-0 z-20 md:z-30 bg-muted border-b border-border py-3.5 px-3 text-center w-[88px] min-w-[88px]"><MetricHelp metric="rank">ROE Rank</MetricHelp></th>
                  <th className="sticky top-0 left-0 md:left-[88px] z-30 bg-muted border-b border-r border-border py-3.5 px-3 min-w-[180px] sm:min-w-[240px] max-w-[280px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">Executive Initiative &amp; Venue</th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-2 text-center"><MetricHelp metric="L">Legal (L)</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-2 text-center"><MetricHelp metric="D">Align (D)</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-2 text-center"><MetricHelp metric="F">Friction (F)</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-2 text-center"><MetricHelp metric="R">Ready (R)</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 text-right"><MetricHelp metric="pWin">Win Prob</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 text-right"><MetricHelp metric="impactM">Gross Impact</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 text-right"><MetricHelp metric="ev">Expected Val</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-2 text-center"><MetricHelp metric="effort">Effort (E)</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 text-right text-primary"><MetricHelp metric="roe">ROE Index</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 text-right"><MetricHelp metric="ghgMid">GHG Midpoint</MetricHelp><div className="mt-1 normal-case font-normal">MMT CO₂e/yr</div></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 text-right"><MetricHelp metric="ghgRiskAdjusted">GHG Risk-Adj.</MetricHelp><div className="mt-1 normal-case font-normal">Workbook baseline</div></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 min-w-[300px]"><MetricHelp metric="keyStakeholders">Key Stakeholders</MetricHelp></th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {computedList.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedInitiative(item)}
                    className="hover:bg-muted/50 transition cursor-pointer group"
                  >
                    <td className="md:sticky md:left-0 md:z-10 bg-card group-hover:bg-muted transition-colors border-b border-border py-3 px-3 text-center w-[88px] min-w-[88px]">
                      <span
                        className={`inline-flex items-center justify-center w-7 h-7 rounded-full font-bold text-sm ${
                          item.roeRank <= 3
                            ? 'bg-primary/10 text-primary border border-primary/30'
                            : item.roeRank <= 6
                            ? 'bg-secondary/10 text-secondary border border-secondary/30'
                            : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        #{item.roeRank}
                      </span>
                    </td>

                    <td className="sticky left-0 md:left-[88px] z-10 bg-card group-hover:bg-muted transition-colors border-b border-r border-border py-3 px-3 min-w-[180px] sm:min-w-[240px] max-w-[280px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">
                      <div className="font-semibold text-foreground group-hover:text-primary transition">
                        {item.title}
                      </div>
                      <span className="mt-1 inline-block rounded-sm bg-secondary/10 px-2 py-0.5 text-xs font-medium text-secondary">{INITIATIVE_CONTEXT[item.id]?.mechanism ?? 'Financial mechanism not supplied'}</span>
                      <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5">
                        <span>{item.venue}</span>
                        <span className="text-muted-foreground">•</span>
                        <span className="text-secondary">{item.policyArea}</span>
                      </div>
                    </td>

                    {(['L', 'D', 'F', 'R'] as const).map((factor) => (
                      <td
                        key={factor}
                        className="border-b border-border py-3 px-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={item[factor]}
                          onChange={(e) =>
                            updateField(
                              item.id,
                              factor,
                              Math.min(100, Math.max(0, Number(e.target.value)))
                            )
                          }
                          className="w-12 bg-background border border-border rounded px-1.5 py-1 text-center text-foreground focus:border-primary focus:outline-none"
                        />
                      </td>
                    ))}

                    <td className="border-b border-border py-3 px-3 text-right font-bold text-foreground">
                      {(item.pWin * 100).toFixed(1)}%
                    </td>

                    <td className="border-b border-border py-3 px-3 text-right text-foreground">
                      ${item.impactM.toLocaleString()}M
                    </td>

                    <td className="border-b border-border py-3 px-3 text-right font-semibold text-secondary">
                      ${item.evM.toFixed(0)}M/yr
                    </td>

                    <td
                      className="border-b border-border py-3 px-2 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="number"
                        min={1}
                        max={5}
                        step={0.5}
                        value={item.effort}
                        onChange={(e) =>
                          updateField(
                            item.id,
                            'effort',
                            Math.min(5, Math.max(1, Number(e.target.value)))
                          )
                        }
                        className="w-12 bg-background border border-border rounded px-1.5 py-1 text-center text-foreground focus:border-primary focus:outline-none"
                      />
                    </td>

                    <td className="border-b border-border py-3 px-3 text-right font-bold text-primary text-sm">
                      {item.roe.toFixed(1)}
                    </td>
                    <td className="border-b border-border py-3 px-3 text-right tabular-nums">{formatGhg(INITIATIVE_CONTEXT[item.id]?.ghgMid)}</td>
                    <td className="border-b border-border py-3 px-3 text-right tabular-nums">{formatGhg(INITIATIVE_CONTEXT[item.id]?.ghgRiskAdjusted)}</td>
                    <td className="border-b border-border py-3 px-3 text-xs leading-relaxed text-muted-foreground whitespace-pre-line min-w-[300px] max-w-[360px]">
                      {INITIATIVE_CONTEXT[item.id]?.keyStakeholders ?? 'Not supplied'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-muted/30 px-4 py-2.5 border-t border-border text-xs text-muted-foreground flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-primary" />
              Click any row to inspect Problem, Executive Solution, Beneficiaries & Strategic Rationale. Edit L, D, F, R, or Effort inline to test scenarios.
            </span>
          </div>
        </div>

        <PolicyMethodology />

        {/* Detail Drawer / Modal */}
        {selectedInitiative && (
          <div
            className="fixed inset-0 bg-foreground/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setSelectedInitiative(null)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Initiative details"
              className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
                <div>
                  <span className="text-sm font-semibold uppercase tracking-wider text-primary">
                    {selectedInitiative.policyArea}
                  </span>
                  <h3 className="text-xl font-bold text-foreground mt-1">
                    {selectedInitiative.title}
                  </h3>
                  <p className="text-sm text-secondary mt-1">{selectedInitiative.venue}</p>
                </div>
                <button
                  aria-label="Close initiative details"
                  onClick={() => setSelectedInitiative(null)}
                  className="rounded-md bg-muted p-1.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-sm leading-relaxed">
                <section className="space-y-3 border-b border-border pb-4" aria-label="Financial mechanism and emissions">
                  <h4 className="font-semibold text-foreground">Financial mechanism &amp; money flow</h4>
                  <p className="font-medium text-secondary">{INITIATIVE_CONTEXT[selectedInitiative.id]?.mechanism ?? 'Not supplied'}</p>
                  <dl className="space-y-2">
                    <div><dt className="font-semibold">Money comes from</dt><dd>{INITIATIVE_CONTEXT[selectedInitiative.id]?.moneyFrom ?? 'Funding source not supplied for this initiative.'}</dd></div>
                    <div><dt className="font-semibold">Money / benefits go to</dt><dd>{INITIATIVE_CONTEXT[selectedInitiative.id]?.moneyTo ?? 'Recipients not supplied for this initiative.'}</dd></div>
                  </dl>
                  <p className="text-muted-foreground">{INITIATIVE_CONTEXT[selectedInitiative.id]?.accountingNote} These descriptions interpret the supplied narratives, not a verified budget. Gross Impact and EV do not subtract costs.</p>
                  <h4 className="font-semibold text-foreground">Estimated annual GHG reduction</h4>
                  <dl className="grid gap-3 sm:grid-cols-2">
                    <div><dt><MetricHelp metric="ghgMid">Midpoint</MetricHelp></dt><dd className="text-lg font-semibold">{formatGhg(INITIATIVE_CONTEXT[selectedInitiative.id]?.ghgMid)} <span className="text-sm font-normal">MMT CO₂e/yr</span></dd></div>
                    <div><dt><MetricHelp metric="ghgRiskAdjusted">Workbook risk-adjusted</MetricHelp></dt><dd className="text-lg font-semibold">{formatGhg(INITIATIVE_CONTEXT[selectedInitiative.id]?.ghgRiskAdjusted)} <span className="text-sm font-normal">MMT CO₂e/yr</span></dd></div>
                  </dl>
                  {INITIATIVE_CONTEXT[selectedInitiative.id] && <p className="break-words text-xs text-muted-foreground">Source: {GHG_SOURCE}, {GHG_SHEET}. Supplied planning estimates; risk-adjusted values use the workbook’s fixed capture-adjusted baseline, not current dashboard sliders.</p>}
                </section>
                <div className="bg-background border border-border rounded-xl p-3.5">
                  <div className="font-semibold text-foreground uppercase tracking-wider mb-1">
                    Key Executive &amp; Legislative Stakeholders
                  </div>
                  <p className="text-foreground whitespace-pre-line">
                    {INITIATIVE_CONTEXT[selectedInitiative.id]?.keyStakeholders ?? 'Not supplied'}
                  </p>
                </div>
                <div className="bg-background border border-border rounded-xl p-3.5">
                  <div className="font-semibold text-destructive uppercase tracking-wider mb-1">
                    Problem Statement
                  </div>
                  <p className="text-foreground">{selectedInitiative.problem}</p>
                </div>

                <div className="bg-background border border-border rounded-xl p-3.5">
                  <div className="font-semibold text-primary uppercase tracking-wider mb-1">
                    Executive-Branch Action / Solution
                  </div>
                  <p className="text-foreground">{selectedInitiative.solution}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-background border border-border rounded-xl p-3.5">
                    <div className="font-semibold text-secondary uppercase tracking-wider mb-1">
                      Who It Helps
                    </div>
                    <p className="text-foreground">{selectedInitiative.whoItHelps}</p>
                  </div>
                  <div className="bg-background border border-border rounded-xl p-3.5">
                    <div className="font-semibold text-foreground uppercase tracking-wider mb-1">
                      Sabermetric Rationale
                    </div>
                    <p className="text-foreground">{selectedInitiative.rationale}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Add Custom Initiative Modal */}
        {showAddModal && (
          <div
            className="fixed inset-0 bg-foreground/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowAddModal(false)}
          >
            <form
              role="dialog"
              aria-modal="true"
              aria-label="Add executive initiative"
              onSubmit={handleAddInitiative}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h3 className="text-lg font-bold text-foreground">Add Executive Initiative</h3>
                <button
                  type="button"
                  aria-label="Close add initiative form"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-md bg-muted p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <label className="block text-foreground mb-1">Initiative Title *</label>
                  <input
                    required
                    type="text"
                    value={newForm.title}
                    onChange={(e) => setNewForm({ ...newForm, title: e.target.value })}
                    placeholder="e.g., ERCOT Grid-Forming Inverter Fast-Track Rule"
                    className="w-full bg-background border border-border rounded-md px-3 py-2 text-foreground"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-foreground mb-1">Policy Area</label>
                    <input
                      type="text"
                      value={newForm.policyArea}
                      onChange={(e) => setNewForm({ ...newForm, policyArea: e.target.value })}
                      className="w-full bg-background border border-border rounded-md px-3 py-2 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-foreground mb-1">Lead Venue / Agency</label>
                    <input
                      type="text"
                      value={newForm.venue}
                      onChange={(e) => setNewForm({ ...newForm, venue: e.target.value })}
                      placeholder="e.g., PUCT / SECO"
                      className="w-full bg-background border border-border rounded-md px-3 py-2 text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-foreground mb-1">Legal L (0-100)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newForm.L}
                      onChange={(e) => setNewForm({ ...newForm, L: Number(e.target.value) })}
                      className="w-full bg-background border border-border rounded-md px-3 py-2 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-foreground mb-1">Alignment D (0-100)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newForm.D}
                      onChange={(e) => setNewForm({ ...newForm, D: Number(e.target.value) })}
                      className="w-full bg-background border border-border rounded-md px-3 py-2 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-foreground mb-1">Low Friction F (0-100)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newForm.F}
                      onChange={(e) => setNewForm({ ...newForm, F: Number(e.target.value) })}
                      className="w-full bg-background border border-border rounded-md px-3 py-2 text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-foreground mb-1">Readiness R (0-100)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={newForm.R}
                      onChange={(e) => setNewForm({ ...newForm, R: Number(e.target.value) })}
                      className="w-full bg-background border border-border rounded-md px-3 py-2 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-foreground mb-1">Mid Impact ($M/yr)</label>
                    <input
                      type="number"
                      min={1}
                      value={newForm.impactM}
                      onChange={(e) => setNewForm({ ...newForm, impactM: Number(e.target.value) })}
                      className="w-full bg-background border border-border rounded-md px-3 py-2 text-foreground"
                    />
                  </div>
                  <div>
                    <label className="block text-foreground mb-1">Effort E (1.0 - 5.0)</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      step={0.5}
                      value={newForm.effort}
                      onChange={(e) => setNewForm({ ...newForm, effort: Number(e.target.value) })}
                      className="w-full bg-background border border-border rounded-md px-3 py-2 text-foreground"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-foreground mb-1">Executive Solution Summary</label>
                  <textarea
                    rows={2}
                    value={newForm.solution}
                    onChange={(e) => setNewForm({ ...newForm, solution: e.target.value })}
                    className="w-full bg-background border border-border rounded-md px-3 py-2 text-foreground"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-md bg-muted text-foreground text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-primary text-primary-foreground font-semibold text-sm"
                >
                  Add to Matrix
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
