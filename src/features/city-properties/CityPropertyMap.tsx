import { useEffect, useMemo, useRef, useState } from "react";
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
  districtLabel, facilityStats, filterFacilities, filtersFromParams, filtersToParams, isRoofConfirmed, parseFacilities,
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

/** The solar lines shared by the hover popup, the selected-property card and nothing else. */
function SolarFacts({ s }: { s: Facility }) {
  if (s.solarStatus === "not_located") return <p>Address could not be placed on the map, so no roof was measured.</p>;
  if (s.solarStatus === "no_building") return <p>Google has no roof data near this address.</p>;
  const confirmed = isRoofConfirmed(s);
  return (
    <>
      <p><span className="font-medium">Rooftop solar that fits:</span> {fmt(s.solarKw ?? 0)} kW DC</p>
      {(s.solarKw ?? 0) > 0 && <p><span className="font-medium">Estimated output:</span> {fmt((s.solarKwh ?? 0) / 1000)} MWh per year</p>}
      <p><span className="font-medium">Roof area measured:</span> {fmt(s.roofSqft ?? 0)} sq ft</p>
      <p className="text-muted-foreground">Google's upper limit before the sun and roof-size screens: {fmt(s.googleMaxKw ?? 0)} kW. Imagery {s.imagery || "date not reported"}.</p>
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

  useEffect(() => {
    fetch("/data/city-facilities-2026.csv")
      .then((r) => { if (!r.ok) throw new Error("unavailable"); return r.text(); })
      .then((t) => setAll(parseFacilities(t)))
      .catch(() => setError("The City property list could not be loaded. Please reload to retry."));
  }, []);

  const filtered = useMemo(() => filterFacilities(all, f), [all, f]);
  const stats = useMemo(() => facilityStats(filtered), [filtered]);
  const onMap = useMemo(() => filtered.filter((s) => s.lat != null).sort((a, b) => (b.solarKw ?? 0) - (a.solarKw ?? 0)), [filtered]);
  const table = useMemo(() => [...filtered].sort((a, b) => (b.solarKw ?? -1) - (a.solarKw ?? -1)), [filtered]);
  const groupCounts = useMemo(() => {
    const m = new Map<string, number>();
    all.forEach((s) => m.set(s.group, (m.get(s.group) ?? 0) + 1));
    return m;
  }, [all]);
  const sel = selected == null ? null : all.find((s) => s.id === selected) ?? null;
  const isFiltered = JSON.stringify(f) !== JSON.stringify(DEFAULT_FILTERS);

  const radius = (s: Facility) => Math.min(24, 5 + Math.sqrt(s.solarKw ?? 0) * 0.45);
  const focus = (s: Facility) => {
    setSelected(s.id);
    if (s.lat != null && s.lon != null) map?.setView([s.lat, s.lon], 17);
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
            The 222 facilities on the City's 2026 citywide facilities list, with a first-pass estimate of how much rooftop solar could fit on each main building. Hover a dot for details, or search and filter to narrow the list.
          </p>
        </header>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            ["Properties shown", fmt(stats.count), `${fmt(stats.mapped)} on the map`],
            ["Roofs measured with confidence", fmt(stats.confirmedCount), `within ${MAX_BUILDING_MATCH_FT} ft of the address`],
            ["Rooftop solar that fits", `${fmt(stats.solarMw, 1)} MW DC`, "confident roofs only"],
            ["Estimated yearly output", `${fmt(stats.solarGwh, 1)} GWh`, "confident roofs only"],
          ].map(([label, value, sub]) => (
            <div key={label} className="bg-card border rounded-md p-3">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="coa-num text-2xl font-semibold">{value}</p>
              <p className="text-xs text-muted-foreground">{sub}</p>
            </div>
          ))}
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex flex-col lg:flex-row gap-4">
          <aside className="lg:w-[290px] shrink-0 bg-card border rounded-md p-4 space-y-5 text-sm">
            <div className="space-y-2">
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
            <label className="flex gap-2 items-start cursor-pointer">
              <Checkbox checked={f.confirmedOnly} onCheckedChange={(v) => update({ confirmedOnly: !!v })} className="mt-0.5" />
              <span>Only roofs measured with confidence</span>
            </label>
            {isFiltered && <Button variant="outline" size="sm" className="w-full" onClick={() => setParams(filtersToParams(DEFAULT_FILTERS, params), { replace: true })}>Clear all filters</Button>}
            <div className="space-y-1.5 border-t pt-4">
              <p className="font-semibold">Legend</p>
              {GROUPS.filter((g) => groupCounts.has(g)).map((g) => (
                <button key={g} type="button" onClick={() => update({ group: f.group === g ? "" : g })} className={`flex items-center gap-2 text-left text-xs w-full rounded px-1 py-0.5 hover:bg-muted ${f.group === g ? "bg-muted font-medium" : ""}`}>
                  <span className="inline-block h-2.5 w-2.5 rounded-full shrink-0" style={{ background: groupColor(g) }} />{g}
                </button>
              ))}
              <p className="text-xs text-muted-foreground pt-1">Bigger dots mean more rooftop solar fits. Hollow dots are roofs that could not be matched with confidence.</p>
            </div>
          </aside>

          <div className="flex-1 min-w-0 space-y-3">
            <div className="relative h-[520px] rounded-md overflow-hidden border">
              <MapContainer center={AUSTIN} zoom={11} preferCanvas zoomControl={false} className="h-full w-full">
                <MapRef onReady={setMap} />
                <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {colors[GROUPS[0]] && onMap.map((s) => {
                  const confirmed = isRoofConfirmed(s);
                  const isSel = s.id === selected;
                  return (
                    <CircleMarker key={`${s.id}-${isSel}`} center={[s.lat!, s.lon!]} radius={isSel ? radius(s) + 4 : radius(s)}
                      pathOptions={{ color: isSel ? "hsl(0 0% 10%)" : colors[s.group], weight: isSel ? 3 : confirmed ? 1 : 2, fillColor: colors[s.group], fillOpacity: confirmed ? 0.75 : 0.12 }}
                      eventHandlers={{ click: () => setSelected(s.id) }}>
                      <Tooltip direction="top">
                        <div className="text-xs space-y-0.5 w-[250px] whitespace-normal">
                          <p className="font-semibold text-sm">{s.name}</p>
                          <p>{s.address}</p>
                          <p>{s.department} · {districtLabel(s.district)}</p>
                          <SolarFacts s={s} />
                        </div>
                      </Tooltip>
                    </CircleMarker>
                  );
                })}
              </MapContainer>
              <div className="absolute top-3 right-3 z-[500] flex flex-col gap-1">
                <Button size="icon" variant="secondary" className="h-8 w-8" onClick={() => map?.zoomIn()} aria-label="Zoom in"><Plus className="h-4 w-4" /></Button>
                <Button size="icon" variant="secondary" className="h-8 w-8" onClick={() => map?.zoomOut()} aria-label="Zoom out"><Minus className="h-4 w-4" /></Button>
                <Button size="icon" variant="secondary" className="h-8 w-8" onClick={() => map?.setView(AUSTIN, 11)} aria-label="Reset map view"><RotateCcw className="h-4 w-4" /></Button>
              </div>
            </div>

            {sel && (
              <div className="bg-card border rounded-md p-4 text-sm space-y-1" data-testid="coa-selected">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-base">{sel.name}</p>
                    <p>{sel.address} · {sel.department} · {districtLabel(sel.district)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button asChild size="sm"><Link to={`/solar-savings-austin?address=${encodeURIComponent(`${sel.address}, Austin, TX`)}`}>Full solar layout</Link></Button>
                    <Button size="sm" variant="outline" onClick={() => setSelected(null)}>Close</Button>
                  </div>
                </div>
                <SolarFacts s={sel} />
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
                <th className="py-2.5 px-3 text-right">Rooftop solar (kW DC)</th>
                <th className="py-2.5 px-3 text-right">Output (MWh/yr)</th>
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
                    <td className="py-2 px-3 text-right coa-num">{ok ? <>{fmt(s.solarKw ?? 0)}{!isRoofConfirmed(s) && <span className="text-destructive" title="Roof match not confirmed; not counted in totals"> *</span>}</> : "Not measured"}</td>
                    <td className="py-2 px-3 text-right coa-num">{ok ? fmt((s.solarKwh ?? 0) / 1000) : "–"}</td>
                    <td className="py-2 px-3 text-right coa-num">{ok ? fmt(s.roofSqft ?? 0) : "–"}</td>
                  </tr>
                );
              })}
              {!table.length && !error && <tr><td colSpan={7} className="py-6 px-3 text-center text-muted-foreground">{all.length ? "No properties match these filters." : "Loading properties…"}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">* The roof Google measured could not be matched to this facility with confidence, so it is left out of the totals.</p>

        <section className="bg-card border rounded-md p-4 text-sm space-y-2">
          <h2 className="font-semibold text-base">How to read these numbers</h2>
          <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
            <li><span className="text-foreground">Property list:</span> names, departments, council districts and addresses come from the City of Austin's Citywide Facilities 2026 document.</li>
            <li><span className="text-foreground">Locations:</span> 212 addresses were matched to the City's official address points. Seven were placed by the U.S. Census street geocoder (street-level estimates), and three could not be located and appear only in the table.</li>
            <li><span className="text-foreground">Rooftop solar:</span> a one-time Google Solar lookup of the single building closest to each address. Only panels that get at least 80% of ideal sun, on roof surfaces of 2,000 sq ft or more, are counted. Campuses with several buildings are under-counted.</li>
            <li><span className="text-foreground">Not included yet:</span> open land, parking lots and carports. Sites like substations, pump stations and pools often have little or no roof, so a low number here does not mean the land is unsuitable.</li>
            <li>These are screening figures, not engineered designs. They ignore roof condition, structural limits, existing solar and equipment on the roof. Use "Full solar layout" on any property for a closer look.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
