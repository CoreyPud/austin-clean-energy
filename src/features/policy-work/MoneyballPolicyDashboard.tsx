import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Trophy,
  Sliders,
  RotateCcw,
  Plus,
  ArrowUpDown,
  DollarSign,
  TrendingUp,
  Scale,
  CheckCircle2,
  Info,
  X,
  MessageSquare
} from 'lucide-react';
import { Slider } from '@/components/ui/slider';
import { SearchField } from '@/components/ui/search-field';
import { MetricHelp, MetricCardTooltip, PolicyMethodology } from './MetricHelp';
import { INITIATIVE_CONTEXT, GHG_SOURCE, GHG_SHEET, formatGhg } from './initiative-context';
import { compareByStartDate, formatInitiativeDate, initiativeSprintWindow, initiativeStartDate } from './initiative-dates';

import { Button } from '@/components/ui/button';
import { INITIAL_INITIATIVES, DEFAULT_WEIGHTS, DEFAULT_CAPTURE_PENALTY, scoreInitiative, directGhgTotal, type Initiative } from './policy-model';
import { PolicyScatter } from './PolicyScatter';
import { PolicyGantt } from './PolicyGantt';
import { CampaignPlaybook, ExecutionPartners, InitiativeDirectory } from './PolicyDirectory';

