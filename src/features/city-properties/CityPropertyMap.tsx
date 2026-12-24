import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link, useSearchParams } from "react-router-dom";
import { MapContainer, TileLayer, CircleMarker, Tooltip, useMap } from "react-leaflet";
import type { Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { ArrowLeft, Minus, Plus, RotateCcw } from "lucide-react";
import { SearchField } from "@/components/ui/search-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  type Facility, type Filters, DEFAULT_FILTERS, GROUPS, MAX_BUILDING_MATCH_FT,
  LAYOUT_PROPERTY_TYPE, DURATION_OPTIONS, SITE_RADIUS_FT, CANOPY_COVERAGE, CANOPY_WATTS_PER_SQFT, GROUND_ACRES_PER_MW, SQFT_PER_ACRE, CITY_PROJECTION_MW_AC,
  auditRoofKw, auditTotalKw, siteAuditStats, districtLabel, facilityBattery, facilityStats, filterFacilities, filtersFromParams, filtersToParams, isRoofConfirmed, parseFacilities,
} from "./data";

const AUSTIN: [number, number] = [30.3, -97.75];
const DISTRICTS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "ETJ"];
const fmt = (v: number, d = 0) => v.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });
const groupColor = (group: string) => `hsl(var(--coa-g${Math.max(0, (GROUPS as readonly string[]).indexOf(group))}))`;

function useGroupColors(ref: React.RefObject<HTMLDivElement>) {
  const [c, setC] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!ref.current) return;
    const cs = getComputedStyle(ref.current);
    setC(Object.fromEntries(GROUPS.map((g, i) => [g, `hsl(${cs.getPropertyValue(`--coa-g${i}`).trim()})`])));
  }, [ref]);
  return c;
}

function MapRef({ onReady }: { onReady: (m: LeafletMap) => void }) {
  const map = useMap();
  useEffect(() => onReady(map), [map, onReady]);
  return null;
}

/** The solar lines shared by the hover popup and the selected-property card, so both always agree. */
function SolarFacts({ s, ratio, hours }: { s: Facility; ratio: number; hours: number }) {
  if (s.solarStatus === "not_located") return <p>Address could not be placed on the map, so no roof was measured.</p>;
  if (s.solarStatus === "no_building") return <p>Google has no roof data near this address.</p>;
  const confirmed = isRoofConfirmed(s);
  const kw = s.startKw ?? 0;
  const sixty = s.startBasis === "standard-offer";
  const battery = facilityBattery(s, ratio, hours);
  return (
    <>
      {kw > 0 ? (
        <>
          <p>
            <span className="font-medium">Initial solar layout:</span> {fmt(kw, 1)} kW DC
            {sixty ? ", 60% of the roof maximum sq footage" : ", sized to a typical commercial bill"}
          </p>
          <p><span className="font-medium">{sixty ? "Yearly output at 60% roof maximum:" : "Yearly output at this size:"}</span> {fmt(s.startKwh ?? 0)} kWh</p>
        </>
      ) : (
        <p><span className="font-medium">Initial solar layout:</span> no panels fit this roof under the layout rules</p>
      )}
      {battery && <p><span className="font-medium">Battery estimate:</span> {fmt(battery.kw, 1)} kW / {fmt(battery.kwh)} kWh ({ratio.toFixed(2)} × solar kW, {hours} hr)</p>}
      <p><span className="font-medium">Roof area measured:</span> {fmt(s.roofSqft ?? 0)} sq ft</p>
      {s.siteBasis && (s.countedUnder ? (
        <p><span className="font-medium">Whole site:</span> counted under {s.countedUnder}, which shares this land</p>
      ) : (
        <>
          <p><span className="font-medium">Whole site, all roofs:</span> {fmt(s.siteRoofKw, 1)} kW DC on {fmt(s.siteBuildings)} City-owned building{s.siteBuildings === 1 ? "" : "s"} within {SITE_RADIUS_FT} ft</p>
          <p><span className="font-medium">Parking lots:</span> {fmt(s.parkingSqft / SQFT_PER_ACRE, 1)} acres, about {fmt(s.parkingKw)} kW DC of canopies</p>
          <p><span className="font-medium">Open land (not screened):</span> {fmt(s.openLandSqft / SQFT_PER_ACRE, 1)} acres{s.openLandKw > 0 ? `, about ${fmt(s.openLandKw)} kW DC` : ""}</p>
        </>
      ))}
      {!s.siteBasis && <p className="text-muted-foreground">No City-owned parcel was found at this address, so only the one building is measured.</p>}
      {kw > 0 && <p className="text-muted-foreground">Initial estimate. More engineering is needed to confirm the actual system size.</p>}
      {!confirmed && (
        <p className="text-destructive">
          {s.locationMethod === "census"
            ? "Location is a street-level estimate, so the roof measured may belong to a neighbor. Not counted in totals."
            : `The nearest roof Google found is ${fmt(s.buildingDistanceFt ?? 0)} ft from the address point and may not be this facility. Not counted in totals.`}
        </p>
      )}
    </>
  );
}

