import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { Play, Pause } from "lucide-react";
import { No2Section } from "@/components/No2Section";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import Map from "@/components/Map";
import MapTokenLoader from "@/components/MapTokenLoader";
import { Slider } from "@/components/ui/slider";
import { useSeo } from "@/hooks/use-seo";
import PageHeader from "@/components/PageHeader";
import PermitTimingChart from "@/components/PermitTimingChart";
import type { TimingMonth, TimingYear } from '../../supabase/functions/_shared/permit-timing';
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import {
  TrendingUp,
  Building2,
  Zap,
  Calendar,
  ArrowRight,
  ExternalLink,
  Home,
  Car,
  TreePine,
} from "lucide-react";

const MONTH_ABBR = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function fmtYm(ym: number): string {
  return `${MONTH_ABBR[(ym % 100) - 1]} ${Math.floor(ym / 100)}`;
}

const CityOverview = () => {
  useSeo({
    title: "City Overview",
    description: "Track Austin's clean energy progress with real-time solar permit data, installation trends, and city-wide adoption metrics.",
  });
  const navigate = useNavigate();
  const [stats, setStats] = useState<any>(null);
  const [recentInstallations, setRecentInstallations] = useState<any[]>([]);
  const [yearlyData, setYearlyData] = useState<any[]>([]);
  const [timelineData, setTimelineData] = useState<TimingMonth[]>([]);
  const [batteryTimelineData, setBatteryTimelineData] = useState<TimingMonth[]>([]);
  const [annualTimelineData, setAnnualTimelineData] = useState<TimingYear[]>([]);
  const [annualBatteryTimelineData, setAnnualBatteryTimelineData] = useState<TimingYear[]>([]);
  const [timelineError, setTimelineError] = useState(false);
  const [unclassifiedTimingCount, setUnclassifiedTimingCount] = useState(0);
  const [chartMode, setChartMode] = useState<'perPeriod' | 'cumulative'>('cumulative');
  const [chartMetric, setChartMetric] = useState<'count' | 'capacity'>('count');
  const [chartPeriod, setChartPeriod] = useState<'quarter' | 'year'>('quarter');
  const [quarterlyData, setQuarterlyData] = useState<any[]>([]);
  const [isLoadingQuarterly, setIsLoadingQuarterly] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingYearly, setIsLoadingYearly] = useState(true);
  const [isLoadingTimeline, setIsLoadingTimeline] = useState(true);
  const [builtRows, setBuiltRows] = useState<Array<{ year: number; property_type: string; zip: string; built_count: number }>>([]);
  const [solarRows, setSolarRows] = useState<Array<{ year: number; permit_class: string; zip: string; solar_count: number }>>([]);
  const [isLoadingAdoption, setIsLoadingAdoption] = useState(true);
  const [solarTimingClass, setSolarTimingClass] = useState<'all' | 'residential' | 'commercial'>('all');
  const [solarTimingLoading, setSolarTimingLoading] = useState(false);
  const [classTiming, setClassTiming] = useState<{ month: TimingMonth[]; year: TimingYear[]; excluded: number } | null>(null);
  const [shortExcluded, setShortExcluded] = useState({ solar: 0, batteryOnly: 0 });
  const timingCache = useRef<Record<string, { month: TimingMonth[]; year: TimingYear[]; excluded: number }>>({});
  useEffect(() => {
    if (solarTimingClass === 'all') { setClassTiming(null); return; }
    const cached = timingCache.current[solarTimingClass];
    if (cached) { setClassTiming(cached); return; }
    let cancelled = false;
    setSolarTimingLoading(true);
    Promise.all(['month', 'year'].map(period => supabase.functions.invoke('fiscal-year-stats', { body: { permitTiming: true, period, permitClass: solarTimingClass } })))
      .then(([m, y]) => {
        if (m.error || y.error || !Array.isArray(m.data?.solar) || !Array.isArray(y.data?.solar)) throw new Error('timing');
        const value = { month: m.data.solar, year: y.data.solar, excluded: m.data.excludedShort?.solar ?? 0 };
        timingCache.current[solarTimingClass] = value;
        if (!cancelled) setClassTiming(value);
      })
      .catch(() => { if (!cancelled) setTimelineError(true); })
      .finally(() => { if (!cancelled) setSolarTimingLoading(false); });
    return () => { cancelled = true; };
  }, [solarTimingClass]);
  const solarTiming = classTiming ?? { month: timelineData, year: annualTimelineData, excluded: shortExcluded.solar };
  const [propertyTypeFilter, setPropertyTypeFilter] = useState<'all' | 'residential' | 'commercial'>('all');
  const [zipFilter, setZipFilter] = useState<string>('all');
  const [mapMarkers, setMapMarkers] = useState<any[]>([]);
  const [allPoints, setAllPoints] = useState<Array<[string, number, number, number, string | null, number?]>>([]);
  // Per-section slider state
  const [no2Months, setNo2Months] = useState<string[]>([]);
  const [no2Labels, setNo2Labels] = useState<string[]>([]);
  const [no2Idx, setNo2Idx] = useState(0);
  const [no2Playing, setNo2Playing] = useState(false);
  const [solarIdx, setSolarIdx] = useState(0);
  const [solarPlaying, setSolarPlaying] = useState(false);
  const [mapFitKey, setMapFitKey] = useState<string | undefined>(undefined);
  const [isLoadingMapData, setIsLoadingMapData] = useState(false);
  const [currentZoom, setCurrentZoom] = useState(10);
  const loadingTimeoutRef = useRef<NodeJS.Timeout>();

  // Year range 2013 → current year
  const solarYears = useMemo(() => {
    const years: number[] = [];
    const end = new Date().getFullYear();
    for (let y = 2013; y <= end; y++) years.push(y);
    return years;
  }, []);

  // Initialise solarIdx to the latest year on mount
  useEffect(() => {
    if (solarYears.length) setSolarIdx(solarYears.length - 1);
  }, [solarYears.length]);

  // Callback for No2Section to hand back its months/labels on first load
  const handleNo2DataLoad = useCallback((months: string[], labels: string[]) => {
    setNo2Months(months);
    setNo2Labels(labels);
    setNo2Idx(months.length - 1);
  }, []);

  // Auto-play timers
  useEffect(() => {
    if (!no2Playing || !no2Months.length) return;
    const id = setInterval(() => {
      setNo2Idx((prev) => (prev >= no2Months.length - 1 ? 0 : prev + 1));
    }, 400);
    return () => clearInterval(id);
  }, [no2Playing, no2Months.length]);

  useEffect(() => {
    if (!solarPlaying || !solarYears.length) return;
    const id = setInterval(() => {
      setSolarIdx((prev) => (prev >= solarYears.length - 1 ? 0 : prev + 1));
    }, 600);
    return () => clearInterval(id);
  }, [solarPlaying, solarYears.length]);

  // YYYYMM ceiling for the solar map filter (end of selected year)
  const currentYearMonth = solarYears.length > 0 ? solarYears[solarIdx] * 100 + 12 : 0;

  const QUARTER_COLORS = [
    'hsl(var(--primary))',
    'hsl(var(--secondary))',
    'hsl(142, 76%, 36%)',
    'hsl(280, 65%, 60%)',
    'hsl(25, 95%, 53%)',
    'hsl(199, 89%, 48%)',
  ];

  useEffect(() => {
    const loadData = async () => {
      try {
        // Load cached stats
        const { data: cachedStats } = await supabase
          .from('cached_stats')
          .select('*');

        // Load installations for map (using view for corrections)
        const { data: installations } = await supabase
          .from('solar_installations_view')
          .select('*')
          .not('latitude', 'is', null)
          .not('longitude', 'is', null)
          .order('completed_date', { ascending: false })
          .limit(200);

        console.log('Loaded installations for map:', installations?.length || 0);

        // Calculate capacity for rolling 12 months
        const now = new Date();
        const twelveMonthsAgoForCapacity = new Date(now);
        twelveMonthsAgoForCapacity.setMonth(now.getMonth() - 12);
        const startDateForCapacity = twelveMonthsAgoForCapacity.toISOString().split('T')[0];
        
        const { data: thisYearInstallations } = await supabase
          .from('solar_installations_view')
          .select('installed_kw')
          .gte('completed_date', startDateForCapacity);

        const thisYearCapacityKW = thisYearInstallations?.reduce(
          (sum, inst) => sum + (Number(inst.installed_kw) || 0),
          0
        ) || 0;

        // Get accurate total count of all installations
        const { count: totalProjectsCount, error: totalCountError } = await supabase
          .from('solar_installations_view')
          .select('id', { head: true, count: 'exact' });

        if (totalCountError) {
          console.error('Error counting total installations:', totalCountError);
        }

        // Calculate rolling 12 months installations
        const today = new Date();
        const twelveMonthsAgo = new Date(today);
        twelveMonthsAgo.setMonth(today.getMonth() - 12);
        const startDate = twelveMonthsAgo.toISOString().split('T')[0];

        // Use a count query to avoid row limits and align with "completed installations"
        const { count: completedThisYear, error: countError } = await supabase
          .from('solar_installations_view')
          .select('id', { head: true, count: 'exact' })
          .gte('completed_date', startDate);

        if (countError) {
          console.error('Error counting completed installations this year:', countError);
        }

        const thisYearInstalls = typeof completedThisYear === 'number' ? completedThisYear : 0;

        setStats({
          cached: cachedStats,
          thisYearCapacityKW: thisYearCapacityKW,
          thisYearInstalls,
          totalInstalls: typeof totalProjectsCount === 'number' ? totalProjectsCount : 0
        });

        setRecentInstallations(installations || []);
        // Set initial map markers (commercial = blue, residential/other = green)
        const initialMarkers = (installations || []).slice(0, 100).map(install => ({
          coordinates: [install.longitude, install.latitude] as [number, number],
          title: install.address,
          address: install.address,
          capacity: install.installed_kw ? `${install.installed_kw} kW` : 'Capacity unknown',
          installDate: install.completed_date || install.issued_date,
          id: install.id,
          color: String(install.permit_class || '').toLowerCase() === 'commercial' ? '#2563eb' : '#22c55e'
        }));
        console.log('Setting initial map markers:', initialMarkers.length);
        setMapMarkers(initialMarkers);
        setIsLoading(false);

        // Data sync is now admin-only; public pages read cached data only
      } catch (error) {
        console.error('Error loading city data:', error);
        setIsLoading(false);
      }
    };

    const loadYearlyData = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('yearly-stats');
        if (error) throw error;
        // Transform data to separate solar-only from battery installations
        const transformedData = (data.data || []).map((item: any) => ({
          ...item,
          solarOnly: item.count - item.batteryCount
        }));
        setYearlyData(transformedData);
        setIsLoadingYearly(false);
      } catch (error) {
        console.error('Error loading yearly data:', error);
        setIsLoadingYearly(false);
      }
    };

    const loadTimelineData = async () => {
      try {
        const [monthly, annual] = await Promise.all([
          supabase.functions.invoke('fiscal-year-stats', { body: { permitTiming: true, period: 'month' } }),
          supabase.functions.invoke('fiscal-year-stats', { body: { permitTiming: true, period: 'year' } }),
        ]);
        if (monthly.error) throw monthly.error;
        if (annual.error) throw annual.error;
        const data = monthly.data;
        if (!Array.isArray(data?.solar) || !Array.isArray(data?.batteryOnly)) throw new Error('Invalid permit timing response');
        if (!Array.isArray(annual.data?.solar) || !Array.isArray(annual.data?.batteryOnly)) throw new Error('Invalid annual permit timing response');
        setTimelineData(data.solar);
        setBatteryTimelineData(data.batteryOnly);
        setAnnualTimelineData(annual.data.solar);
        setAnnualBatteryTimelineData(annual.data.batteryOnly);
        setUnclassifiedTimingCount(data.unclassifiedCount ?? 0);
        setShortExcluded({ solar: data.excludedShort?.solar ?? 0, batteryOnly: data.excludedShort?.batteryOnly ?? 0 });
        setIsLoadingTimeline(false);
      } catch (error) {
        console.error('Error loading timeline data:', error);
        setTimelineError(true);
        setIsLoadingTimeline(false);
      }
    };

    const loadAdoptionData = async () => {
      try {
        // Paginate both aggregated views
        const fetchAll = async <T,>(table: string, columns: string): Promise<T[]> => {
          const pageSize = 1000;
          let from = 0;
          const out: T[] = [];
          // eslint-disable-next-line no-constant-condition
          while (true) {
            const { data, error } = await (supabase as any)
              .from(table)
              .select(columns)
              .range(from, from + pageSize - 1);
            if (error) throw error;
            if (!data || data.length === 0) break;
            out.push(...(data as T[]));
            if (data.length < pageSize) break;
            from += pageSize;
          }
          return out;
        };

        const [built, solar] = await Promise.all([
          fetchAll<any>('tcad_built_by_year_type_zip', 'year, property_type, zip, built_count'),
          fetchAll<any>('solar_permits_by_year_class_zip', 'year, permit_class, zip, solar_count'),
        ]);

        setBuiltRows(
          built
            .filter((r) => r.year != null)
            .map((r) => ({
              year: Number(r.year),
              property_type: String(r.property_type || 'unknown'),
              zip: String(r.zip || 'unknown'),
              built_count: Number(r.built_count) || 0,
            }))
        );
        setSolarRows(
          solar
            .filter((r) => r.year != null)
            .map((r) => ({
              year: Number(r.year),
              permit_class: String(r.permit_class || 'unknown').toLowerCase(),
              zip: String(r.zip || 'unknown'),
              solar_count: Number(r.solar_count) || 0,
            }))
        );
      } catch (err) {
        console.error('Error loading adoption data:', err);
      } finally {
        setIsLoadingAdoption(false);
      }
    };

    loadData();
    loadYearlyData();
    loadTimelineData();
    loadAdoptionData();
  }, []);

  // Load quarterly data on mount
  useEffect(() => {
    const loadQuarterlyData = async () => {
      setIsLoadingQuarterly(true);
      try {
        const { data: result, error } = await supabase.functions.invoke('quarterly-stats');
        if (error) throw error;
        setQuarterlyData(result.data || []);
      } catch (error) {
        console.error('Error loading quarterly data:', error);
      } finally {
        setIsLoadingQuarterly(false);
      }
    };
    loadQuarterlyData();
  }, []);

  // Refresh map markers when filters change (silently — no loading spinner after initial load).
  const didMountFiltersRef = useRef(false);
  useEffect(() => {
    if (!didMountFiltersRef.current) {
      didMountFiltersRef.current = true;
      return;
    }
    let cancelled = false;
    const loadFilteredMarkers = async () => {
      try {
        let query = supabase
          .from('solar_installations_view')
          .select('*')
          .not('latitude', 'is', null)
          .not('longitude', 'is', null);
        if (zipFilter !== 'all') query = query.eq('original_zip', zipFilter);
        if (propertyTypeFilter !== 'all') query = query.ilike('permit_class', propertyTypeFilter);
        const { data, error } = await query
          .order('completed_date', { ascending: false })
          .limit(100);
        if (error) throw error;
        if (cancelled) return;
        const newMarkers = (data || []).map((install: any) => ({
          coordinates: [install.longitude, install.latitude] as [number, number],
          title: install.address,
          address: install.address,
          capacity: install.installed_kw ? `${install.installed_kw} kW` : 'Capacity unknown',
          installDate: install.completed_date || install.issued_date,
          id: install.id,
          color: String(install.permit_class || '').toLowerCase() === 'commercial' ? '#2563eb' : '#22c55e',
        }));
        setMapMarkers(newMarkers);
        if ((zipFilter !== 'all' || propertyTypeFilter !== 'all') && newMarkers.length > 0) {
          setMapFitKey(`${zipFilter}-${propertyTypeFilter}-${Date.now()}`);
        }
      } catch (err) {
        console.error('Error loading filtered installations:', err);
      }
    };
    loadFilteredMarkers();
    return () => { cancelled = true; };
  }, [zipFilter, propertyTypeFilter]);

  // Load ALL geocoded installations once for the clustered map.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('installations-geojson');
        if (error) throw error;
        if (cancelled) return;
        setAllPoints((data?.points || []) as Array<[string, number, number, number, string | null]>);
      } catch (err) {
        console.error('Error loading clustered installations:', err);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Filter clustered points client-side based on selected filters.
  const filteredClusterPoints = (() => {
    const pt = propertyTypeFilter;
    const zf = zipFilter;
    return allPoints.filter(([, , , c, zip, ym]) => {
      if (pt === 'commercial' && c !== 1) return false;
      if (pt === 'residential' && c !== 0) return false;
      if (zf !== 'all' && zip !== zf) return false;
      if (currentYearMonth > 0 && ym != null && ym > 0) {
        // Edge fn v3 stores YYYYMM (>9999); v2 stores plain year (≤9999)
        const threshold = ym > 9999 ? currentYearMonth : Math.floor(currentYearMonth / 100);
        if (ym > threshold) return false;
      }
      return true;
    });
  })();

  const handleMapBoundsChange = async (bounds: { north: number; south: number; east: number; west: number; zoom: number }) => {
    // Debounce to prevent rapid repeated calls
    if (loadingTimeoutRef.current) {
      clearTimeout(loadingTimeoutRef.current);
    }

    setCurrentZoom(bounds.zoom);

    loadingTimeoutRef.current = setTimeout(async () => {
      // Silent reload — no loading overlay after initial map load
      console.log('Fetching installations for bounds:', bounds);

      try {
        // Query installations within the visible bounds (using view for corrections)
        let query = supabase
          .from('solar_installations_view')
          .select('*')
          .gte('latitude', bounds.south)
          .lte('latitude', bounds.north)
          .gte('longitude', bounds.west)
          .lte('longitude', bounds.east)
          .not('latitude', 'is', null)
          .not('longitude', 'is', null);
        if (zipFilter !== 'all') query = query.eq('original_zip', zipFilter);
        if (propertyTypeFilter !== 'all') query = query.ilike('permit_class', propertyTypeFilter);
        const { data: boundedInstallations, error } = await query
          .order('completed_date', { ascending: false })
          .limit(200);

        if (error) {
          console.error('Error querying installations:', error);
          return;
        }

        console.log('Bounded installations found:', boundedInstallations?.length || 0);

        // Only update markers if we have results
        if (boundedInstallations && boundedInstallations.length > 0) {
          const newMarkers = boundedInstallations.map(install => ({
            coordinates: [install.longitude, install.latitude] as [number, number],
            title: install.address,
            address: install.address,
            capacity: install.installed_kw ? `${install.installed_kw} kW` : 'Capacity unknown',
            installDate: install.completed_date || install.issued_date,
            id: install.id,
            color: String(install.permit_class || '').toLowerCase() === 'commercial' ? '#2563eb' : '#22c55e'
          }));
          console.log('Updating map with new markers:', newMarkers.length);
          setMapMarkers(newMarkers);
        } else {
          console.log('No installations found in bounds, keeping existing markers');
        }
      } catch (error) {
        console.error('Error loading installations for bounds:', error);
      }
    }, 500); // 500ms debounce
  };


  const resources = [
    {
      title: "Solar Savings Calculator",
      description: "See your personalized solar savings estimate using your Austin address and actual utility data.",
      link: "/solar-savings-austin",
      icon: Zap,
      internal: true,
    },
    {
      title: "Free Home Energy Audit",
      description: "Professional assessment identifying $300-800 in annual savings",
      link: "https://austinenergy.com/energy-efficiency/rebates-incentives/residential/home-improvements/home-energy-savings",
      icon: Home,
      internal: false,
    },
    {
      title: "Climate Action Plan",
      description: "Track Austin's progress toward net-zero emissions",
      link: "https://www.austintexas.gov/climate",
      icon: TreePine,
      internal: false,
    },
    {
      title: "EV vs. Gas Calculator",
      description: "Compare the real cost of going electric using Austin Energy rates, local gas prices, and Austin-specific incentives.",
      link: "/ev-comparison",
      icon: Car,
      internal: true,
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <PageHeader backTo="/austin-at-a-glance" backLabel="Back to Austin at a Glance"
        title="Austin's Solar Progress"
        subtitle="Real-time insights into our city's solar adoption and path to net-zero emissions."
        contentClassName="max-w-5xl mx-auto px-4"
      />
      <div className="max-w-5xl mx-auto px-4 py-5">
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => navigate('/solar-permits')}>
            Browse Solar Permits <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
          <Button variant="outline" onClick={() => navigate('/solar-permits/contractors')}>
            Permit Timing by Contractor <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <section className="py-12 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Card key={i}>
                  <CardContent className="pt-6">
                    <Skeleton className="h-8 w-8 mb-3" />
                    <Skeleton className="h-10 w-24 mb-2" />
                    <Skeleton className="h-4 w-32" />
                  </CardContent>
                </Card>
              ))
            ) : (
              <>
                <Card>
                  <CardContent className="pt-6">
                    <Building2 className="h-8 w-8 text-primary mb-3" />
                    <div className="text-3xl font-bold text-primary mb-1">
                      {(stats?.cached?.find((s: any) => s.stat_type === 'solar_permits')?.value || stats?.totalInstalls)?.toString()}
                    </div>
                    <div className="text-sm text-muted-foreground">Total Solar Installations</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <Zap className="h-8 w-8 text-primary mb-3" />
                    <div className="text-3xl font-bold text-primary mb-1">
                      {stats?.thisYearCapacityKW?.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </div>
                    <div className="text-sm text-muted-foreground">kW in the Last 12 Months</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <TrendingUp className="h-8 w-8 text-primary mb-3" />
                    <div className="text-3xl font-bold text-primary mb-1">
                      {stats?.thisYearInstalls}
                    </div>
                    <div className="text-sm text-muted-foreground">Solar Installations — Last 12 Months</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="pt-6">
                    <Calendar className="h-8 w-8 text-primary mb-3" />
                    <div className="text-3xl font-bold text-primary mb-1">
                      {stats?.cached?.find((s: any) => s.stat_type === 'zip_codes')?.value || 'N/A'}
                    </div>
                    <div className="text-sm text-muted-foreground">Zip Codes with Solar</div>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
          <div className="mt-6 text-center">
            <button
              onClick={() => navigate('/data-sources')}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              Learn more about our data sources and how these metrics are calculated →
            </button>
          </div>
        </div>
      </section>

      {/* Solar Progress */}
      <section className="py-12 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Solar Progress
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Tracking verified solar adoption trends in Austin based on city permit data
            </p>
          </div>

          {/* Map */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle className="text-2xl">Solar Installations Across Austin</CardTitle>
              {filteredClusterPoints.length === 0 && (
                <CardDescription>Loading installations…</CardDescription>
              )}
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="h-[500px] flex items-center justify-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary border-t-transparent"></div>
                    <span className="text-sm text-muted-foreground">Loading map data...</span>
                  </div>
                </div>
              ) : (
                <MapTokenLoader>
                  <Map
                    className="h-[500px] rounded-lg overflow-hidden"
                    center={(() => {
                      if (!allPoints.length) return [-97.7431, 30.2672];
                      let sx = 0, sy = 0;
                      for (const p of allPoints) { sx += p[1]; sy += p[2]; }
                      return [sx / allPoints.length, sy / allPoints.length] as [number, number];
                    })()}
                    zoom={9}
                    clusterPoints={filteredClusterPoints}
                    onClusterPointClick={(id) => navigate(`/installation/${id}`)}
                    showLegend={true}
                  />
                </MapTokenLoader>
              )}
              {!isLoading && solarYears.length > 0 && (
                <div className="pt-4">
                  <div className="flex items-center gap-3">
                    <Button size="sm" variant="outline" className="h-7 w-7 p-0 shrink-0"
                      onClick={() => setSolarPlaying(p => !p)}
                      aria-label={solarPlaying ? "Pause" : "Play"}>
                      {solarPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    </Button>
                    <Slider
                      min={0}
                      max={solarYears.length - 1}
                      step={1}
                      value={[solarIdx]}
                      onValueChange={([v]) => { setSolarPlaying(false); setSolarIdx(v); }}
                      className="flex-1"
                    />
                    <span className="text-sm font-semibold shrink-0 min-w-[48px] text-right">
                      {solarYears[solarIdx]}
                    </span>
                  </div>
                  <div className="flex justify-between mt-1 text-xs text-muted-foreground pl-10">
                    <span>{solarYears[0]}</span>
                    <span>{solarYears[solarYears.length - 1]}</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Cumulative property count vs cumulative solar permits, filterable by property type + ZIP */}
          {(() => {
            const currentYear = new Date().getFullYear();
            const years: number[] = [];
            for (let y = 2014; y <= currentYear; y++) years.push(y);

            const RES_TCAD_TYPES = new Set(['single_family', 'condo', 'multifamily']);
            const COM_TCAD_TYPES = new Set(['commercial']);

            const tcadTypeMatches = (pt: string) => {
              if (propertyTypeFilter === 'all') return RES_TCAD_TYPES.has(pt) || COM_TCAD_TYPES.has(pt);
              if (propertyTypeFilter === 'residential') return RES_TCAD_TYPES.has(pt);
              return COM_TCAD_TYPES.has(pt);
            };
            const permitClassMatches = (cls: string) => {
              if (propertyTypeFilter === 'all') return cls === 'residential' || cls === 'commercial';
              return cls === propertyTypeFilter;
            };
            const zipMatches = (z: string) => zipFilter === 'all' || z === zipFilter;

            // ZIP options: rank by total built (filtered by current property type), include current solar % when non-zero
            const builtByZip: Record<string, number> = {};
            const solarByZip: Record<string, number> = {};
            builtRows.forEach((r) => {
              if (!r.zip || r.zip === 'unknown') return;
              if (!tcadTypeMatches(r.property_type)) return;
              builtByZip[r.zip] = (builtByZip[r.zip] || 0) + r.built_count;
            });
            solarRows.forEach((r) => {
              if (!r.zip || r.zip === 'unknown') return;
              if (!permitClassMatches(r.permit_class)) return;
              solarByZip[r.zip] = (solarByZip[r.zip] || 0) + r.solar_count;
            });
            const fmtInt = (n: number) => n.toLocaleString('en-US');
            const zipOptions = Object.keys(builtByZip)
              .map((z) => {
                const built = builtByZip[z] || 0;
                const solar = Math.min(solarByZip[z] || 0, built);
                const pct = built > 0 ? (100 * solar) / built : 0;
                return { value: z, built, pct };
              })
              .sort((a, b) => {
                const aSmall = a.built < 100 ? 1 : 0;
                const bSmall = b.built < 100 ? 1 : 0;
                if (aSmall !== bSmall) return aSmall - bSmall;
                return b.pct - a.pct || b.built - a.built;
              })
              .map(({ value, built, pct }) => ({
                value,
                label: `${value} — ${fmtInt(built)} buildings, ${pct.toFixed(1)}% solar coverage`,
              }));


            // Aggregate filtered built-counts and solar-counts by year
            const builtByYear: Record<number, number> = {};
            builtRows.forEach((r) => {
              if (!tcadTypeMatches(r.property_type)) return;
              if (!zipMatches(r.zip)) return;
              builtByYear[r.year] = (builtByYear[r.year] || 0) + r.built_count;
            });
            const solarByYear: Record<number, number> = {};
            solarRows.forEach((r) => {
              if (!permitClassMatches(r.permit_class)) return;
              if (!zipMatches(r.zip)) return;
              solarByYear[r.year] = (solarByYear[r.year] || 0) + r.solar_count;
            });

            // Monotonic cumulative built (by year_built)
            const builtYearsSorted = Object.keys(builtByYear).map(Number).sort((a, b) => a - b);
            const cumulativeBuiltByYear: Record<number, number> = {};
            let runningBuilt = 0;
            builtYearsSorted.forEach((y) => {
              runningBuilt += builtByYear[y];
              cumulativeBuiltByYear[y] = runningBuilt;
            });

            let lastTotal = 0;
            const presetYears = builtYearsSorted.filter((y) => y <= 2013);
            if (presetYears.length) lastTotal = cumulativeBuiltByYear[presetYears[presetYears.length - 1]];

            let runningPermits = 0;
            const chartData = years.map((y) => {
              runningPermits += solarByYear[y] || 0;
              if (cumulativeBuiltByYear[y] !== undefined) lastTotal = cumulativeBuiltByYear[y];
              const solar = Math.min(runningPermits, lastTotal);
              const remaining = Math.max(0, lastTotal - solar);
              return {
                year: y,
                solar_count: solar,
                remaining_count: remaining,
                total_count: lastTotal,
              };
            });

            const isLoading = isLoadingAdoption;
            const fmtCompact = (v: number) => {
              if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
              if (v >= 1_000) return `${(v / 1_000).toFixed(0)}K`;
              return `${v}`;
            };
            const label =
              propertyTypeFilter === 'all' ? 'All properties'
              : propertyTypeFilter === 'residential' ? 'Residential'
              : 'Commercial';

            return (
              <Card className="mb-6">
                <CardHeader>
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div>
                      <CardTitle className="text-2xl">Solar Adoption Over Time</CardTitle>
                      <CardDescription>
                        Portion of properties with rooftop solar over time.
                      </CardDescription>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Select value={propertyTypeFilter} onValueChange={(v) => setPropertyTypeFilter(v as any)}>
                        <SelectTrigger className="w-full sm:w-[180px]">
                          <SelectValue placeholder="Property type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All property types</SelectItem>
                          <SelectItem value="residential">Residential</SelectItem>
                          <SelectItem value="commercial">Commercial</SelectItem>
                        </SelectContent>
                      </Select>
                      <Select value={zipFilter} onValueChange={setZipFilter}>
                        <SelectTrigger className="w-full sm:w-[340px]">
                          <SelectValue placeholder="ZIP code" />
                        </SelectTrigger>
                        <SelectContent className="max-h-[300px]">
                          <SelectItem value="all">All ZIP codes</SelectItem>
                          {zipOptions.map((z) => (
                            <SelectItem key={z.value} value={z.value}>{z.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <Skeleton className="h-[300px] w-full" />
                  ) : (
                    <ResponsiveContainer width="100%" height={300}>
                      <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="year" />
                        <YAxis tickFormatter={fmtCompact} />
                        <RechartsTooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const d = payload[0].payload;
                              const pct = d.total_count > 0 ? (d.solar_count / d.total_count) * 100 : 0;
                              return (
                                <div className="bg-background border border-border p-3 rounded-lg shadow-lg">
                                  <p className="font-medium text-sm mb-1">Through {d.year} — {label}{zipFilter !== 'all' ? ` · ${zipFilter}` : ''}</p>
                                  <p className="text-sm">
                                    <span style={{ color: 'hsl(var(--primary))' }}>With solar:</span>{' '}
                                    {Number(d.solar_count).toLocaleString()}
                                  </p>
                                  <p className="text-sm text-muted-foreground">
                                    Total properties: {Number(d.total_count).toLocaleString()}
                                  </p>
                                  <p className="text-sm text-muted-foreground">
                                    {pct.toFixed(2)}% adoption
                                  </p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Legend />
                        <Bar dataKey="solar_count" stackId="a" fill="hsl(var(--primary))" name="With solar" />
                        <Bar dataKey="remaining_count" stackId="a" fill="hsl(var(--muted-foreground) / 0.3)" name="Without solar" />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                  <p className="text-xs text-muted-foreground mt-3">
                    Sources: City of Austin solar permits (2014–present) and TCAD property records.
                  </p>
                </CardContent>
              </Card>
            );
          })()}

          {/* Quarterly/Yearly Installations Chart */}
          <Card className="mb-6">
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="text-2xl">
                    Solar Installations Over Time
                  </CardTitle>
                  <CardDescription>
                    {chartMode === 'perPeriod'
                      ? `New solar projects completed each ${chartPeriod} (2014–present)`
                      : `Cumulative solar projects through each ${chartPeriod} (2014–present)`}
                  </CardDescription>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Tabs value={chartMetric} onValueChange={(v) => setChartMetric(v as 'count' | 'capacity')}>
                    <TabsList>
                      <TabsTrigger value="count">Properties</TabsTrigger>
                      <TabsTrigger value="capacity">Capacity (kW)</TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <Tabs value={chartPeriod} onValueChange={(v) => setChartPeriod(v as 'quarter' | 'year')}>
                    <TabsList>
                      <TabsTrigger value="quarter">Quarter</TabsTrigger>
                      <TabsTrigger value="year">Year</TabsTrigger>
                    </TabsList>
                  </Tabs>
                  <Tabs value={chartMode} onValueChange={(v) => setChartMode(v as 'perPeriod' | 'cumulative')}>
                    <TabsList>
                      <TabsTrigger value="perPeriod">Per Period</TabsTrigger>
                      <TabsTrigger value="cumulative">Cumulative</TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingQuarterly ? (
                <Skeleton className="h-[320px] w-full" />
              ) : quarterlyData.length > 0 ? (
                (() => {
                  const now = new Date();
                  const currentYear = now.getFullYear();
                  const currentQuarter = Math.floor(now.getMonth() / 3) + 1;
                  const completedQ = quarterlyData.filter((d: any) =>
                    d.year < currentYear || (d.year === currentYear && d.quarter < currentQuarter)
                  );

                  const baseData = chartPeriod === 'year' ? (() => {
                    const map: Record<number, any> = {};
                    completedQ.forEach((d: any) => {
                      if (!map[d.year]) map[d.year] = { year: d.year, period: String(d.year), solarOnly: 0, batteryCount: 0, totalKW: 0 };
                      map[d.year].solarOnly += d.solarOnly || 0;
                      map[d.year].batteryCount += d.batteryCount || 0;
                      map[d.year].totalKW += d.totalKW || 0;
                    });
                    return Object.values(map).sort((a: any, b: any) => a.year - b.year);
                  })() : completedQ;

                  let runSolar = 0;
                  let runBattery = 0;
                  let runKW = 0;
                  const chartData = baseData.map((d: any) => {
                    if (chartMode === 'cumulative') {
                      runSolar += d.solarOnly;
                      runBattery += d.batteryCount;
                      runKW += d.totalKW;
                      return {
                        period: d.period,
                        solarOnly: runSolar,
                        batteryCount: runBattery,
                        totalKW: runKW,
                      };
                    }
                    return d;
                  });
                  return (
                    <ResponsiveContainer width="100%" height={320}>
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis
                          dataKey="period"
                          interval={chartPeriod === 'quarter' ? 3 : 0}
                          tickFormatter={chartPeriod === 'quarter' ? ((v: string) => v.split(' ')[0]) : undefined}
                        />
                        <YAxis />
                        <Legend
                          verticalAlign="top"
                          align="right"
                          iconType="square"
                          wrapperStyle={{ paddingBottom: '20px' }}
                        />
                        <RechartsTooltip
                          content={({ active, payload, label }) => {
                            if (active && payload && payload.length) {
                              const data: any = payload[0].payload;
                              return (
                                <div className="bg-background border border-border p-3 rounded-lg shadow-lg">
                                  <p className="font-medium text-sm mb-1">{label}</p>
                                  {chartMetric === 'count' ? (
                                    <>
                                      <p className="text-sm"><span className="text-primary">Solar Only:</span> {data.solarOnly?.toLocaleString()}</p>
                                      <p className="text-sm"><span className="text-secondary">With Battery:</span> {data.batteryCount?.toLocaleString()}</p>
                                      <p className="text-sm font-semibold mt-1"><span className="text-muted-foreground">Total kW:</span> {data.totalKW?.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                                    </>
                                  ) : (
                                    <p className="text-sm"><span className="text-primary">Total kW:</span> {data.totalKW?.toLocaleString(undefined, { maximumFractionDigits: 0 })}</p>
                                  )}
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        {chartMetric === 'count' ? (
                          <>
                            <Bar dataKey="batteryCount" stackId="a" fill="hsl(var(--secondary))" name="With Battery" />
                            <Bar dataKey="solarOnly" stackId="a" fill="hsl(var(--primary))" name="Solar Only" />
                          </>
                        ) : (
                          <Bar dataKey="totalKW" fill="hsl(var(--primary))" name="Total kW" />
                        )}
                      </BarChart>
                    </ResponsiveContainer>
                  );
                })()
              ) : (
                <div className="h-[320px] flex items-center justify-center text-muted-foreground">
                  No quarterly data available
                </div>
              )}
              <div className="mt-4 text-xs text-muted-foreground italic px-2">
                Note: kW capacity values are based on permit records and may not represent total installed capacity in all cases.
              </div>
            </CardContent>
          </Card>

          {/* Permit Timeline Chart */}
          <PermitTimingChart kind="Solar" data={solarTiming.month} annualData={solarTiming.year} loading={isLoadingTimeline || solarTimingLoading} error={timelineError} permitClass={solarTimingClass} onPermitClassChange={setSolarTimingClass} excludedShort={solarTiming.excluded} />
          <PermitTimingChart kind="Battery-Only" data={batteryTimelineData} annualData={annualBatteryTimelineData} loading={isLoadingTimeline} error={timelineError} excludedShort={shortExcluded.batteryOnly} />
          {unclassifiedTimingCount > 0 && <p className="text-xs text-muted-foreground">{unclassifiedTimingCount.toLocaleString()} completed projects with valid dates are excluded from both timing charts because their descriptions do not identify solar or battery storage.</p>}
        </div>
      </section>

      {/* Austin Energy Power Generation */}
      <section className="py-12">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Austin Energy Power Generation
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Real-time and historical view of Austin Energy's generation mix and plant locations
            </p>
          </div>
          {no2Months.length > 0 && (
            <div className="mb-6">
              <div className="flex items-center gap-3">
                <Button size="sm" variant="outline" className="h-7 w-7 p-0 shrink-0"
                  onClick={() => setNo2Playing(p => !p)}
                  aria-label={no2Playing ? "Pause" : "Play"}>
                  {no2Playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                </Button>
                <Slider
                  min={0}
                  max={no2Months.length - 1}
                  step={1}
                  value={[no2Idx]}
                  onValueChange={([v]) => { setNo2Playing(false); setNo2Idx(v); }}
                  className="flex-1"
                />
                <span className="text-sm font-semibold shrink-0 min-w-[72px] text-right">
                  {no2Labels[no2Idx] ?? "—"}
                </span>
              </div>
              <div className="flex justify-between mt-1 text-xs text-muted-foreground pl-10">
                <span>{no2Labels[0]}</span>
                <span>{no2Labels[no2Labels.length - 1]}</span>
              </div>
            </div>
          )}
          <No2Section
            idx={no2Idx}
            onDataLoad={handleNo2DataLoad}
          />
        </div>
      </section>

      {/* Resources Section */}
      <section className="py-12 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Available Programs & Resources
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              Take advantage of local incentives and programs to accelerate your clean energy transition
            </p>
          </div>
          <div className="grid md:grid-cols-2 gap-6 max-w-5xl mx-auto">
            {resources.map((resource, index) => (
              <Card key={index} className="hover:shadow-lg transition-shadow">
                <CardHeader>
                  <div className="flex items-start gap-4">
                    <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <resource.icon className="h-6 w-6 text-primary" />
                    </div>
                    <div className="flex-1">
                      <CardTitle className="text-lg mb-2">{resource.title}</CardTitle>
                      <CardDescription className="text-sm">{resource.description}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => resource.internal ? navigate(resource.link) : window.open(resource.link, '_blank')}
                  >
                    {resource.internal ? "Open Calculator" : "Learn More"}
                    {resource.internal
                      ? <ArrowRight className="ml-2 h-4 w-4" />
                      : <ExternalLink className="ml-2 h-4 w-4" />
                    }
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-gradient-to-br from-primary to-secondary">
        <div className="container mx-auto px-4 text-center">
          <div className="max-w-3xl mx-auto text-white">
            <h2 className="text-3xl md:text-4xl font-bold mb-6">
              Join Austin's Clean Energy Movement
            </h2>
            <p className="text-xl text-white/90 mb-8">
              Get a personalized assessment for your property and see what's possible
            </p>
            <div className="flex justify-center">
              <Button
                size="lg"
                onClick={() => navigate("/solar-savings-austin")}
                className="bg-white text-primary hover:bg-white/90"
              >
                Assess Your Property
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default CityOverview;
