// GoogleRoofRun.tsx
// "Detailed Solar" tab: looks up a real roof, applies the site's roof-fit rules, then runs the settings
// from the other tabs on each roof plane. See google-roof.ts for the method.
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { edgeFunctionErrorMessage } from "@/lib/edge-function-error";
import { readAssessmentCache, writeAssessmentCache } from "@/lib/assessment-cache";
import { MONTHS, PvSettings, AUSTIN_WEATHER, usesAustinMonthlyWeather } from "./pvwatts-settings-data";
import { EquipmentLibrary, Resolved } from "./pvwatts-equipment";
import { DayProfile, LossWaterfall, MonthlyBars } from "./pvwatts-charts";
import { buildableRoofPanels, decodePanels, roofPlanes, runRoofModel, type RoofSegmentInfo } from "./google-roof";

const fmt = (n: number, d = 0) => n.toLocaleString(undefined, { maximumFractionDigits: d, minimumFractionDigits: d });
const PROPERTY_TYPES = [
  { value: "commercial", label: "Commercial" }, { value: "residential", label: "Residential" },
  { value: "non-profit", label: "Nonprofit" }, { value: "multi-family", label: "Multifamily" },
];
const FLAT_FACTOR = 0.86; // the proposal tool's single production factor, shown only for comparison
const compass = (az: number) => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(az / 45) % 8];

interface RoofLookup {
  address?: string; center?: [number, number];
  solarInsights?: { panelCapacityWatts?: number; imageryDate?: { year: number; month: number } } | null;
  solarCenter?: { lat: number; lon: number } | null;
  solarPanels?: number[][] | null; roofSegments?: RoofSegmentInfo[] | null;
}

async function lookupRoof(address: string, propertyType: string, location: { lat: number; lng: number } | null): Promise<RoofLookup> {
  const key = { address, propertyType, location };
  const cached = readAssessmentCache<RoofLookup>(localStorage, key);
  if (cached) return cached;
  const { data, error } = await supabase.functions.invoke("unified-assessment", { body: { address, propertyType, location: location ?? undefined } });
  if (error) throw new Error(await edgeFunctionErrorMessage(error));
  if (data?.error) throw new Error(data.error);
  if (data?.solarInsights) writeAssessmentCache(localStorage, key, data);
  return data as RoofLookup;
}