export default function CityPropertyMap() {
  const [params, setParams] = useSearchParams();
  const f = useMemo(() => filtersFromParams(params), [params]);
  const update = (patch: Partial<Filters>) => setParams(filtersToParams({ ...f, ...patch }, params), { replace: true });

  const [all, setAll] = useState<Facility[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [map, setMap] = useState<LeafletMap | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const colors = useGroupColors(root);

  // Same satellite imagery as the full solar layout. Falls back to the street map if it cannot load.
  const { data: token } = useQuery({
    queryKey: ["mapbox-token"],
    staleTime: Infinity,
    queryFn: async () => {
      const cached = (window as any).MAPBOX_TOKEN as string | undefined;
      if (cached) return cached;
      const { data, error } = await supabase.functions.invoke("get-mapbox-token");
      if (error || !data?.token) throw new Error("Satellite imagery unavailable");
      return ((window as any).MAPBOX_TOKEN = data.token as string);
    },
  });
  const wantsSatellite = params.get("map") !== "street";
  const satellite = wantsSatellite && !!token;
  const setBasemap = (street: boolean) => {
    const next = new URLSearchParams(params);
    if (street) next.set("map", "street"); else next.delete("map");
    setParams(next, { replace: true });
  };

  // Popups open downward for dots in the top half of the map, so the name and address are never cut off.
  // Zoomed in on satellite, dots become rings so the roof underneath stays visible.
  const [midLat, setMidLat] = useState(AUSTIN[0]);
  const [closeUp, setCloseUp] = useState(false);
  useEffect(() => {
    if (!map) return;
    const sync = () => { setMidLat(map.getCenter().lat); setCloseUp(map.getZoom() >= 16); };
    map.on("moveend", sync);
    return () => { map.off("moveend", sync); };
  }, [map]);

  useEffect(() => {
    fetch("/data/city-facilities-2026.csv")
      .then((r) => { if (!r.ok) throw new Error("unavailable"); return r.text(); })
      .then((t) => setAll(parseFacilities(t)))
      .catch(() => setError("The City property list could not be loaded. Please reload to retry."));
  }, []);

  const filtered = useMemo(() => filterFacilities(all, f), [all, f]);
  const stats = useMemo(() => facilityStats(filtered, f.ratio, f.hours), [filtered, f.ratio, f.hours]);
  const audit = useMemo(() => siteAuditStats(filtered), [filtered]);
  const onMap = useMemo(() => filtered.filter((s) => s.lat != null).sort((a, b) => (b.startKw ?? 0) - (a.startKw ?? 0)), [filtered]);
  const table = useMemo(() => [...filtered].sort((a, b) => (b.startKw ?? -1) - (a.startKw ?? -1)), [filtered]);
  const groupCounts = useMemo(() => {
    const m = new Map<string, number>();
    all.forEach((s) => m.set(s.group, (m.get(s.group) ?? 0) + 1));
    return m;
  }, [all]);
  const sel = selected == null ? null : all.find((s) => s.id === selected) ?? null;
  const isFiltered = JSON.stringify(f) !== JSON.stringify(DEFAULT_FILTERS);

  const radius = (s: Facility) => Math.min(24, 5 + Math.sqrt(s.startKw ?? 0) * 0.45);
  const focus = (s: Facility) => {
    setSelected(s.id);
    if (s.lat != null && s.lon != null) map?.setView([s.lat, s.lon], 18);
  };

  return (
    <div ref={root} className="coa-property bg-background text-foreground min-h-screen">
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-5">
        <header>
          <Link to="/austin-at-a-glance" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground -ml-1 mb-2">
            <ArrowLeft className="h-4 w-4" />
            Back to Austin at a Glance
          </Link>
          <h1 className="text-2xl md:text-3xl font-semibold">City of Austin Property</h1>
          <p className="text-sm text-muted-foreground mt-1 max-w-3xl">
            The 222 facilities on the City's 2026 citywide facilities list, with a first-pass estimate of how much solar could fit on each main building and across the rest of each City-owned site. Hover a dot for details, or search and filter to narrow the list.
          </p>
        </header>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            ["Properties shown", fmt(stats.count), `${fmt(stats.mapped)} on the map`],
            ["Roofs measured with confidence", fmt(stats.confirmedCount), `within ${MAX_BUILDING_MATCH_FT} ft of the address`],
            ["Initial solar layout, all properties", `${fmt(stats.solarMw, 1)} MW DC`, "confident roofs only"],
            ["Estimated yearly output", `${fmt(stats.solarGwh, 1)} GWh`, "confident roofs only"],
            ["Battery estimate", `${fmt(stats.batteryMw, 1)} MW / ${fmt(stats.batteryMwh, 1)} MWh`, `${f.ratio.toFixed(2)} × solar, ${f.hours} hr`],
          ].map(([label, value, sub]) => (
            <div key={label} className="bg-card border rounded-md p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="coa-num text-2xl font-semibold">{value}</p>
              <p className="text-xs text-muted-foreground">{sub}</p>
            </div>
          ))}
        </div>

        <section className="bg-card border rounded-md p-4 space-y-3" data-testid="coa-site-audit" aria-labelledby="coa-site-audit-title">
          <div>
            <h2 id="coa-site-audit-title" className="font-semibold text-base">Whole-site audit: City-owned land within {SITE_RADIUS_FT} ft of each address</h2>
            <p className="text-sm text-muted-foreground max-w-4xl">
              The cards above count one building per address at its starting layout. This audit fills every City-owned roof on {fmt(audit.audited)} sites and adds their parking lots.
              The City projects at least {CITY_PROJECTION_MW_AC} MW AC from its April 2026 solar contracts; that figure is power delivered (AC), so it needs more than {CITY_PROJECTION_MW_AC} MW DC of panels, and it can include sites that are not on this list.
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              ["Rooftops, filled", `${fmt(audit.roofMw, 1)} MW DC`, `${fmt(audit.buildings)} City-owned buildings, plus ${fmt(audit.singleBuilding)} single-building sites`],
              ["Parking canopies", `${fmt(audit.parkingMw, 1)} MW DC`, `${fmt(audit.parkingAcres)} acres of lots · assumption: ${CANOPY_COVERAGE * 100}% covered`],
              ["Roofs + parking", `${fmt(audit.totalMw, 1)} MW DC`, `compare: City projection of ${CITY_PROJECTION_MW_AC} MW AC`],
              ["Open land, not in the total", `${fmt(audit.openLandMw, 1)} MW DC`, `${fmt(audit.openLandAcres)} acres · not screened for parkland or flooding`],
            ].map(([label, value, sub]) => (
              <div key={label} className="border rounded-md p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="coa-num text-2xl font-semibold">{value}</p>
                <p className="text-xs text-muted-foreground">{sub}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Roof sizes come from Google Solar readings under the layout rules below. Parking and open-land sizes are planning assumptions applied to areas measured from City maps, not designs.</p>
        </section>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex flex-col md:flex-row gap-4">
          <aside className="md:w-[250px] shrink-0 self-start bg-card border rounded-md p-3 text-sm grid grid-cols-2 gap-3 md:grid-cols-1 md:gap-4">
            <div className="space-y-2 col-span-2 md:col-span-1">
              <Label htmlFor="coa-q">Search name, address or department</Label>
              <SearchField id="coa-q" value={f.q} onChange={(v) => update({ q: v })} placeholder="e.g. library" label="Search City properties" showIcon={false} />
            </div>
            <div className="space-y-2">
              <Label>Department</Label>
              <Select value={f.group || "all"} onValueChange={(v) => update({ group: v === "all" ? "" : v })}>
                <SelectTrigger aria-label="Department"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All departments</SelectItem>
                  {GROUPS.filter((g) => groupCounts.has(g)).map((g) => <SelectItem key={g} value={g}>{g} ({groupCounts.get(g)})</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Council district</Label>
              <Select value={f.district || "all"} onValueChange={(v) => update({ district: v === "all" ? "" : v })}>
                <SelectTrigger aria-label="Council district"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All districts</SelectItem>
                  {DISTRICTS.map((d) => <SelectItem key={d} value={d}>{districtLabel(d)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Minimum rooftop solar: <span className="coa-num">{fmt(f.minKw)} kW</span></Label>
              <Slider min={0} max={1000} step={25} value={[f.minKw]} onValueChange={([v]) => update({ minKw: v })} aria-label="Minimum rooftop solar" />
            </div>
            <div className="space-y-2 col-span-2 md:col-span-1 border-t pt-3">
              <p className="font-semibold">Battery sizing</p>
              <Label>Battery kW as a share of solar kW: <span className="coa-num">{f.ratio.toFixed(2)}</span></Label>
              <Slider min={0.25} max={1} step={0.05} value={[f.ratio]} onValueChange={([v]) => update({ ratio: Math.round(v * 100) / 100 })} aria-label="Battery kW as a share of solar kW" />
              <Label>Duration (hours of discharge)</Label>
              <div className="flex gap-1">{DURATION_OPTIONS.map((h) => <Button key={h} type="button" size="sm" variant={f.hours === h ? "default" : "outline"} className="flex-1" onClick={() => update({ hours: h })}>{h} hr</Button>)}</div>
            </div>
            <label className="flex gap-2 items-start cursor-pointer md:col-span-1">
              <Checkbox checked={f.confirmedOnly} onCheckedChange={(v) => update({ confirmedOnly: !!v })} className="mt-0.5" />
              <span>Only roofs measured with confidence</span>
            </label>
            {isFiltered && <Button variant="outline" size="sm" className="w-full col-span-2 md:col-span-1" onClick={() => setParams(filtersToParams(DEFAULT_FILTERS, params), { replace: true })}>Clear all filters</Button>}
          </aside>

          <div className="flex-1 min-w-0 space-y-3">
            <div className="relative h-[520px] rounded-md overflow-hidden border">
              <MapContainer center={AUSTIN} zoom={11} maxZoom={20} preferCanvas zoomControl={false} className="h-full w-full">
                <MapRef onReady={setMap} />
                {satellite ? (
                  <TileLayer key="satellite" attribution='&copy; Mapbox &copy; OpenStreetMap contributors &copy; Maxar' tileSize={512} zoomOffset={-1} maxZoom={20}
                    url={`https://api.mapbox.com/styles/v1/mapbox/satellite-streets-v12/tiles/512/{z}/{x}/{y}@2x?access_token=${token}`} />
                ) : (
                  <TileLayer key="street" attribution='&copy; OpenStreetMap contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxNativeZoom={19} maxZoom={20} />
                )}
                {colors[GROUPS[0]] && onMap.map((s) => {
                  const confirmed = isRoofConfirmed(s);
                  const isSel = s.id === selected;
                  const below = s.lat! > midLat;
                  const ring = satellite && closeUp;
                  return (
                    <CircleMarker key={`${s.id}-${isSel}-${below}-${satellite}-${ring}`} center={[s.lat!, s.lon!]} radius={isSel ? radius(s) + 4 : radius(s)}
                      pathOptions={{ color: ring ? colors[s.group] : isSel ? "hsl(0 0% 10%)" : satellite && confirmed ? "hsl(0 0% 100%)" : colors[s.group], weight: ring || isSel ? 3 : confirmed ? (satellite ? 1.5 : 1) : 2.5, dashArray: ring && !confirmed ? "4 4" : undefined, fillColor: colors[s.group], fillOpacity: ring ? 0.08 : confirmed ? (satellite ? 0.9 : 0.75) : 0.12 }}
                      eventHandlers={{ click: () => setSelected(s.id) }}>
                      <Tooltip direction={below ? "bottom" : "top"}>
                        <div className="text-xs space-y-0.5 w-[250px] whitespace-normal">
                          <p className="font-semibold text-sm">{s.name}</p>
                          <p>{s.address}</p>
                          <p>{s.department} · {districtLabel(s.district)}</p>
                          <SolarFacts s={s} ratio={f.ratio} hours={f.hours} />
                        </div>
                      </Tooltip>
                    </CircleMarker>
                  );
                })}
              </MapContainer>
              <div className="absolute top-3 left-3 z-[500] flex rounded-md border bg-card p-0.5 text-xs shadow-sm" role="group" aria-label="Map type">
                <Button size="sm" variant={wantsSatellite ? "default" : "ghost"} className="h-7 px-2.5" aria-pressed={wantsSatellite} onClick={() => setBasemap(false)}>Satellite</Button>
                <Button size="sm" variant={wantsSatellite ? "ghost" : "default"} className="h-7 px-2.5" aria-pressed={!wantsSatellite} onClick={() => setBasemap(true)}>Street map</Button>
              </div>
              <div className="absolute top-3 right-3 z-[500] flex flex-col gap-1">
                <Button size="icon" variant="secondary" className="h-8 w-8" onClick={() => map?.zoomIn()} aria-label="Zoom in"><Plus className="h-4 w-4" /></Button>
                <Button size="icon" variant="secondary" className="h-8 w-8" onClick={() => map?.zoomOut()} aria-label="Zoom out"><Minus className="h-4 w-4" /></Button>
                <Button size="icon" variant="secondary" className="h-8 w-8" onClick={() => map?.setView(AUSTIN, 11)} aria-label="Reset map view"><RotateCcw className="h-4 w-4" /></Button>
              </div>
            </div>

            <div className="bg-card border rounded-md px-3 py-2 text-xs" data-testid="coa-legend">
              <div className="flex flex-wrap items-center gap-x-1 gap-y-0.5">
                <span className="font-semibold mr-1">Legend</span>
                {GROUPS.filter((g) => groupCounts.has(g)).map((g) => (
                  <button key={g} type="button" onClick={() => update({ group: f.group === g ? "" : g })} className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 hover:bg-muted ${f.group === g ? "bg-muted font-medium" : ""}`}>
                    <span className="inline-block h-2.5 w-2.5 rounded-full shrink-0" style={{ background: groupColor(g) }} />{g}
                  </button>
                ))}
              </div>
              <p className="text-muted-foreground pt-1">Bigger dots mean a larger initial solar layout. Hollow dots are roofs that could not be matched with confidence. Zoom in on the satellite view to see the roof and trees.</p>
            </div>
            {sel && (
              <div className="bg-card border rounded-md p-4 text-sm space-y-1" data-testid="coa-selected">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-base">{sel.name}</p>
                    <p>{sel.address} · {sel.department} · {districtLabel(sel.district)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button asChild size="sm"><Link to={`/solar-savings-austin?address=${encodeURIComponent(`${sel.address}, Austin, TX`)}&type=${LAYOUT_PROPERTY_TYPE}${sel.lat != null && sel.lon != null ? `&lat=${sel.lat}&lng=${sel.lon}` : ""}&from=city-of-austin-property`}>Full solar layout</Link></Button>
                    <Button size="sm" variant="outline" onClick={() => setSelected(null)}>Close</Button>
                  </div>
                </div>
                <SolarFacts s={sel} ratio={f.ratio} hours={f.hours} />
              </div>
            )}
          </div>
        </div>

        <div className="bg-card border rounded-md overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="py-2.5 px-3">Property</th>
                <th className="py-2.5 px-3">Department</th>
                <th className="py-2.5 px-3">District</th>
                <th className="py-2.5 px-3">Address</th>
                <th className="py-2.5 px-3 text-right">Initial solar layout (kW DC)</th>
                <th className="py-2.5 px-3 text-right">Solar output (kWh/year)</th>
                <th className="py-2.5 px-3 text-right">Whole site: roofs + parking (kW DC)</th>
                <th className="py-2.5 px-3 text-right">Battery (kW / kWh)</th>
                <th className="py-2.5 px-3 text-right">Roof (sq ft)</th>
              </tr>
            </thead>
            <tbody>
              {table.map((s) => {
                const ok = s.solarStatus === "ok";
                return (
                  <tr key={s.id} onClick={() => focus(s)} className={`border-t cursor-pointer hover:bg-muted/60 ${s.id === selected ? "bg-muted" : ""}`}>
                    <td className="py-2 px-3 font-medium"><span className="inline-block h-2.5 w-2.5 rounded-full mr-2 align-middle" style={{ background: groupColor(s.group) }} />{s.name}</td>
                    <td className="py-2 px-3">{s.department}</td>
                    <td className="py-2 px-3">{s.district}</td>
                    <td className="py-2 px-3">{s.address}</td>
                    <td className="py-2 px-3 text-right coa-num">{ok ? <>{fmt(s.startKw ?? 0, 1)}{!isRoofConfirmed(s) && <span className="text-destructive" title="Roof match not confirmed; not counted in totals"> *</span>}</> : "Not measured"}</td>
                    <td className="py-2 px-3 text-right coa-num">{ok ? fmt(s.startKwh ?? 0) : "–"}</td>
                    <td className="py-2 px-3 text-right coa-num whitespace-nowrap">{!ok ? "–" : s.countedUnder ? <span className="text-muted-foreground" title={`Counted under ${s.countedUnder}`}>shared site</span> : <span title={`Roofs ${fmt(auditRoofKw(s))} kW + parking ${fmt(s.parkingKw)} kW`}>{fmt(auditTotalKw(s))}</span>}</td>
                    <td className="py-2 px-3 text-right coa-num whitespace-nowrap">{(() => { const b = facilityBattery(s, f.ratio, f.hours); return b ? `${fmt(b.kw)} / ${fmt(b.kwh)}` : "–"; })()}</td>
                    <td className="py-2 px-3 text-right coa-num">{ok ? fmt(s.roofSqft ?? 0) : "–"}</td>
                  </tr>
                );
              })}
              {!table.length && !error && <tr><td colSpan={9} className="py-6 px-3 text-center text-muted-foreground">{all.length ? "No properties match these filters." : "Loading properties…"}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">* The roof Google measured could not be matched to this facility with confidence, so it is left out of the totals.</p>

        <section className="bg-card border rounded-md p-4 text-sm space-y-2">
          <h2 className="font-semibold text-base">How to read these numbers</h2>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li><span className="text-foreground">Property list:</span> names, departments, council districts and addresses come from the City of Austin's Citywide Facilities 2026 document.</li>
            <li><span className="text-foreground">Locations:</span> 212 addresses were matched to the City's official address points. Seven were placed by the U.S. Census street geocoder (street-level estimates), and three could not be located and appear only in the table.</li>
            <li><span className="text-foreground">Initial solar layout:</span> a one-time Google Solar reading of the single building closest to each address, run through the same rules as the full solar layout: roof-edge setbacks, walkways around rooftop equipment, panels with at least 80% of ideal sun, and roof surfaces of 2,000 sq ft or more. Larger roofs start at 60% of the roof maximum sq footage; smaller roofs start at a size matched to a typical commercial bill. It is the size the full solar layout starts with, and you can adjust it there.</li>
            <li><span className="text-foreground">Yearly output:</span> the estimated output of the initial solar layout, not of a completely filled roof.</li>
            <li><span className="text-foreground">Battery estimate:</span> the same rule of thumb as the <Link to="/austin-der-planning" className="underline">Austin DER Planning</Link> map. Battery power (kW) = initial solar layout kW × the share you set under "Battery sizing"; battery energy (kWh) = that power × the hours of discharge. It does not use the building's actual electricity use, electrical service size or feeder capacity, and every site still needs an Austin Energy interconnection review.</li>
            <li><span className="text-foreground">Whole-site audit, land:</span> for each address, the City-owned parcels within {SITE_RADIUS_FT} ft, from the City's map of parcels it owns. Where that map has no parcel, the county tax parcel at the address is used only if the tax roll lists the City as owner. Facilities with neither keep the single-building figure and get no parking or land. Land shared by several facilities is counted once.</li>
            <li><span className="text-foreground">Whole-site audit, roofs:</span> every building of 2,000 sq ft or more on that land, from the City's 2025 land-cover map, each with its own Google Solar reading and the same layout rules, filled to the roof maximum rather than the 60% starting size. City-owned land can carry buildings leased to others, which are not separated out.</li>
            <li><span className="text-foreground">Parking canopies (assumption):</span> paved and unpaved parking of 5,000 sq ft or more on that land, minus 2022 tree cover, from City maps. The size assumes canopies over {CANOPY_COVERAGE * 100}% of the lot at {CANOPY_WATTS_PER_SQFT} watts per sq ft of canopy. Parking garages are not included.</li>
            <li><span className="text-foreground">Open land (assumption, kept out of the total):</span> City-owned land with no building, pavement, sports field or tree cover, in pieces of at least half an acre and 50 ft wide, at {GROUND_ACRES_PER_MW} acres per MW DC. It is not screened for dedicated parkland, floodplain, slopes, easements or planned buildings, so treat it as a list of places to look.</li>
            <li><span className="text-foreground">Why this still differs from the City's {CITY_PROJECTION_MW_AC} MW:</span> the City's figure is a projection for contracted projects in AC, built in phases, and may use sites outside this 222-facility list. This audit is a screening of what could physically fit, in DC.</li>
            <li>These are initial estimates, not engineered designs, and more engineering is needed to confirm the actual system size. They ignore roof condition, structural limits, existing solar and equipment on the roof. Use "Full solar layout" on any property for a closer look.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
