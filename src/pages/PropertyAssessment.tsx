import { useParams } from "react-router-dom";
import { shareCodeFromSlug } from "@/lib/share-slug";
import { useState, useRef, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import AddressAutocomplete from "@/components/AddressAutocomplete";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ArrowLeft,
  Home,
  Loader2,
  AlertCircle,
  Printer,
  Sparkles,
  Upload,
  CheckCircle,
  XCircle,
  X,
} from "lucide-react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import Map from "@/components/Map";
import MapTokenLoader from "@/components/MapTokenLoader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useSeo } from "@/hooks/use-seo";
import PageHeader from "@/components/PageHeader";
import { readAssessmentCache, writeAssessmentCache } from "@/lib/assessment-cache";
import { saveRoofLayout, restoreRoofLayout } from "@/lib/saved-roof-layout";
import AccountAuthButton from "@/components/AccountAuthButton";
import LifestyleAssessmentForm, { LifestyleData } from "@/components/LifestyleAssessmentForm";
import NeighborhoodSnapshot from "@/components/assessment/NeighborhoodSnapshot";
import ZipSolarAdoptionTrend from "@/components/assessment/ZipSolarAdoptionTrend";
import CouncilMemberCard from "@/components/assessment/CouncilMemberCard";
import RecommendationCards from "@/components/assessment/RecommendationCards";
import SectionHeading from "@/components/assessment/SectionHeading";
import SolarProgramView, { SolarBillingToggle } from "@/components/assessment/SolarProgramView";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { pickSsoScenario } from "@/lib/sso-proforma";

import SatellitePane, { SolarPanel } from "@/components/SatellitePane";
import { useSolarFilter } from "@/components/SolarFilterPanel";
import { activeRoofPanelCounts, orderedLayoutPanels, roofToggleSystemKw, filterBlockedPanels, mergeAddedRoof, togglePanelEdit, panelKey, hasPanelEdits, NO_PANEL_EDITS, type AddedRoofPayload, type BlockedArea, type PanelEdits } from "@/lib/roof-layout-edits";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import {
  billToMonthlyKwh,
  AUSTIN_INSTALL_COST_PER_KW,
  calculateAustinEnergyUsageBill,
} from "@/lib/solar-model";
import { computeRecommendation, fromGoogleSolarInsights, estimateProductionPerKw, classifyProperty, defaultOmPerKwYear, getCtaCopy, isSsoEligible, buildSolarSummary, DEFAULT_MONTHLY_BILL } from "@/lib/property-solar";
import CouncilOutreachCard from "@/components/assessment/CouncilOutreachCard";
import ShareAssessmentCard from "@/components/assessment/ShareAssessmentCard";
import SavedPropertiesDrawer, { type AssessmentSnapshot } from "@/components/assessment/SavedPropertiesDrawer";
import ContactCtaCard from "@/components/assessment/ContactCtaCard";
import { Link } from "react-router-dom";
import { buildRecommendationCards, type SolarSummary } from "@/lib/clean-energy-plan";
import { edgeFunctionErrorMessage } from "@/lib/edge-function-error";
import { ASSESSMENT_PROPERTY_TYPES, detectAssessmentPropertyType } from "@/lib/assessment-property-type";
import type { FederalSolarOptions } from "@/lib/solar-federal-incentives";
import { applySolarFilters, filterPanelsByRoofSegmentArea } from "@/lib/solar-filters";

const DEFAULT_COST_PER_W = AUSTIN_INSTALL_COST_PER_KW / 1000;