export default function GoogleRoofRun({ s, resolved, lib }: { s: PvSettings; resolved: Resolved; lib: EquipmentLibrary }) {
  const [params, setParams] = useSearchParams();
  const address = (params.get("address") ?? "").trim();
  const type = PROPERTY_TYPES.some(t => t.value === params.get("type")) ? params.get("type")! : "commercial";
  const lat = Number(params.get("lat")), lng = Number(params.get("lng"));
  const location = params.get("lat") && params.get("lng") && Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
  const sharePct = Math.min(100, Math.max(10, Number(params.get("share")) || 100));
  const [draft, setDraft] = useState(address);
  const [draftType, setDraftType] = useState(type);
  const [month, setMonth] = useState(5);
  useEffect(() => { setDraft(address); setDraftType(type); }, [address, type]);

  const q = useQuery({
    queryKey: ["solar-details-roof", address, type, location?.lat ?? null, location?.lng ?? null],
    queryFn: () => lookupRoof(address, type, location),
    enabled: address.length > 0, staleTime: Infinity, retry: false,
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = draft.trim();
    if (!a) return;
    setParams(prev => {
      const n = new URLSearchParams(prev);
      if (a !== address) { n.delete("lat"); n.delete("lng"); }
      n.set("address", a); n.set("type", draftType);
      return n;
    });
  };
  const setShare = (v: number) => setParams(prev => { const n = new URLSearchParams(prev); n.set("share", String(v)); return n; }, { replace: true });

  const segments = useMemo(() => q.data?.roofSegments ?? [], [q.data]);
  const buildable = useMemo(
    () => buildableRoofPanels(decodePanels(q.data?.solarCenter, q.data?.solarPanels), segments, type),
    [q.data, segments, type],
  );
  const rawCount = q.data?.solarPanels?.length ?? 0;
  const used = useMemo(() => buildable.slice(0, Math.max(1, Math.round(buildable.length * sharePct / 100))), [buildable, sharePct]);

  const specPanel = resolved.active ? lib.items.find(i => i.id === lib.selection.panelId && i.kind === "panel") : undefined;
  const specWatts = typeof specPanel?.values.pmaxW === "number" && specPanel.values.pmaxW > 0 ? specPanel.values.pmaxW : null;
  const googleWatts = q.data?.solarInsights?.panelCapacityWatts || 400;
  const panelWatts = specWatts ?? googleWatts;

  const result = useMemo(() => {
    if (!buildable.length) return null;
    const c = q.data?.center;
    // Equipment supplies module and inverter behaviour; the DC/AC ratio stays the System-tab value because
    // the equipment tab's inverter count was chosen for a different array size.
    const base: PvSettings = { ...resolved.settings, dcAcRatio: s.dcAcRatio, latitude: c?.[1] ?? s.latitude, longitude: c?.[0] ?? s.longitude };
    return runRoofModel(base, roofPlanes(used, segments), { panelWatts, gammaPctPerC: resolved.gammaPctPerC });
  }, [buildable.length, used, segments, q.data, resolved, s, panelWatts]);

  const img = q.data?.solarInsights?.imageryDate;
  const layoutHref = `/solar-savings-austin?address=${encodeURIComponent(address)}&type=${type}${location ? `&lat=${location.lat}&lng=${location.lng}` : ""}`;

  return (
    <div className="pva-test">
      <p className="pva-help">Detailed Solar combines Google roof data with the PVWatts-style production model for one real building—not NREL’s official PVWatts calculator. Google supplies the roof: which surfaces can hold panels, their tilt and direction, and the sun that reaches them with trees and neighbouring buildings accounted for. The settings on the other tabs supply the rest: month-by-month shape, panel heat, the itemised losses, the inverter, and any spec-sheet equipment you switched on.</p>
      <form className="pva-card" onSubmit={submit}>
        <h3>Look up a roof</h3>
        <div className="pva-inline">
          <label>Address <input className="pva-input" style={{ minWidth: 280 }} value={draft} onChange={e => setDraft(e.target.value)} placeholder="1520 Rutherford Ln, Austin, TX" /></label>
          <label>Property type <select className="pva-input" value={draftType} onChange={e => setDraftType(e.target.value)}>{PROPERTY_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
          <button type="submit" className="pva-btn pva-primary" disabled={!draft.trim() || q.isFetching}>{q.isFetching ? "Looking up the roof..." : "Run on this roof"}</button>
        </div>
        <p className="pva-help">A new address uses Google roof lookups (up to five for a commercial campus). A roof already opened on this device in the last 30 days, here or in the solar layout, is reused at no cost.</p>
      </form>

      {q.isError && <p className="pva-error" role="alert">Could not look up that roof: {q.error instanceof Error ? q.error.message : "unknown error"}. Nothing was estimated in its place.</p>}
      {q.isSuccess && !rawCount && <p className="pva-error" role="alert">Google has no panel layout for this address, so there is nothing to run. Nothing was estimated in its place.</p>}
      {q.isSuccess && rawCount > 0 && !buildable.length && <p className="pva-error" role="alert">Google placed {fmt(rawCount)} panels here, but none pass the roof-fit rules for this property type (80% sun minimum{type !== "residential" ? ", 2,000 sq ft roof surfaces" : ""}{type === "commercial" ? ", edge setbacks and walkways" : ""}).</p>}

      {result && (
        <>
          <section className="pva-card">
            <h3>{q.data?.address ?? address}</h3>
            <label className="pva-inline">Share of the buildable roof used
              <input type="range" min={10} max={100} step={5} value={sharePct} onChange={e => setShare(Number(e.target.value))} aria-label="Share of the buildable roof used" />
              <strong>{sharePct}%</strong>
              <button type="button" className="pva-link-btn" onClick={() => setShare(60)}>60% (proposal starting size)</button>
              <button type="button" className="pva-link-btn" onClick={() => setShare(100)}>100%</button>
            </label>
            <p className="pva-help">{fmt(used.length)} of {fmt(buildable.length)} buildable panels, sunniest first. Google's unscreened layout has {fmt(rawCount)}.{img ? ` Imagery ${img.year}-${String(img.month).padStart(2, "0")}.` : ""} <Link to={layoutHref}>Open the full solar layout</Link></p>
          </section>

          <div className="pva-kpis">
            <div className="pva-kpi"><span>System size</span><strong>{fmt(result.kwDc, 1)} kW DC</strong></div>
            <div className="pva-kpi"><span>Inverter rating</span><strong>{fmt(result.acRatingKw, 1)} kW AC</strong></div>
            <div className="pva-kpi"><span>Annual AC energy</span><strong>{fmt(result.acAnnual)} kWh</strong></div>
            <div className="pva-kpi"><span>Specific yield</span><strong>{fmt(result.specificYield)} kWh/kW</strong></div>
            <div className="pva-kpi"><span>Clipped by inverter</span><strong>{fmt(result.clippedKwh)} kWh</strong></div>
            <div className="pva-kpi"><span>Same roof, flat 0.86 factor</span><strong>{fmt(result.googleSunKwh * FLAT_FACTOR)} kWh</strong></div>
          </div>
          <p className="pva-help">The last tile is Google's sun on the same panels times a single 0.86 factor, the kind of shortcut the proposal tool uses today. The detailed figure is {fmt(Math.abs(result.acAnnual / (result.googleSunKwh * FLAT_FACTOR) - 1) * 100, 1)}% {result.acAnnual >= result.googleSunKwh * FLAT_FACTOR ? "above" : "below"} it. Proposal numbers are not changed by this page.</p>

          <section className="pva-card"><h3>Where each figure comes from</h3>
            <ul className="pva-notes">
              <li><span className="pva-tag pva-tag-sourced">sourced</span> Roof surfaces, tilt, direction, panel positions and yearly sun with shade: Google Solar.</li>
              <li><span className="pva-tag pva-tag-derived">derived</span> Buildable panels: the site's roof-fit rules for this property type.</li>
              <li><span className="pva-tag pva-tag-derived">derived</span> Panel size {fmt(panelWatts)} W: {specWatts ? `spec sheet (${specPanel?.name}); Google's panel count assumes its ${fmt(googleWatts)} W panel footprint, so check that yours fits.` : "Google's reference panel. Switch on a panel on the Equipment tab to use its rating."}</li>
              <li><span className="pva-tag pva-tag-assumption">assumption</span> Every surface is run as "Fixed - Roof mount" at the roof's own tilt: no tilt-up racking, no row-to-row shading, no bifacial gain.</li>
              <li><span className={`pva-tag pva-tag-${usesAustinMonthlyWeather(s) ? "derived" : "assumption"}`}>{usesAustinMonthlyWeather(s) ? "derived" : "assumption"}</span> {usesAustinMonthlyWeather(s) ? "Monthly sunshine and temperature are averaged from published Austin Camp Mabry TMY3 weather (station 722544)." : "Monthly sunshine or temperature has been customized in Location & weather; it is not the unedited TMY3 baseline."} <a className="pva-src" href={AUSTIN_WEATHER.sourcePage} target="_blank" rel="noreferrer">Weather source</a> Google supplies each surface's annual shade-adjusted solar resource; the monthly model is scaled to that resource, applies equipment and losses, then sums monthly AC output to obtain annual output.</li>
              <li><span className="pva-tag pva-tag-assumption">assumption</span> Wind speed and day/night temperature swing remain simplified settings. Typical-year weather is not a forecast.</li>
              {result.shadingStillInLosses
                ? <li><span className="pva-tag pva-tag-assumption">assumption</span> Losses are set to one manual figure ({fmt(s.manualLossPct, 1)}%), so shading cannot be separated out. If that figure includes shading, shade is counted twice here.</li>
                : <li><span className="pva-tag pva-tag-derived">derived</span> The Shading line on the Losses tab is left out here, because Google's sun figure already includes shade.</li>}
              {resolved.active && resolved.notes.filter(n => !/^(System size|DC\/AC ratio)/.test(n.text)).map(n => <li key={n.text}><span className={`pva-tag pva-tag-${n.tag}`}>{n.tag}</span> {n.text}</li>)}
            </ul>
          </section>

          <section className="pva-card"><h3>Roof surfaces</h3>
            <div className="pva-scroll"><table className="pva-table">
              <thead><tr><th>Surface</th><th>Panels</th><th>kW DC</th><th>Tilt</th><th>Faces</th><th>Google sun (kWh/kW)</th><th>Settings, no shade (kWh/kW)</th><th>Google vs settings</th></tr></thead>
              <tbody>{result.planes.map(p => (
                <tr key={p.segmentIndex}><td>{p.segmentIndex + 1}</td><td>{fmt(p.panels)}</td><td>{fmt(p.kwDc, 1)}</td><td>{fmt(p.tiltDeg, 0)}°</td>
                  <td>{p.tiltDeg < 3 ? "Flat" : `${compass(p.azimuthDeg)} (${fmt(p.azimuthDeg)}°)`}</td><td>{fmt(p.googleSunHours)}</td><td>{fmt(p.modelSunHours)}</td><td>{fmt(p.sunFactor * 100)}%</td></tr>
              ))}</tbody>
            </table></div>
            <p className="pva-help">"Google vs settings" compares Google's measured sun on that surface with what the weather settings predict for an unshaded surface at the same tilt and direction. Below 100% means shade, or that the selected weather baseline is sunnier than Google's data; the two cannot be told apart here. Google's figure is the one used.</p>
          </section>

          <section className="pva-card"><h3>Monthly AC energy</h3>
            <MonthlyBars unit="kWh AC" label="Monthly AC energy on this roof" series={[{ name: "AC energy", values: result.acMonthly, cls: "pva-bar-total" }]} /></section>
          <section className="pva-card"><h3>Monthly output totals</h3>
            <div className="pva-scroll"><table className="pva-table">
              <thead><tr><th>Month</th><th>AC output (kWh)</th></tr></thead>
              <tbody>{MONTHS.map((m, i) => <tr key={m}><td>{m}</td><td>{fmt(result.acMonthly[i])}</td></tr>)}</tbody>
              <tfoot><tr><th>Annual total (sum of months)</th><th>{fmt(result.acAnnual)}</th></tr></tfoot>
            </table></div>
            <p className="pva-help">Annual output is calculated from unrounded monthly values; displayed rounded values may differ slightly when added.</p>
          </section>
          <section className="pva-card"><h3>Where the energy goes (annual)</h3><LossWaterfall steps={result.waterfall} /></section>
          <section className="pva-card"><h3>Typical day</h3>
            <label className="pva-inline">Month <select className="pva-input pva-narrow" value={month} onChange={e => setMonth(Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
            <DayProfile kw={result.dayProfileKw[month] ?? []} month={month} acRating={result.acRatingKw} />
          </section>
          <section className="pva-card pva-limits"><h3>What this tab does not tell you</h3>
            <ul>
              <li>It is a screening estimate. Final system size and output need an engineered layout, structural review and utility approval.</li>
              <li>One representative day per month: cloudy-day swings are not modeled and inverter clipping is understated.</li>
              <li>Edits made on the solar layout page (added roofs, blocked areas, switched-off surfaces) are not carried over.</li>
              <li>Ground, parking-lot and carport arrays are not included; Google only places panels on roofs.</li>
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