export default function MoneyballPolicyDashboard() {
  const [initiatives, setInitiatives] = useState<Initiative[]>(INITIAL_INITIATIVES);
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);
  const [capturePenalty, setCapturePenalty] = useState(DEFAULT_CAPTURE_PENALTY);
  const [view, setView] = useState<'table' | 'scatter'>('table');
  const [activeTab, setActiveTab] = useState<'overview' | 'initiatives' | 'partners' | 'playbook' | 'gantt'>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'roe' | 'evM' | 'adjustedPWin' | 'impactM' | 'startDate'>('roe');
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
  }, [view]);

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
    const enriched = initiatives.map((item) => scoreInitiative(item, weights, capturePenalty));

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
      .sort((a, b) => (sortBy === 'startDate' ? compareByStartDate(a.id, b.id) : b[sortBy] - a[sortBy]));
  }, [initiatives, weights, weightSum, searchQuery, areaFilter, sortBy, capturePenalty]);

  const portfolioStats = useMemo(() => {
    const totalImpact = computedList.reduce((sum, i) => sum + i.impactM, 0);
    const totalEv = computedList.reduce((sum, i) => sum + i.evM, 0);
    const avgPWin =
      computedList.length > 0
        ? (computedList.reduce((sum, i) => sum + i.adjustedPWin, 0) / computedList.length) * 100
        : 0;
    const avgEffort =
      computedList.length > 0
        ? computedList.reduce((sum, i) => sum + i.effort, 0) / computedList.length
        : 0;
    return { totalImpact, totalEv, avgPWin, avgEffort, directGhg: directGhgTotal(computedList) };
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
    setWeights(DEFAULT_WEIGHTS);
    setCapturePenalty(DEFAULT_CAPTURE_PENALTY);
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
              <span>{" PROBABILITY & RETURN-ON-EFFORT (ROE) MATRIX"}</span>
              <span className="rounded-sm bg-primary/10 px-2 py-1 text-xs">v2.6</span>
            </div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              Expected Value Framework for 2027 Executive Branch Initiatives
            </h1>
            <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
              Quantifies 12-month executive execution odds <span className="text-foreground font-medium">P(Win)</span>, risk-adjusted Expected Value <span className="text-foreground font-medium">(EV)</span>, and <span className="text-primary font-medium">Return-on-Effort (ROE)</span> across Texas agencies without waiting on new legislation.
            </p>
          </div>

          {activeTab === 'overview' && <div className="flex flex-wrap items-center gap-2.5">
            <Button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-sm transition"
            >
              <Plus className="w-4 h-4" />
              Add Initiative
            </Button>
            <Button
              onClick={resetDefaults}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-muted hover:bg-muted/80 text-foreground font-medium text-sm border border-border transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Baseline
            </Button>
          </div>}
        </div>

        <nav aria-label="Policy workbook views" className="overflow-x-auto border-b border-border pb-2">
          <div className="flex min-w-max gap-2" role="tablist" aria-label="Policy sections">
            {([
              ['overview', 'Overview / Moneyball'],
              ['initiatives', 'Initiatives'],
              ['partners', 'Execution Partners'],
              ['playbook', 'Campaign Playbook'],
              ['gantt', 'Gantt & Tasks'],
            ] as const).map(([key, label]) => (
              <Button key={key} type="button" role="tab" aria-selected={activeTab === key} variant={activeTab === key ? 'default' : 'outline'} onClick={() => setActiveTab(key)}>{label}</Button>
            ))}
            <Button asChild variant="outline" className="gap-1.5 border-primary/40 text-primary hover:bg-primary/10 hover:text-primary">
              <Link to="/texas-climate-policy/chat">
                <MessageSquare className="h-4 w-4" />
                Policy Chat
              </Link>
            </Button>
          </div>
        </nav>

        {activeTab === 'overview' && <>
        {/* KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <MetricCardTooltip metric="totalImpact">
            <div className="h-full bg-card border border-border rounded-xl shadow-sm p-4">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">Unadjusted Annual Impact Pool <Info className="h-3.5 w-3.5 opacity-60" aria-hidden="true" /></span>
                <DollarSign className="w-4 h-4 text-secondary" />
              </div>
              <div className="text-2xl font-bold text-foreground mt-1.5">
                ${(portfolioStats.totalImpact / 1000).toFixed(2)}B <span className="text-sm font-normal text-muted-foreground">/ yr</span>
              </div>
              <div className="text-sm text-muted-foreground mt-1">Across {computedList.length} filtered executive levers</div>
            </div>
          </MetricCardTooltip>

          <MetricCardTooltip metric="totalEv">
            <div className="h-full bg-card border border-primary/30 rounded-xl p-4">
              <div className="flex items-center justify-between text-sm text-primary">
                <span className="inline-flex items-center gap-1.5">Capture-Adjusted Expected Value (EV) <Info className="h-3.5 w-3.5 opacity-60" aria-hidden="true" /></span>
                <TrendingUp className="w-4 h-4 text-primary" />
              </div>
              <div className="text-2xl font-bold text-primary mt-1.5">
                ${(portfolioStats.totalEv / 1000).toFixed(2)}B <span className="text-sm font-normal text-muted-foreground">/ yr</span>
              </div>
              <div className="text-sm text-muted-foreground mt-1">Opposition-discounted gross impact; costs not deducted</div>
            </div>
          </MetricCardTooltip>

          <MetricCardTooltip metric="avgPWin">
            <div className="h-full bg-card border border-border rounded-xl shadow-sm p-4">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">Avg Capture-Adjusted Win Probability <Info className="h-3.5 w-3.5 opacity-60" aria-hidden="true" /></span>
                <CheckCircle2 className="w-4 h-4 text-accent" />
              </div>
              <div className="text-2xl font-bold text-foreground mt-1.5">
                {portfolioStats.avgPWin.toFixed(1)}%
              </div>
              <div className="text-sm text-muted-foreground mt-1">12-month administrative execution odds</div>
            </div>
          </MetricCardTooltip>

          <MetricCardTooltip metric="avgEffort">
            <div className="h-full bg-card border border-border rounded-xl shadow-sm p-4">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">Avg Launch Effort Score (E) <Info className="h-3.5 w-3.5 opacity-60" aria-hidden="true" /></span>
                <Scale className="w-4 h-4 text-secondary" />
              </div>
              <div className="text-2xl font-bold text-foreground mt-1.5">
                {portfolioStats.avgEffort.toFixed(1)} <span className="text-sm font-normal text-muted-foreground">/ 5.0</span>
              </div>
              <div className="text-sm text-muted-foreground mt-1">1 = Single directive ($0) • 5 = Heavy litigation</div>
            </div>
          </MetricCardTooltip>
          <MetricCardTooltip metric="totalInitiatives">
            <div className="h-full rounded-xl border border-border bg-card p-4">
              <div className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">Total Initiatives <Info className="h-3.5 w-3.5 opacity-60" aria-hidden="true" /></div>
              <div className="mt-1.5 text-2xl font-bold">{computedList.length}</div>
              <div className="mt-1 text-sm text-muted-foreground">Current search and policy-area selection</div>
            </div>
          </MetricCardTooltip>
          <MetricCardTooltip metric="directGhg">
            <div className="h-full rounded-xl border border-border bg-card p-4">
              <div className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">Direct Emissions Impact <Info className="h-3.5 w-3.5 opacity-60" aria-hidden="true" /></div>
              <div className="mt-1.5 text-2xl font-bold">{portfolioStats.directGhg.toFixed(2)} <span className="text-sm font-normal text-muted-foreground">MMT CO₂e/yr</span></div>
              <div className="mt-1 text-sm text-muted-foreground">Excludes overlapping agency-appointments umbrella</div>
            </div>
          </MetricCardTooltip>
        </div>

        {/* Sabermetric Weight Calibration Bar */}
        <div className="bg-card border border-border rounded-xl shadow-sm p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-bold text-foreground uppercase tracking-wider">
                Moneyball Formula Weights: P(Base) = w₁L + w₂D + w₃F + w₄R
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

        <div className="space-y-2 border-t border-border pt-4">
          <div className="flex items-center justify-between gap-3"><MetricHelp metric="capturePenalty">Vested-Interest Penalty (α)</MetricHelp><span className="font-semibold">{capturePenalty.toFixed(2)}</span></div>
          <Slider aria-label="Vested-interest penalty" min={0} max={1} step={0.05} value={[capturePenalty]} onValueChange={([value]) => setCapturePenalty(value)} className="max-w-md" />
        </div>

        {/* Filters & Sort Controls */}
        <div className="flex flex-col md:flex-row gap-3 justify-between items-stretch md:items-center">
          <SearchField
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search initiatives, agencies (PUCT, SECO, GLO, TCEQ)..."
            label="Search initiatives"
            className="min-w-0 flex-1 md:max-w-md"
            inputClassName="h-auto border-border bg-card py-2 text-sm"
          />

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
                { key: 'evM', label: 'Expected Value' },
                { key: 'adjustedPWin', label: 'Win Prob %' },
                { key: 'impactM', label: 'Gross Impact' },
                { key: 'startDate', label: 'Start Date' }
              ].map((tab) => (
                <Button
                  key={tab.key}
                  variant={sortBy === tab.key ? 'default' : 'ghost'}
                  onClick={() => setSortBy(tab.key as typeof sortBy)}
                  className={`px-2.5 py-1 rounded text-sm font-medium transition ${
                    sortBy === tab.key
                      ? 'bg-primary text-primary-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex gap-2" aria-label="Policy views">
          <Button variant={view === 'table' ? 'default' : 'outline'} onClick={() => setView('table')}>Ranking table</Button>
          <Button variant={view === 'scatter' ? 'default' : 'outline'} onClick={() => setView('scatter')}>EV vs. opposition</Button>
        </div>
        {view === 'scatter' && <PolicyScatter items={computedList} onSelect={setSelectedInitiative} />}

        {/* Main Interactive Table */}
        <div className={`bg-card border border-border rounded-xl shadow-sm overflow-hidden ${view === 'table' ? '' : 'hidden'}`}>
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
                  <th className="sticky top-0 md:left-0 z-20 md:z-30 bg-muted border-b border-border py-3.5 px-3 text-right w-[132px] min-w-[132px]"><MetricHelp metric="ev">Capture-Adj. EV</MetricHelp></th>
                  <th className="sticky top-0 md:left-[132px] z-20 md:z-30 bg-muted border-b border-border py-3.5 px-3 text-center w-[88px] min-w-[88px]"><MetricHelp metric="rank">ROE Rank</MetricHelp></th>
                  <th className="sticky top-0 left-0 md:left-[220px] z-30 bg-muted border-b border-r border-border py-3.5 px-3 min-w-[180px] sm:min-w-[240px] max-w-[280px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">Executive Initiative &amp; Venue</th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 min-w-[132px]"><MetricHelp metric="startDate">Start Date</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-2 text-center"><MetricHelp metric="L">Legal (L)</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-2 text-center"><MetricHelp metric="D">Align (D)</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-2 text-center"><MetricHelp metric="F">Friction (F)</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-2 text-center"><MetricHelp metric="R">Ready (R)</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 text-right"><MetricHelp metric="pWin">Base Win Prob</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 text-right"><MetricHelp metric="vestedRisk">Vested Risk</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 text-right"><MetricHelp metric="adjustedPWin">Capture-Adj. Win</MetricHelp></th>
                  <th className="sticky top-0 z-20 bg-muted border-b border-border py-3.5 px-3 text-right"><MetricHelp metric="impactM">Gross Impact</MetricHelp></th>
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
                    <td className="md:sticky md:left-0 md:z-10 bg-card group-hover:bg-muted transition-colors border-b border-border py-3 px-3 text-right font-semibold text-secondary w-[132px] min-w-[132px]">
                      ${item.evM.toFixed(0)}M/yr
                    </td>

                    <td className="md:sticky md:left-[132px] md:z-10 bg-card group-hover:bg-muted transition-colors border-b border-border py-3 px-3 text-center w-[88px] min-w-[88px]">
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

                    <td className="sticky left-0 md:left-[220px] z-10 bg-card group-hover:bg-muted transition-colors border-b border-r border-border py-3 px-3 min-w-[180px] sm:min-w-[240px] max-w-[280px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">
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

                    <td
                      className="border-b border-border py-3 px-3 whitespace-nowrap"
                      title={initiativeSprintWindow(item.id)}
                    >
                      <span className="font-medium tabular-nums text-foreground">
                        {formatInitiativeDate(initiativeStartDate(item.id))}
                      </span>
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

                    <td className="border-b border-border py-3 px-3 text-right" onClick={(event) => event.stopPropagation()}>
                      <input aria-label={`Vested-interest risk for ${item.title}`} type="number" min={0} max={100} value={Math.round((item.vestedRisk ?? 0) * 100)} onChange={(event) => updateField(item.id, 'vestedRisk', Math.min(100, Math.max(0, Number(event.target.value))) / 100)} className="w-16 rounded border border-border bg-background px-2 py-1 text-right" />
                    </td>
                    <td className="border-b border-border py-3 px-3 text-right font-semibold">{(item.adjustedPWin * 100).toFixed(1)}%</td>
                    <td className="border-b border-border py-3 px-3 text-right text-foreground">
                      ${item.impactM.toLocaleString()}M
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
        </>}

        {activeTab === 'initiatives' && <InitiativeDirectory items={initiatives} onSelect={setSelectedInitiative} />}
        {activeTab === 'partners' && <ExecutionPartners />}
        {activeTab === 'playbook' && <CampaignPlaybook />}
        {activeTab === 'gantt' && <PolicyGantt />}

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
                <Button
                  aria-label="Close initiative details"
                  onClick={() => setSelectedInitiative(null)}
                  className="rounded-md bg-muted p-1.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </Button>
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
                <div className="space-y-2 border-b border-border pb-4">
                  <h4 className="font-semibold">Execution Sprint / First Milestone (2027)</h4>
                  <p>{selectedInitiative.timeline ?? 'Not supplied'}</p>
                  <h4 className="font-semibold">Annual Impact Range</h4>
                  <p>{selectedInitiative.impactRange ?? 'Not supplied'}</p>
                  <h4 className="font-semibold">Source Emissions Context</h4>
                  <p>{selectedInitiative.emissionsNote ?? 'Not supplied'}</p>
                  <p className="text-xs text-muted-foreground">Strategic rationale below reproduces the workbook narrative; any rank mentioned there is source text, not the current calculated rank. Dates and policy assumptions are source claims, not verified eligibility guidance.</p>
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
                <Button
                  type="button"
                  aria-label="Close add initiative form"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-md bg-muted p-1 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </Button>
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
                <Button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-md bg-muted text-foreground text-sm"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-primary text-primary-foreground font-semibold text-sm"
                >
                  Add to Matrix
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