const PropertyAssessment = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const sharedAddress = searchParams.get("address") || "";
  const requestedType = searchParams.get("type") || searchParams.get("propertyType") || "";
  const VALID_TYPES = ASSESSMENT_PROPERTY_TYPES;
  const { toast } = useToast();
  const [address, setAddress] = useState(sharedAddress);
  const [propertyType, setPropertyType] = useState(
    VALID_TYPES.includes(requestedType) ? requestedType : "single-family",
  );
  const [loading, setLoading] = useState(false);
  const manualPropertyType = useRef(VALID_TYPES.includes(requestedType));
  const currentAddress = useRef(address);
  currentAddress.current = address;
  // Roof the user picked on the map; tied to the address it was picked for.
  // A link can carry the exact map point (e.g. from City of Austin Property) so both pages read the same building.
  const pickedLocation = useRef<{ address: string; lat: number; lng: number } | null>((() => {
    const lat = Number(searchParams.get("lat")), lng = Number(searchParams.get("lng"));
    return sharedAddress && searchParams.get("lat") && searchParams.get("lng") && Number.isFinite(lat) && Number.isFinite(lng)
      ? { address: sharedAddress.trim(), lat, lng } : null;
  })());
  const [typeLookupStatus, setTypeLookupStatus] = useState<"idle" | "checking" | "matched" | "unmatched">("idle");
  const [results, setResults] = useState<any>(null);
  // A new lookup/restored property starts a layout; quiz updates do not.
  const [assessmentRun, setAssessmentRun] = useState(0);
  const [monthlyBill, setMonthlyBill] = useState(150);
  const [uploadedKwh, setUploadedKwh] = useState<number[] | null>(null);
  const [uploadedBillData, setUploadedBillData] = useState<{ label: string; kwh: number; bill: number }[] | null>(null);
  const billInputRef = useRef<HTMLInputElement>(null);
  const [billParseState, setBillParseState] = useState<"idle" | "parsing" | "done" | "error">("idle");
  const [billParseSummary, setBillParseSummary] = useState<{ months: number; avgBill: number; avgKwh: number } | null>(null);
  const [billParseError, setBillParseError] = useState<string | null>(null);
  const [billViewMode, setBillViewMode] = useState<"estimate" | "bill">("estimate");
  const [costPerW, setCostPerW] = useState<number>(DEFAULT_COST_PER_W);
  const [omPerKwYear, setOmPerKwYear] = useState<number>(() => defaultOmPerKwYear("single-family"));
  const [federalOptions, setFederalOptions] = useState<FederalSolarOptions>({ eligible: true, lowIncome: false, domesticContent: false, rebateReducesBasis: false });

  // Derived solar values, recomputed on every render when bill/results change
  const si = results?.solarInsights ?? null;
  const [addedRoofs, setAddedRoofs] = useState<AddedRoofPayload[]>([]);
  const [addingRoof, setAddingRoof] = useState(false);
  const [blockedAreas, setBlockedAreas] = useState<BlockedArea[]>([]);
  useEffect(() => {
    setAddedRoofs([]);
    setBlockedAreas([]);
  }, [assessmentRun]);

  const { mergedPanels, assessmentAzimuths, assessmentPitches, assessmentSegmentAreas } = useMemo(() => {
    const sc = results?.solarCenter;
    const sp = results?.solarPanels as number[][] | undefined;
    const basePanels: SolarPanel[] | undefined = sc && sp?.length
      ? sp.map(([dlat, dlon, o, kwh, seg]) => ({
          lat: sc.lat + dlat / 1e6,
          lon: sc.lon + dlon / 1e6,
          orientation: (o ? "LANDSCAPE" : "PORTRAIT") as "LANDSCAPE" | "PORTRAIT",
          yearlyEnergyDcKwh: kwh,
          segmentIndex: seg,
        }))
      : undefined;
    const az: Record<number, number> = {};
    const pt: Record<number, number> = {};
    const areas: Record<number, number> = {};
    (results?.roofSegments ?? []).forEach((s: any) => {
      az[s.segmentIndex] = s.azimuthDeg;
      pt[s.segmentIndex] = s.pitchDeg;
      if (typeof s.areaM2 === "number") areas[s.segmentIndex] = s.areaM2;
    });
    if (!basePanels) {
      return { mergedPanels: undefined, assessmentAzimuths: az, assessmentPitches: pt, assessmentSegmentAreas: areas };
    }
    let panels = basePanels;
    let azimuths = az;
    let pitches = pt;
    let segmentAreas = areas;
    for (const extra of addedRoofs) {
      const m = mergeAddedRoof(panels, azimuths, pitches, segmentAreas, extra);
      panels = m.panels;
      azimuths = m.azimuths;
      pitches = m.pitches;
      segmentAreas = m.segmentAreas;
    }
    return { mergedPanels: panels, assessmentAzimuths: azimuths, assessmentPitches: pitches, assessmentSegmentAreas: segmentAreas };
  }, [results, addedRoofs]);

  const assessmentPanels = useMemo<SolarPanel[] | undefined>(
    () => mergedPanels ? filterBlockedPanels(mergedPanels, blockedAreas) : mergedPanels,
    [mergedPanels, blockedAreas],
  );
  const areaEligibleAssessmentPanels = useMemo(
    () => assessmentPanels ? filterPanelsByRoofSegmentArea(assessmentPanels, propertyType, assessmentSegmentAreas) : assessmentPanels,
    [assessmentPanels, propertyType, assessmentSegmentAreas],
  );
  // The uploaded bill drives the model only while "use my bill" is selected; switching back to
  // the estimate must drop its month-by-month figures too, not just its annual total.
  const activeMonthlyKwh = billViewMode === "bill" && uploadedKwh ? uploadedKwh : undefined;
  const annualUsageKwh = activeMonthlyKwh
    ? activeMonthlyKwh.reduce((s, v) => s + v, 0)
    : billToMonthlyKwh(monthlyBill) * 12;

  // Same buildable-layout derate (setbacks, low-TSRF panels, rooftop walkways removed) that
  // PropertyPage.tsx applies -- without this, every downstream number here is sized off
  // Google's raw maximum instead of what can actually be built, and the two pages disagree.
  // Roof surfaces (Google Solar segments) the user switched off -- e.g. trees, ground, carports.
  const [excludedSegments, setExcludedSegments] = useState<Set<number>>(new Set());
  const [preferredSegments, setPreferredSegments] = useState<number[]>([]);
  // Panels added or removed one at a time on top of the surface selections.
  const [panelEdits, setPanelEdits] = useState<PanelEdits>(NO_PANEL_EDITS);
  useEffect(() => { setExcludedSegments(new Set()); setPreferredSegments([]); setPanelEdits(NO_PANEL_EDITS); }, [assessmentRun]);
  const toggleSegment = (seg: number) => {
    const active = activeSurfaceCounts[seg] ?? 0;
    const available = roofSurfaces.find(surface => surface.seg === seg)?.count ?? 0;
    setSystemKw(roofToggleSystemKw(systemKw, active, available, si?.panelCapacityWatts ?? 0));
    setPreferredSegments(prev => active > 0 ? prev.filter(s => s !== seg) : [seg, ...prev.filter(s => s !== seg)]);
    // A whole-surface choice replaces any single-panel edits made on that surface.
    const segKeys = new Set((areaEligibleAssessmentPanels ?? []).filter(p => p.segmentIndex === seg).map(panelKey));
    setPanelEdits(prev => hasPanelEdits(prev)
      ? { pinned: prev.pinned.filter(k => !segKeys.has(k)), removed: prev.removed.filter(k => !segKeys.has(k)) }
      : prev);
    setExcludedSegments(prev => {
      const next = new Set(prev);
      if (active > 0) next.add(seg); else next.delete(seg);
      return next;
    });
  };
  const roofSurfaces = useMemo(() => {
    const counts: Record<number, number> = {};
    const eligible = applySolarFilters(areaEligibleAssessmentPanels ?? [], { propertyType, azimuths: assessmentAzimuths, segmentAreas: assessmentSegmentAreas }).panels;
    eligible.forEach(p => { counts[p.segmentIndex] = (counts[p.segmentIndex] ?? 0) + 1; });
    return Object.entries(counts).map(([seg, count]) => ({ seg: Number(seg), count })).sort((a, b) => b.count - a.count);
  }, [areaEligibleAssessmentPanels, propertyType, assessmentAzimuths, assessmentSegmentAreas]);
  // A panel added by hand on a deselected surface joins the layout without re-including its surface.
  const pinnedPanelKeys = useMemo(() => new Set(panelEdits.pinned), [panelEdits.pinned]);
  const selectedSurfacePanels = useMemo(
    () => areaEligibleAssessmentPanels?.filter(p => !excludedSegments.has(p.segmentIndex) || pinnedPanelKeys.has(panelKey(p))),
    [areaEligibleAssessmentPanels, excludedSegments, pinnedPanelKeys],
  );
  const inactiveSurfacePanels = useMemo(() => {
    const candidates = areaEligibleAssessmentPanels?.filter(p => excludedSegments.has(p.segmentIndex) && !pinnedPanelKeys.has(panelKey(p))) ?? [];
    return candidates.length
      ? applySolarFilters(candidates, { propertyType, azimuths: assessmentAzimuths, segmentAreas: assessmentSegmentAreas }).panels
      : [];
  }, [areaEligibleAssessmentPanels, excludedSegments, pinnedPanelKeys, propertyType, assessmentAzimuths, assessmentSegmentAreas]);

  const solarFilter = useSolarFilter({
    panels: selectedSurfacePanels,
    propertyType,
    azimuths: assessmentAzimuths,
    segmentAreas: assessmentSegmentAreas,
  });
  // Panels removed by hand no longer count toward the largest system the roof can hold.
  const handRemovedCount = useMemo(() => {
    if (!panelEdits.removed.length) return 0;
    const removed = new Set(panelEdits.removed);
    return (solarFilter.paneProps.panels ?? []).filter(p => removed.has(panelKey(p))).length;
  }, [panelEdits.removed, solarFilter.paneProps.panels]);
  const buildablePanels = solarFilter.filteredPanelCount != null
    ? solarFilter.filteredPanelCount - handRemovedCount
    : si?.maxPanels ?? null;

  // Single-sourced with PropertyPage.tsx via computeRecommendation: same sizing, rebate/PBI
  // eligibility, and production-per-kW (including the 0.86 NREL PVWatts derate) logic either
  // way, adapted from the live Google Solar response instead of a TCAD row.
  const baseSiteInput = si ? fromGoogleSolarInsights(si, propertyType) : null;
  const siteInput = baseSiteInput ? { ...baseSiteInput, maxPanels: buildablePanels ?? baseSiteInput.maxPanels } : null;
  const recVos = computeRecommendation(siteInput, { annualUsageKwh, billingMode: "vos" });
  const recSso = computeRecommendation(siteInput, { billingMode: "sso" });
  const solarMaxKw = recVos?.maxKw ?? recSso?.maxKw ?? 0; // identical either way -- doesn't vary by billing mode
  const recommendedKw = recVos?.recommendedKw ?? null;
  const productionPerKw = estimateProductionPerKw(si?.sunshineHours ?? null);
  const sunshineHrsDisplay = si?.sunshineHours != null
    ? `${Math.round(si.sunshineHours).toLocaleString()} hrs/yr`
    : null;
  const roofSqft = si?.roofAreaM2 ? Math.round(si.roofAreaM2 * 10.764) : null;
  const imageryDateStr = si?.imageryDate
    ? `${si.imageryDate.year}-${String(si.imageryDate.month).padStart(2, "0")}-${String(si.imageryDate.day).padStart(2, "0")}`
    : null;

  const [systemKw, setSystemKw] = useState<number>(4);
  const orderedPanels = useMemo(() => orderedLayoutPanels(solarFilter.paneProps.panels ?? [], preferredSegments, panelEdits), [solarFilter.paneProps.panels, preferredSegments, panelEdits]);
  const togglePanel = (key: string) => {
    const watts = si?.panelCapacityWatts ?? 0;
    if (!(watts > 0)) return;
    const activeCount = Math.max(0, Math.round(systemKw * 1000 / watts));
    const { edits, delta } = togglePanelEdit(solarFilter.paneProps.panels ?? [], preferredSegments, activeCount, panelEdits, key);
    setPanelEdits(edits);
    setSystemKw(Math.max(0, Math.round((systemKw + delta * watts / 1000) * 1000) / 1000));
  };
  const activeSurfaceCounts = useMemo(() => activeRoofPanelCounts(orderedPanels, systemKw, si?.panelCapacityWatts ?? 0), [orderedPanels, systemKw, si?.panelCapacityWatts]);
  const [billingMode, setBillingMode] = useState<"vos" | "sso">("vos");
  const [financeMode, setFinanceMode] = useState<"cash" | "finance">("cash");
  const [loanTermYears, setLoanTermYears] = useState(20);
  const [loanRate, setLoanRate] = useState(6);
  const isMultifamily = propertyType === "multi-family";
  // Multifamily has no owner bill savings to finance against (credits go to tenants), so the
  // financing tabs are hidden there and any earlier Finance selection is ignored.
  const effectiveLoanTerm = financeMode === "cash" || isMultifamily ? 0 : loanTermYears;
  const ssoEligible = isSsoEligible({ maxKw: solarMaxKw }, classifyProperty(propertyType), propertyType === "non-profit");

  // Reset size, billing mode, and $/W to the recommendation when a fresh result loads or the
  // property type changes. Deferred through a flag rather than done inside those triggers
  // directly: a type change also resets the default monthly bill in the same batch, and
  // resizing before that lands would size a commercial roof off a residential bill. The flag
  // waits for the next render, where the bill, type, and recommendations all agree.
  // Defaults to Standard Offer whenever it's actually available (real roof-size eligibility,
  // not just property type), same isSsoEligible formula SolarProgramView/SolarBillingToggle use.
  // assessmentRun bumps only on a new address lookup (handleAssess), not when the quiz merges
  // its response into `results` -- otherwise finishing the quiz would wipe the size the user
  // had picked.
  const [needsResize, setNeedsResize] = useState(false);
  useEffect(() => setNeedsResize(true), [assessmentRun, propertyType]);
  useEffect(() => {
    setFederalOptions({ eligible: true, lowIncome: false, domesticContent: false, rebateReducesBasis: false });
  }, [assessmentRun, propertyType]);
  useEffect(() => {
    if (!needsResize || !recVos || !recSso) return;
    setNeedsResize(false);
    const eligible = isSsoEligible(recSso, classifyProperty(propertyType), propertyType === "non-profit");
    const next = eligible ? recSso : recVos;
    setSystemKw(next.recommendedKw);
    setBillingMode(eligible ? "sso" : "vos");
    setCostPerW(next.costPerW);
  }, [needsResize, recVos, recSso, propertyType]);

  // Switching to SSO maximizes system size; switching back restores VoS recommended
  useEffect(() => {
    if (billingMode === "sso" && recSso?.recommendedKw != null) {
      setSystemKw(recSso.recommendedKw);
      if (propertyType === "commercial") setCostPerW(recSso.costPerW);
    } else if (billingMode === "vos" && recommendedKw != null) {
      setSystemKw(recommendedKw);
      if (propertyType === "commercial" && recVos) setCostPerW(recVos.costPerW);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [billingMode]);

  useEffect(() => {
    setMonthlyBill(DEFAULT_MONTHLY_BILL[propertyType] ?? 150);
    // Billing mode and a size-aware $/W are set by the resize effect above once results exist;
    // this only seeds $/W before then.
    setCostPerW(propertyType === "commercial" ? pickSsoScenario(0).costPerWatt : DEFAULT_COST_PER_W);
    setOmPerKwYear(defaultOmPerKwYear(propertyType));
  }, [propertyType]);

  // Keep slider size within the roof's current buildable max after blocking areas or toggling surfaces.
  useEffect(() => {
    if (siteInput && systemKw > solarMaxKw) {
      setSystemKw(solarMaxKw);
    }
  }, [solarMaxKw, systemKw]);

  // The single recommendation for whatever's currently selected (billing mode, manual size
  // override, and cost-per-watt override, if any) -- single-sourced with PropertyPage.tsx.
  // SolarProgramView derives all summary numbers (KPI strip, environmental impact) from this
  // directly, so no separate liveSummary calc is needed here.
  const rec = computeRecommendation(siteInput, {
    annualUsageKwh, systemKwOverride: systemKw, billingMode, costPerWOverride: costPerW, federalOptions,
  });

  useSeo({
    title: sharedAddress
      ? `Solar Savings in Austin for ${sharedAddress} | Austin Clean Energy`
      : "Calculate Solar Savings in Austin | Austin Clean Energy",
    description: sharedAddress
      ? `Calculate 25-year solar savings in Austin for ${sharedAddress}, including roof potential, Austin Energy rebates, and personalized clean energy actions.`
      : "Calculate 25-year solar savings in Austin using your address, roof potential, electricity usage, and Austin Energy rebates. Compare costs and personalized clean energy options.",
  });

  const [showLifestyleForm, setShowLifestyleForm] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [councilOutreachScript, setCouncilOutreachScript] = useState<string | null>(null);
  const lifestyleRef = useRef<HTMLDivElement>(null);
  const postQuizRef = useRef<HTMLDivElement>(null);

  const processBillFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setBillParseError("Please upload a PDF file.");
      setBillParseState("error");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setBillParseError("File too large. Maximum 5 MB.");
      setBillParseState("error");
      return;
    }
    setBillParseState("parsing");
    setBillParseError(null);
    try {
      const arrayBuf = await file.arrayBuffer();
      const hashBuf = await crypto.subtle.digest("SHA-256", arrayBuf);
      const hash = Array.from(new Uint8Array(hashBuf)).map(b => b.toString(16).padStart(2, "0")).join("");
      const cacheKey = `bill-parse-v2-${hash}`;

      let months: { label: string; kwh: number }[];

      // Try cache, validate shape before trusting it
      let fromCache = false;
      try {
        const raw = localStorage.getItem(cacheKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0]?.kwh === "number") {
            months = parsed;
            fromCache = true;
          }
        }
      } catch {}

      if (!fromCache) {
        // Chunked base64, avoids both call-stack overflow and O(n²) string growth
        const bytes = new Uint8Array(arrayBuf);
        const CHUNK = 8192;
        let binary = "";
        for (let i = 0; i < bytes.length; i += CHUNK) {
          binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
        }
        const base64 = btoa(binary);
        const { data, error: fnError } = await supabase.functions.invoke("parse-bill", {
          body: { file: base64, filename: file.name },
        });
        if (fnError) throw new Error(await edgeFunctionErrorMessage(fnError));
        if (data?.error) throw new Error(data.error);
        if (!Array.isArray(data?.months) || data.months.length === 0)
          throw new Error("No monthly usage data found.");
        months = data.months;
        try { localStorage.setItem(cacheKey, JSON.stringify(months)); } catch {}
      }

      // months is already Jan-Dec averaged by the edge function
      const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const billData = months.map((m: { label: string; kwh: number }) => ({
        label: m.label,
        kwh: m.kwh,
        bill: Math.round(calculateAustinEnergyUsageBill(m.kwh).total),
      }));
      const avgBill = Math.round(billData.reduce((s, m) => s + m.bill, 0) / billData.length);
      const avgKwh = Math.round(months.reduce((s: number, m: { kwh: number }) => s + m.kwh, 0) / months.length);
      setBillParseSummary({ months: months.length, avgBill, avgKwh });
      setUploadedBillData(billData);

      // Build a 12-element Jan-Dec indexed array for the solar model (missing months use the average)
      const kwhByMonth: number[] = MONTH_NAMES.map(name => {
        const found = months.find((m: { label: string; kwh: number }) => m.label === name);
        return found ? found.kwh : avgKwh;
      });

      setBillParseState("done");
      setBillViewMode("bill");
      setUploadedKwh(kwhByMonth);
    } catch (err: any) {
      setBillParseError(err.message || "Failed to parse bill.");
      setBillParseState("error");
    }
  };

  const validateForm = () => {
    const t = address.trim();
    if (!t) return "Please enter your property address";
    if (t.length > 200) return "Address must be less than 200 characters";
    if (/[<>{}]/.test(t)) return "Address contains invalid characters";
    if (!/^\d+\s+\S/.test(t)) return "Please enter a full street address (e.g. 123 Main St, Austin, TX)";
    if (!propertyType) return "Please select a property type";
    return null;
  };

  const callUnified = async (lifestyleData?: LifestyleData, solarSummary?: SolarSummary | null, assessedType = propertyType) => {
    const { data, error } = await supabase.functions.invoke("unified-assessment", {
      body: {
        address: address.trim(), propertyType: assessedType, lifestyleData, solarSummary,
        location: pickedLocation.current?.address === address.trim()
          ? { lat: pickedLocation.current.lat, lng: pickedLocation.current.lng }
          : undefined,
      },
    });
    if (error) throw new Error(await edgeFunctionErrorMessage(error));
    if (data?.error) throw new Error(data.error);
    return data;
  };

  const handleRoofPick = (lat: number, lng: number) => {
    pickedLocation.current = { address: address.trim(), lat, lng };
    toast({ title: "Re-checking that roof", description: "Analyzing the building you picked…" });
    void handleAssess();
  };

  const handleAddRoof = async (lat: number, lng: number) => {
    setAddingRoof(true);
    try {
      const { data, error } = await supabase.functions.invoke("unified-assessment", {
        body: { mode: "add-roof", location: { lat, lng }, propertyType },
      });
      if (error) throw new Error(await edgeFunctionErrorMessage(error));
      if (data?.error) throw new Error(data.error);
      const incoming: AddedRoofPayload = {
        panels: Array.isArray(data?.panels) ? data.panels : [],
        roofSegments: Array.isArray(data?.roofSegments) ? data.roofSegments : [],
      };
      if (!incoming.panels.length) {
        toast({ title: "No solar roof data there", description: "Try clicking the center of another building roof." });
        return;
      }
      const preview = mergeAddedRoof(mergedPanels ?? [], assessmentAzimuths, assessmentPitches, assessmentSegmentAreas, incoming);
      if (preview.addedCount === 0) {
        toast({ title: "Roof already included", description: "Panels on that building are already on the map." });
        return;
      }
      const extraAz: Record<number, number> = {};
      const extraAreas: Record<number, number> = {};
      for (const s of incoming.roofSegments) {
        extraAz[s.segmentIndex] = s.azimuthDeg;
        if (typeof s.areaM2 === "number") extraAreas[s.segmentIndex] = s.areaM2;
      }
      const addedBuildable = applySolarFilters(incoming.panels, {
        propertyType,
        azimuths: extraAz,
        segmentAreas: extraAreas,
      }).panels.length;
      const panelW = si?.panelCapacityWatts ?? 400;
      const addedKw = Math.round(((addedBuildable * panelW) / 1000) * 10) / 10;
      setAddedRoofs((prev) => [...prev, incoming]);
      if (addedKw > 0) {
        setSystemKw((prev) => Math.round((prev + addedKw) * 10) / 10);
      }
      toast({
        title: addedBuildable > 0 ? "Added roof panels" : "Roof checked",
        description: addedBuildable > 0
          ? `Added ${addedBuildable} buildable panels (${addedKw} kW) to your layout.`
          : "That roof had no panels above the 80% sun and size rules.",
      });
    } catch (e: any) {
      toast({ title: "Could not add roof", description: e?.message || "Please try again.", variant: "destructive" });
    } finally {
      setAddingRoof(false);
    }
  };

  const handleAssess = async () => {
    const err = validateForm();
    if (err) {
      toast({ title: "Check your input", description: err, variant: "destructive" });
      return;
    }
    setLoading(true);
    setShowLifestyleForm(false);
    setQuizCompleted(false);
    setCouncilOutreachScript(null);
    // Sync the URL so this view is shareable
    const trimmed = address.trim();
    if (trimmed && searchParams.get("address") !== trimmed) {
      const next = new URLSearchParams(searchParams);
      next.set("address", trimmed);
      next.delete("lat"); next.delete("lng"); // the map point belonged to the previous address
      setSearchParams(next, { replace: true });
    }
    try {
      let assessedType = propertyType;
      if (!manualPropertyType.current) {
        const detected = await lookupPropertyType(trimmed);
        if (currentAddress.current.trim() !== trimmed) return;
        if (detected && !manualPropertyType.current) {
          assessedType = detected;
          setPropertyType(detected);
        }
      }
      // Reopening a property already looked up in this browser reuses the saved result: no wait, no Google lookups.
      const cacheKey = {
        address: trimmed, propertyType: assessedType,
        location: pickedLocation.current?.address === trimmed ? pickedLocation.current : null,
      };
      let data = readAssessmentCache<any>(localStorage, cacheKey);
      if (!data) {
        data = await callUnified(undefined, undefined, assessedType);
        if (data?.solarInsights) writeAssessmentCache(localStorage, cacheKey, data);
      }
      if (currentAddress.current.trim() !== trimmed) return;
      setResults(data);
      setAssessmentRun((n) => n + 1);
      
    } catch (e: any) {
      console.error("Assessment error:", e);
      // Results from an earlier lookup are still on screen, so a failed re-run isn't worth a
      // red toast -- the console has it. Only surface it when there'd otherwise be nothing to
      // show and the button would look like it did nothing.
      if (!results) {
        toast({
          title: "Couldn't build your profile",
          description: e.message || "Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  // Address links prefill the address and check TCAD; solar data is fetched on submit.

  const handleGetPersonalizedPlan = () => {
    setShowLifestyleForm(true);
    setTimeout(() => lifestyleRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  const handleGeneratePlan = async (lifestyleData: LifestyleData) => {
    setPlanLoading(true);
    try {
      // The calculator's own numbers for the size currently selected, so the solar card and
      // the outreach script quote exactly what's shown above rather than a separate estimate.
      const cls = classifyProperty(propertyType);
      const solar = rec
        ? buildSolarSummary(rec, cls, {
            annualUsageKwh,
            productionPerKw,
            isSSO: billingMode === "sso" && isSsoEligible(rec, cls, propertyType === "non-profit"),
            monthlyUsageKwh: activeMonthlyKwh,
            omPerKwYear,
          })
        : null;
      const data = await callUnified(lifestyleData, solar);

      const cardOpts = { propertyType, solarInsights: data.solarInsights, lifestyleData, neighborhoodSnapshot: data.neighborhoodSnapshot, solar };

      setResults({ ...data, recommendationCards: buildRecommendationCards(cardOpts) });
      setQuizCompleted(true);
      setCouncilOutreachScript(data.councilOutreachScript || null);
      setShowLifestyleForm(false);
      setTimeout(() => postQuizRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
      toast({ title: "Personalized plan ready", description: "Your tailored next steps are below." });
    } catch (e: any) {
      // The solar results above are unaffected, so log rather than toast.
      console.error("Plan error:", e);
    } finally {
      setPlanLoading(false);
    }
  };

  const lookupPropertyType = async (fullAddress: string) => {
    try {
      return await detectAssessmentPropertyType(fullAddress, async (match) => {
        let query = supabase.from("tcad_properties").select("property_type").ilike("situs_address", match.pattern);
        if (match.zip) query = query.eq("situs_zip", match.zip);
        const { data, error } = await query.limit(2);
        return error ? null : data;
      });
    } catch {
      return null;
    }
  };

  useEffect(() => {
    if (!address.trim() || manualPropertyType.current || searchParams.get("share") || window.location.pathname.startsWith("/solar-savings-austin/")) return;
    let cancelled = false;
    setTypeLookupStatus("checking");
    const timer = setTimeout(async () => {
      const detected = await lookupPropertyType(address);
      if (cancelled || manualPropertyType.current) return;
      if (detected) setPropertyType(detected);
      setTypeLookupStatus(detected ? "matched" : "unmatched");
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [address]);

  const handleAddressChange = (value: string) => {
    manualPropertyType.current = false;
    setTypeLookupStatus("idle");
    setAddress(value);
  };

  const handleStartOver = () => {
    setResults(null);
    setAssessmentRun((n) => n + 1);
    setQuizCompleted(false);
    setCouncilOutreachScript(null);
    setShowLifestyleForm(false);
    setAddress("");
    manualPropertyType.current = false;
    setTypeLookupStatus("idle");
    setPropertyType("single-family");
    if (searchParams.get("address")) {
      const next = new URLSearchParams(searchParams);
      next.delete("address");
      setSearchParams(next, { replace: true });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ---- Saved / shared assessments ----
  const getSnapshot = (): AssessmentSnapshot | null =>
    results
      ? {
          address: results.address || address.trim(),
          property_type: propertyType,
          results: { ...results, __quizCompleted: quizCompleted, __councilOutreachScript: councilOutreachScript },
          calculator_state: {
            monthlyBill, uploadedKwh, uploadedBillData, billParseSummary, billViewMode,
            costPerW, omPerKwYear, systemKw, billingMode, financeMode, loanTermYears, loanRate, federalOptions,
            roofLayout: saveRoofLayout({ panelEdits, excludedSegments, preferredSegments, addedRoofs, blockedAreas }),
          },
        }
      : null;

  const pendingRestore = useRef<Record<string, any> | null>(null);
  const [restoreStep, setRestoreStep] = useState(0);
  const [sharedView, setSharedView] = useState<string | null>(null);

  const openSaved = (row: AssessmentSnapshot) => {
    manualPropertyType.current = true;
    setTypeLookupStatus("idle");
    const r: any = row.results;
    const { __quizCompleted, __councilOutreachScript, ...rest } = r || {};
    setAddress(row.address);
    setPropertyType(row.property_type);
    setResults(rest);
    setQuizCompleted(!!__quizCompleted);
    setCouncilOutreachScript(__councilOutreachScript ?? null);
    setShowLifestyleForm(false);
    setAssessmentRun((n) => n + 1);
    pendingRestore.current = row.calculator_state as Record<string, any>;
    setRestoreStep(1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Apply saved settings after the default-reset effects have run, in two passes so the
  // billing-mode effect doesn't overwrite the saved system size.
  useEffect(() => {
    const s = pendingRestore.current;
    if (!s || restoreStep === 0 || needsResize) return;
    if (restoreStep === 1) {
      // Restore after assessmentRun clears the previous property, before applying its size.
      const layout = restoreRoofLayout(s.roofLayout);
      setAddedRoofs(layout.addedRoofs);
      setBlockedAreas(layout.blockedAreas);
      setExcludedSegments(layout.excludedSegments);
      setPreferredSegments(layout.preferredSegments);
      setPanelEdits(layout.panelEdits);
      setMonthlyBill(s.monthlyBill ?? 150);
      setUploadedKwh(s.uploadedKwh ?? null);
      setUploadedBillData(s.uploadedBillData ?? null);
      setBillParseSummary(s.billParseSummary ?? null);
      if (s.uploadedKwh) setBillParseState("done");
      setBillViewMode(s.billViewMode ?? "estimate");
      setFinanceMode(s.financeMode ?? "cash");
      setLoanTermYears(s.loanTermYears ?? 20);
      setLoanRate(s.loanRate ?? 6);
      setFederalOptions(s.federalOptions ?? { eligible: true, lowIncome: false, domesticContent: false, rebateReducesBasis: false });
      setBillingMode(s.billingMode ?? "vos");
      setRestoreStep(2);
    } else {
      // Batch CSV uploads save "maxFit" instead of a size: open at the most the roof fits.
      if (s.systemKw != null) setSystemKw(s.systemKw);
      else if (s.maxFit && solarMaxKw > 0) setSystemKw(solarMaxKw);
      if (s.costPerW != null) setCostPerW(s.costPerW);
      if (typeof s.omPerKwYear === "number") setOmPerKwYear(s.omPerKwYear);
      pendingRestore.current = null;
      setRestoreStep(0);
    }
  }, [restoreStep, needsResize]);

  const { shareSlug } = useParams();
  const shareCode = shareCodeFromSlug(shareSlug);
  const shareToken = searchParams.get("share");
  useEffect(() => {
    if (!shareToken && !shareCode) return;
    (async () => {
      const { data, error } = shareToken
        ? await supabase.rpc("get_shared_assessment", { _token: shareToken })
        : await supabase.rpc("get_shared_assessment_by_code", { _code: shareCode! });
      const row = Array.isArray(data) ? data[0] : null;
      if (error || !row) {
        toast({ title: "Shared link not found", description: "It may have been deleted.", variant: "destructive" });
        return;
      }
      setSharedView(row.address);
      openSaved(row as AssessmentSnapshot);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shareToken, shareCode]);

  return (
    <div className="min-h-screen bg-background">
      <PageHeader
        title="Calculate Solar Savings in Austin"
        subtitle="Find out your solar potential and estimated savings based on Austin's energy and solar buyback policies."
        action={<AccountAuthButton />}
        {...(searchParams.get("from") === "city-of-austin-property" ? { backTo: "/city-of-austin-property", backLabel: "Back to City of Austin Property" } : {})}
      />
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="text-sm text-muted-foreground">
              {sharedView && <>Viewing a shared assessment for <span className="font-medium text-foreground">{sharedView}</span>. Change anything to explore your own options.</>}
            </div>
            <SavedPropertiesDrawer getSnapshot={getSnapshot} onOpenSaved={openSaved} />
          </div>
          <Button asChild variant="outline" className="mb-5">
            <Link to={`/austin-solar-options${address.trim() ? `?address=${encodeURIComponent(address.trim())}` : ""}`}>Austin Solar Options — step by step</Link>
          </Button>


          {/* Address Form */}
          <Card className="mb-8 shadow-lg border-2">
            <CardContent className="pt-6 space-y-4">
              {/* Address full width */}
              <div>
                <Label htmlFor="address" className="text-xs text-muted-foreground mb-1.5 block">Address</Label>
                <AddressAutocomplete
                  id="address"
                  value={address}
                  onChange={handleAddressChange}
                  onKeyDown={(e) => e.key === "Enter" && !loading && handleAssess()}
                />
              </div>

              {/* Property type + Bill side by side */}
              <div className="grid md:grid-cols-2 gap-4 items-start">
                <div>
                  <Label htmlFor="propertyType" className="text-xs text-muted-foreground mb-1.5 block">Property type</Label>
                  <Select value={propertyType} onValueChange={(value) => {
                    manualPropertyType.current = true;
                    setTypeLookupStatus("idle");
                    setPropertyType(value);
                  }}>
                    <SelectTrigger id="propertyType" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="single-family">Single family</SelectItem>
                      <SelectItem value="multi-family">Multi-family</SelectItem>
                      <SelectItem value="condo">Condo</SelectItem>
                      <SelectItem value="commercial">Commercial</SelectItem>
                      <SelectItem value="non-profit">Non-profit</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground mt-1.5" role="status">
                    {typeLookupStatus === "checking" ? "Checking TCAD property type…" : typeLookupStatus === "matched" ? "Property type matched from TCAD. Nonprofit ownership must be selected manually." : typeLookupStatus === "unmatched" ? "No unique TCAD type found. Confirm the property type above." : null}
                  </p>
                </div>

                {isMultifamily ? null : (propertyType === "commercial" || propertyType === "non-profit") ? (
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <Label className="text-xs text-muted-foreground">Monthly bill</Label>
                      <span className="text-xs text-muted-foreground">~{billToMonthlyKwh(monthlyBill).toLocaleString()} kWh/mo</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">$</span>
                      <Input
                        type="number"
                        min={0}
                        step={propertyType === "commercial" ? 100 : 50}
                        value={monthlyBill}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!isNaN(v) && v >= 0) { setMonthlyBill(v); setBillViewMode("estimate"); }
                        }}
                        className="h-10 flex-1 text-sm"
                      />
                    </div>
                  </div>
                ) : (
                  <div>
                    <input
                      ref={billInputRef}
                      type="file"
                      accept=".pdf"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) processBillFile(file);
                        e.target.value = "";
                      }}
                    />
                    <div className="flex items-center gap-2 mb-1.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          title={billParseState === "done"
                            ? billViewMode === "bill" ? "Switch to estimate" : "Switch to uploaded bill"
                            : "Upload your Austin Energy bill PDF"}
                          onClick={() => {
                            if (billParseState === "done") {
                              setBillViewMode(billViewMode === "bill" ? "estimate" : "bill");
                            } else {
                              billInputRef.current?.click();
                            }
                          }}
                          disabled={billParseState === "parsing"}
                          className={`h-6 w-6 flex items-center justify-center rounded transition-colors ${
                            billParseState === "done" && billViewMode === "bill"
                              ? "bg-primary/10 text-primary hover:bg-primary/20"
                              : billParseState === "done"
                              ? "text-primary/50 hover:bg-primary/10 hover:text-primary"
                              : billParseState === "error"
                              ? "bg-destructive/10 text-destructive hover:bg-destructive/20"
                              : "text-muted-foreground hover:text-primary hover:bg-primary/10"
                          }`}
                        >
                          {billParseState === "parsing" ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : billParseState === "done" ? (
                            <CheckCircle className="h-3.5 w-3.5" />
                          ) : billParseState === "error" ? (
                            <XCircle className="h-3.5 w-3.5" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <Label className="text-xs text-muted-foreground">Monthly bill</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        {billViewMode === "bill" && billParseSummary ? (
                          <span className="tabular-nums text-sm">
                            <span className="font-semibold">${billParseSummary.avgBill}</span>
                            <span className="text-muted-foreground"> · {billParseSummary.avgKwh} kWh/mo</span>
                          </span>
                        ) : (
                          <span className="tabular-nums text-sm">
                            <span className="font-semibold">${monthlyBill}</span>
                            <span className="text-muted-foreground"> · ~{billToMonthlyKwh(monthlyBill).toLocaleString()} kWh/mo</span>
                          </span>
                        )}
                        {billParseState === "done" && billViewMode === "bill" && (
                          <button
                            type="button"
                            title="Clear uploaded bill"
                            onClick={(e) => {
                              e.stopPropagation();
                              setBillParseState("idle");
                              setBillParseSummary(null);
                              setBillParseError(null);
                              setUploadedKwh(null);
                              setUploadedBillData(null);
                              setBillViewMode("estimate");
                              if (billInputRef.current) billInputRef.current.value = "";
                            }}
                            className="h-5 w-5 flex items-center justify-center rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {billViewMode === "bill" && billParseState === "done" ? (
                      <div className="text-xs text-muted-foreground py-1">
                        {billParseSummary?.months} months of data · using real usage for calculations
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center h-10">
                          <Slider
                            min={50}
                            max={600}
                            step={10}
                            value={[monthlyBill]}
                            onValueChange={([v]) => { setMonthlyBill(v); setBillViewMode("estimate"); }}
                          />
                        </div>
                        {billParseState === "error" && (
                          <p className="text-xs text-destructive mt-1">{billParseError}</p>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Bill history chart, shown inside the card when bill is uploaded */}
              {uploadedBillData && (
                <div>
                  <p className="text-xs text-muted-foreground mb-2">Average monthly usage from your bill (kWh)</p>
                  <ResponsiveContainer width="100%" height={120}>
                    <BarChart data={uploadedBillData} margin={{ top: 0, right: 4, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="label" tick={{ fontSize: 9 }} />
                      <YAxis tick={{ fontSize: 10 }} width={36} />
                      <Tooltip formatter={(v: number) => [`${v} kWh`, "Usage"]} />
                      <Bar dataKey="kwh" fill="hsl(var(--primary))" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Build button full width */}
              <Button
                onClick={handleAssess}
                disabled={loading}
                className="w-full bg-gradient-to-r from-secondary to-accent hover:opacity-90"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Building…
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    See my solar potential
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Results */}
          {results && (
            <div className="space-y-6 animate-slide-up">
              {/* Sticky scope: sticky control card is contained within this div and won't persist past it */}
              <div className="space-y-6">
                {/* ☀️ Solar Overview */}
                {si && (
                  <>
                    <SectionHeading emoji="☀️" title="Solar Overview" />

                    {/* Roof map, full width */}
                    <Card className="border-2 border-primary/20 overflow-hidden">
                      <CardContent className="p-0">
                        <MapTokenLoader>
                          <SatellitePane
                            lat={results.solarCenter?.lat ?? results.center?.[1] ?? 30.2672}
                            lon={results.solarCenter?.lon ?? results.center?.[0] ?? -97.7431}
                            className="w-full h-[480px]"
                            {...solarFilter.paneProps}
                            inactivePanels={inactiveSurfacePanels}
                            preferredSegments={preferredSegments}
                            panelHeightM={results.panelDims?.h}
                            panelWidthM={results.panelDims?.w}
                            segmentAzimuths={assessmentAzimuths}
                            segmentPitches={assessmentPitches}
                            fitKey={`${results.solarCenter?.lat ?? ""},${results.solarCenter?.lon ?? ""},${assessmentRun},${addedRoofs.length},${[...excludedSegments].sort((a, b) => a - b).join("-")}`}
                            onPickLocation={loading ? undefined : handleRoofPick}
                            onAddRoof={loading ? undefined : handleAddRoof}
                            addingRoof={addingRoof}
                            blockedAreas={blockedAreas}
                            onAddBlockedArea={(area) => setBlockedAreas((prev) => [...prev, area])}
                            onClearBlockedAreas={() => setBlockedAreas([])}
                            onSegmentClick={roofSurfaces.length > 0 ? toggleSegment : undefined}
                            panelEdits={panelEdits}
                            onPanelClick={roofSurfaces.length > 0 && si?.panelCapacityWatts ? togglePanel : undefined}
                            selectedPanelCount={
                              assessmentPanels && si?.panelCapacityWatts
                                ? Math.round(systemKw * 1000 / si.panelCapacityWatts)
                                : undefined
                            }
                          />
                        </MapTokenLoader>
                        {si.campusNotice && (
                          <p role="note" className="border-t border-border px-3 py-2 text-sm text-muted-foreground">{si.campusNotice}</p>
                        )}
                        {classifyProperty(propertyType) !== "residential" && (
                          <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">Potential arrays exclude individual roof surfaces under 2,000 square feet.</p>
                        )}
                        {roofSurfaces.length > 0 && (
                          <div className="p-3 border-t border-border space-y-2">
                            <p className="text-xs text-muted-foreground">
                              Roof surfaces — click a surface on the map or below to include or remove it (for example panels placed on trees, ground or a carport). To change one panel at a time, choose “Edit single panels” on the map and click a panel. System size and savings update automatically.
                            </p>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" aria-label="Roof surface color key">
                              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-primary" aria-hidden="true" />Green = included in system size and savings</span>
                              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-accent" aria-hidden="true" />Yellow = deselected</span>
                              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm bg-roof-available" aria-hidden="true" />Blue = available to add</span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {roofSurfaces.map(({ seg, count }) => {
                                const activeCount = activeSurfaceCounts[seg] ?? 0;
                                const on = activeCount > 0;
                                const deselected = excludedSegments.has(seg);
                                const az = assessmentAzimuths[seg];
                                const dir = az == null ? "" : ["N","NE","E","SE","S","SW","W","NW"][Math.round(((az % 360) + 360) % 360 / 45) % 8] + "-facing, ";
                                return (
                                  <Button key={seg} type="button" size="sm" variant={on ? "default" : "outline"}
                                    aria-pressed={on} onClick={() => toggleSegment(seg)}
                                    className={on
                                      ? "h-auto min-h-8 whitespace-normal border border-primary bg-primary text-left text-xs text-primary-foreground hover:bg-primary/90"
                                      : deselected ? "h-auto min-h-8 whitespace-normal border-accent bg-accent text-left text-xs text-accent-foreground hover:bg-accent/90 hover:text-accent-foreground"
                                      : "h-auto min-h-8 whitespace-normal border-roof-available bg-roof-available/15 text-left text-xs text-foreground hover:bg-roof-available/25"}>
                                    Surface {seg + 1} · {dir}{count} panels · {on ? `${activeCount} included` : deselected ? "Deselected" : "Available to add"}
                                  </Button>
                                );
                              })}
                              {(excludedSegments.size > 0 || hasPanelEdits(panelEdits)) && (
                                <Button type="button" size="sm" variant="ghost" className="h-7 text-xs" onClick={() => { setExcludedSegments(new Set()); setPreferredSegments([]); setPanelEdits(NO_PANEL_EDITS); setNeedsResize(true); }}>
                                  Reset
                                </Button>
                              )}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {rec && (
                      <SolarBillingToggle
                        rec={rec}
                        propertyClass={classifyProperty(propertyType)}
                        isNonProfit={propertyType === "non-profit"}
                        billingMode={billingMode}
                        onBillingModeChange={setBillingMode}
                        systemKw={systemKw}
                      />
                    )}

                    {rec && (
                      <SolarProgramView
                        rec={rec}
                        recommendedKw={recommendedKw}
                        propertyClass={classifyProperty(propertyType)}
                        isNonProfit={propertyType === "non-profit"}
                        systemKw={systemKw}
                        onSystemKwChange={setSystemKw}
                        billingMode={billingMode}
                        onBillingModeChange={setBillingMode}
                        annualUsageKwh={annualUsageKwh}
                        productionPerKw={productionPerKw}
                        loanTermYears={effectiveLoanTerm}
                        loanInterestRate={loanRate / 100}
                        monthlyUsageKwh={activeMonthlyKwh}
                        carbonOffsetKgPerMwh={si.carbonOffsetKgPerMwh}
                        sunshineHrsDisplay={sunshineHrsDisplay}
                        roofSqft={roofSqft}
                        panelCount={buildablePanels}
                        imageryQuality={si.imageryQuality}
                        imageryDate={imageryDateStr}
                        onCostPerWChange={setCostPerW}
                        omPerKwYear={omPerKwYear}
                        onOmPerKwYearChange={setOmPerKwYear}
                        federalOptions={federalOptions}
                        onFederalOptionsChange={setFederalOptions}
                        financingSlot={billingMode === "vos" && !isMultifamily && (
                          <div className="rounded-lg border border-border bg-card p-4">
                            <Tabs value={financeMode} onValueChange={(v) => setFinanceMode(v as "cash" | "finance")}>
                              <div className="flex items-center gap-3 mb-4">
                                <span className="text-sm text-muted-foreground shrink-0">Financing</span>
                                <TabsList className="h-7">
                                  <TabsTrigger value="cash" className="text-xs px-3 h-6">Cash</TabsTrigger>
                                  <TabsTrigger value="finance" className="text-xs px-3 h-6">Finance</TabsTrigger>
                                </TabsList>
                              </div>
                              <TabsContent value="finance" className="mt-0 space-y-4">
                                <div>
                                  <div className="flex items-baseline gap-2 text-sm mb-2">
                                    <span className="text-muted-foreground">Loan term</span>
                                    <span className="font-semibold">{loanTermYears} years</span>
                                  </div>
                                  <Slider min={5} max={30} step={5} value={[loanTermYears]} onValueChange={([v]) => setLoanTermYears(v)} />
                                </div>
                                <div>
                                  <div className="flex items-baseline gap-2 text-sm mb-2">
                                    <span className="text-muted-foreground">Interest rate</span>
                                    <span className="font-semibold">{loanRate}%</span>
                                  </div>
                                  <Slider min={3} max={12} step={0.5} value={[loanRate]} onValueChange={([v]) => setLoanRate(v)} />
                                </div>
                              </TabsContent>
                            </Tabs>
                          </div>
                        )}
                      />
                    )}

                  </>
                )}

                {/* 🏘️ Your Block */}
                <SectionHeading emoji="🏘️" title="Solar in your neighborhood" />
                <div className="grid md:grid-cols-2 gap-4">
                  <NeighborhoodSnapshot
                    zipCode={results.zipCode}
                    installationsInZip={results.neighborhoodSnapshot.installationsInZip}
                    pendingPermitsInZip={results.neighborhoodSnapshot.pendingPermitsInZip}
                    averageSystemKw={results.neighborhoodSnapshot.averageSystemKw}
                    newest={results.neighborhoodSnapshot.newest}
                  />
                  <MapTokenLoader>
                    <Card className="border-2 border-primary/20 overflow-hidden">
                      <CardContent className="p-0">
                        <Map
                          center={results.center || [-97.7431, 30.2672]}
                          zoom={14}
                          markers={results.locations || []}
                          className="h-[340px]"
                          onMarkerClick={(id) => {
                            if (id !== "target-property") window.open(`/installation/${id}`, "_blank");
                          }}
                        />
                      </CardContent>
                    </Card>
                  </MapTokenLoader>
                </div>

                <ZipSolarAdoptionTrend zipCode={results.zipCode} />



                {/* Contact CTA */}
                <ContactCtaCard {...getCtaCopy(classifyProperty(propertyType), ssoEligible)} />

                {/* Quiz gate / lifestyle form, while quiz not yet completed. Residential/
                    multifamily only -- EVs, home electrification, etc. don't fit a commercial
                    or non-profit property. */}
                {!quizCompleted && classifyProperty(propertyType) !== "commercial" && (
                  !showLifestyleForm ? (
                    <Card className="border-2 border-primary/30 shadow-md bg-gradient-to-br from-primary/5 via-background to-background">
                      <CardContent className="py-6 flex flex-col items-center text-center gap-3">
                        <div className="h-11 w-11 rounded-full bg-primary/10 flex items-center justify-center">
                          <Sparkles className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <p className="text-xl font-bold text-foreground">What else can you do beyond solar?</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            EVs, home electrification, efficiency upgrades, community action. A 1-minute quiz surfaces the highest-impact moves for your specific situation.
                          </p>
                        </div>
                        <Button
                          onClick={handleGetPersonalizedPlan}
                          size="lg"
                          className="w-full bg-gradient-to-r from-secondary to-accent hover:opacity-90"
                        >
                          <Sparkles className="mr-2 h-4 w-4" />
                          Find out
                        </Button>
                      </CardContent>
                    </Card>
                  ) : (
                    <div ref={lifestyleRef} className="animate-slide-up">
                      <LifestyleAssessmentForm
                        onSubmit={handleGeneratePlan}
                        loading={planLoading}
                        initialHomeType={propertyType}
                      />
                    </div>
                  )
                )}
              </div>

              {/* Next Steps: outside sticky scope so control card scrolls away on arrival */}
              {quizCompleted && (
                <div ref={postQuizRef} className="space-y-6 animate-slide-up">
                  <SectionHeading emoji="✅" title="Next Steps" />
                  <RecommendationCards cards={results.recommendationCards || []} />

                  <SectionHeading emoji="🏛️" title="Your council representative" />
                  <CouncilMemberCard
                    councilMember={{
                      ...results.councilMember,
                      lookupSucceeded: results.dataPoints.councilLookupSource === "arcgis",
                    }}
                  />
                  {councilOutreachScript && (
                    <CouncilOutreachCard
                      script={councilOutreachScript}
                      councilName={results.councilMember.name}
                      councilEmail={results.councilMember.email}
                      district={results.councilMember.district}
                    />
                  )}

                  <div className="flex justify-center gap-3 flex-wrap">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setQuizCompleted(false);
                        setCouncilOutreachScript(null);
                        setShowLifestyleForm(true);
                        setTimeout(
                          () => lifestyleRef.current?.scrollIntoView({ behavior: "smooth" }),
                          100,
                        );
                      }}
                    >
                      Retake lifestyle assessment
                    </Button>
                    <Button variant="outline" onClick={() => window.print()}>
                      <Printer className="mr-2 h-4 w-4" />
                      Print / Save as PDF
                    </Button>
                  </div>
                </div>
              )}

              {/* Share card, placed after recommendations & plan */}
              <ShareAssessmentCard address={results.address || address} />

              <div className="flex justify-center">
                <Button variant="ghost" onClick={handleStartOver}>
                  Start over with a new address
                </Button>
              </div>

              {/* AI / data disclaimer, bottom of page */}
              <Alert className="border-primary/30 bg-primary/5">
                <AlertCircle className="h-4 w-4 text-primary" />
                <AlertTitle>How we built this</AlertTitle>
                <AlertDescription>
                  Solar potential comes from Google Solar API. Neighborhood counts come from Austin's
                  open permit data. Council district is resolved live from Austin's ArcGIS service.
                  All recommendations and savings estimates are calculated from your property data.
                  For a precise, certified energy efficiency rating, schedule a professional audit
                  through Austin Energy's Home Performance program.{" "}
                  <button
                    onClick={() => navigate("/data-sources")}
                    className="text-primary font-medium hover:underline"
                  >
                    See full methodology
                  </button>
                  .
                </AlertDescription>
              </Alert>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PropertyAssessment;
