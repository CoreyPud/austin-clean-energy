import { useEffect, useLayoutEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import { createMap } from "@/components/safe-mapbox";
import MapTokenLoader from "@/components/MapTokenLoader";

// Defined in the filter lib (which must stay import-free so scripts can load it);
// re-exported here since components already import the type from this module.
import { panelTsrf, GOOGLE_PANEL_DIMS, type SolarPanel } from "@/lib/solar-filters";
import { orderedLayoutPanels, panelKey, NO_PANEL_EDITS, type BlockedArea, type PanelEdits } from "@/lib/roof-layout-edits";
export type { SolarPanel };

interface LatLon { lat: number; lon: number }

interface Props {
  lat: number;
  lon: number;
  className?: string;
  panels?: SolarPanel[];
  /** Buildable panels on excluded roof surfaces; shown in yellow and clickable to re-include. */
  inactivePanels?: SolarPanel[];
  walkwayPanels?: SolarPanel[];
  debugHoles?: LatLon[];
  edgeSegments?: LatLon[][];
  panelHeightM?: number;
  panelWidthM?: number;
  segmentAzimuths?: Record<number, number>;
  segmentPitches?: Record<number, number>;
  selectedPanelCount?: number;
  preferredSegments?: number[];
  fitKey?: string | number;
  /** When set, shows a "Wrong building?" control; clicking the map reports the picked roof. */
  onPickLocation?: (lat: number, lon: number) => void;
  /** When set, shows an "Add roof section" control; clicking another roof adds its panels. */
  onAddRoof?: (lat: number, lon: number) => void;
  addingRoof?: boolean;
  /** Geographic boxes blocked out by the user (e.g. nearby neighbor buildings). */
  blockedAreas?: BlockedArea[];
  onAddBlockedArea?: (area: BlockedArea) => void;
  onClearBlockedAreas?: () => void;
  /** When set, clicking a panel reports its roof surface (segment) so the page can toggle it. */
  onSegmentClick?: (segmentIndex: number) => void;
  /** Hand-added and hand-removed panels; removed ones draw yellow like a deselected surface. */
  panelEdits?: PanelEdits;
  /** When set, shows an "Edit single panels" control; clicking a panel reports its key. */
  onPanelClick?: (key: string) => void;
}

const PANEL_OPACITY = 0.9;
const PANEL_LAYERS = ["panels-fill-inactive", "panels-fill", "panels-outline", "walkways-fill", "walkways-outline"];
const RAD = Math.PI / 180;
const M_PER_DEG_LAT = 111320;
const EMPTY_PANELS: SolarPanel[] = [];
const EMPTY_SEGMENTS: Record<number, number> = {};
const EMPTY_BLOCKED: BlockedArea[] = [];
const EMPTY_PREFERRED: number[] = [];

/** Top-down footprint of a tilted panel. Only the side running up/down the slope (along the
 *  azimuth) is foreshortened by cos(pitch); the side running across the slope is level. Which
 *  physical side that is depends on orientation: the long side (height) in portrait, the short
 *  side (width) in landscape. Picking the side first and then foreshortening it matters --
 *  foreshortening height before the orientation swap drew landscape panels full-length up the
 *  slope, overlapping the rows above and below them. */
function panelPolygon(
  lat: number, lon: number,
  halfH: number, halfW: number,
  azimuthDeg: number,
  pitchDeg: number,
  isLandscape: boolean,
): [number, number][] {
  const mPerDegLon = M_PER_DEG_LAT * Math.cos(lat * RAD);
  const az = azimuthDeg * RAD;
  const ax = Math.sin(az), ay = Math.cos(az);
  const px = -ay, py = ax;
  const longH = (isLandscape ? halfW : halfH) * Math.cos(pitchDeg * RAD); // along the slope
  const longW = isLandscape ? halfH : halfW;                              // across the slope
  const corners: [number, number][] = [
    [ ax * longH + px * longW,  ay * longH + py * longW],
    [ ax * longH - px * longW,  ay * longH - py * longW],
    [-ax * longH - px * longW, -ay * longH - py * longW],
    [-ax * longH + px * longW, -ay * longH + py * longW],
  ];
  return corners.map(([dx, dy]) => [
    lon + dx / mPerDegLon,
    lat + dy / M_PER_DEG_LAT,
  ]);
}

// Panels are colored by comparing each feature's baked "rank" against the number
// selected. Because the threshold is a paint expression, changing the selected count
// (e.g. dragging a system-size slider) is a one-line setPaintProperty — no geojson
// rebuild and no re-run of the O(n²) selection ordering.
function fillColorExpr(activeColor: string, availableColor: string, selectedCount: number | undefined): any {
  if (selectedCount == null) return activeColor;
  return [
    "case",
    ["<", ["get", "rank"], selectedCount], activeColor,
    availableColor,
  ];
}

interface MapProps extends Omit<Props, "className" | "onPickLocation"> {
  onSegmentClick?: (segmentIndex: number) => void;
  panelsVisible: boolean;
  onMapClick?: (lat: number, lon: number) => void;
  blockingMode?: boolean;
  onBoxDrawn?: (area: BlockedArea) => void;
  /** True while the single-panel tool is on: panel clicks report the panel, not its surface. */
  panelMode?: boolean;
}

function SatelliteMap({
  lat, lon, panels, inactivePanels = EMPTY_PANELS, walkwayPanels, debugHoles, edgeSegments, panelHeightM = GOOGLE_PANEL_DIMS.h, panelWidthM = GOOGLE_PANEL_DIMS.w,
  segmentAzimuths = EMPTY_SEGMENTS, segmentPitches = EMPTY_SEGMENTS, blockedAreas = EMPTY_BLOCKED, preferredSegments = EMPTY_PREFERRED, panelsVisible, selectedPanelCount, fitKey, onMapClick, onSegmentClick, blockingMode, onBoxDrawn, panelEdits = NO_PANEL_EDITS, onPanelClick, panelMode,
}: MapProps) {
  const panelClickRef = useRef(onPanelClick);
  panelClickRef.current = onPanelClick;
  const panelModeRef = useRef(false);
  panelModeRef.current = !!panelMode && !!onPanelClick;
  const segmentClickRef = useRef(onSegmentClick);
  segmentClickRef.current = onSegmentClick;
  const selectedCountRef = useRef(selectedPanelCount);
  selectedCountRef.current = selectedPanelCount;
  const panelColorsRef = useRef({ active: "", available: "" });
  const pickingRef = useRef(false);
  pickingRef.current = !!onMapClick || !!blockingMode;
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;
  const boxDrawnRef = useRef(onBoxDrawn);
  boxDrawnRef.current = onBoxDrawn;
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const [dragRect, setDragRect] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const wrapperRef   = useRef<HTMLDivElement>(null);
  const mapRef       = useRef<mapboxgl.Map | null>(null);
  const markerRef    = useRef<mapboxgl.Marker | null>(null);
  const popupRef     = useRef<mapboxgl.Popup | null>(null);

  // panelsRef: tracks loading state (undefined = loading). fitKeyRef + azimuthsRef drive refit.
  const panelsRef    = useRef<SolarPanel[] | undefined>(undefined);
  const azimuthsRef  = useRef<Record<number, number>>({});
  const fitKeyRef    = useRef<string | number | undefined>(undefined);
  // Once true, later effect runs can call straight into the map instead of registering
  // map.once('load', ...) again -- that event only ever fires once per map instance, so a
  // second registration after it already fired would silently never run its callback, which
  // is what left the pane stuck hidden (opacity 0 from the layout effect below, nothing to
  // ever set it back) when panel data arrived after the map had already loaded.
  const styleLoadedRef = useRef(false);
  // Refs so the visibility effect can rebuild the correct opacity expression

  useEffect(() => {
    if (!containerRef.current) return;
    const token = (window as any).MAPBOX_TOKEN;
    if (!token) return;
    mapboxgl.accessToken = token;
    const map = createMap({
      container: containerRef.current,
      style: "mapbox://styles/mapbox/satellite-streets-v12",
      center: [lon, lat],
      zoom: 18,
    });
    if (!map) return;
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    mapRef.current = map;
    map.once("load", () => { styleLoadedRef.current = true; });
    map.on("click", (e) => clickRef.current?.(e.lngLat.lat, e.lngLat.lng));
    if (!panels?.length && !inactivePanels.length) {
      markerRef.current = new mapboxgl.Marker({ color: "#ef4444" }).setLngLat([lon, lat]).addTo(map);
    }
    // Auto-resize Mapbox canvas whenever the CSS container is resized (e.g., panel drag)
    const resizeObserver = new ResizeObserver(() => map.resize());
    resizeObserver.observe(containerRef.current);
    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      // Reset the fit-tracking refs so a freshly-created map (e.g. React StrictMode's
      // dev-only double mount) doesn't inherit "already fit" state from the instance
      // that just got torn down — otherwise the surviving map never gets fitView()
      // called and stays parked at the initial parcel-centroid center.
      panelsRef.current = undefined;
      azimuthsRef.current = {};
      fitKeyRef.current = undefined;
      styleLoadedRef.current = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (!panels?.length && !inactivePanels.length) return;
    if (wrapperRef.current) wrapperRef.current.style.opacity = "0";
  }, [panels, inactivePanels, segmentAzimuths]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // 'load' only ever fires once per map instance -- registering .once('load', fn) after it
    // already fired (e.g. on a later effect run, once panel data arrives) would silently never
    // call fn. styleLoadedRef tracks whether that's already happened so later runs call
    // straight through instead.
    const runWhenReady = (fn: () => void) => {
      if (styleLoadedRef.current || map.isStyleLoaded()) {
        styleLoadedRef.current = true;
        fn();
      } else {
        map.once("load", () => { styleLoadedRef.current = true; fn(); });
      }
    };

    if (panels === undefined) {
      // Loading state — hide map and clear stale overlay.
      // Only hide if we had panels before (avoids hiding on initial no-panel mount).
      if (panelsRef.current !== undefined && wrapperRef.current) {
        wrapperRef.current.style.opacity = "0";
      }
      const clearSource = () => {
        if (map.getSource("panels")) {
          (map.getSource("panels") as mapboxgl.GeoJSONSource).setData({ type: "FeatureCollection", features: [] });
        }
      };
      runWhenReady(clearSource);
      // Don't update panelsRef — keep previous value so next non-undefined panels trigger shouldFit
      return;
    }

    if (panels.length === 0 && inactivePanels.length === 0) {
      // Confirmed no panels — show satellite with marker at property location
      const show = () => {
        if (map.getSource("panels")) {
          (map.getSource("panels") as mapboxgl.GeoJSONSource).setData({ type: "FeatureCollection", features: [] });
        }
        if (markerRef.current) {
          markerRef.current.setLngLat([lon, lat]);
        } else {
          markerRef.current = new mapboxgl.Marker({ color: "#ef4444" }).setLngLat([lon, lat]).addTo(map);
        }
        map.jumpTo({ center: [lon, lat], zoom: 18 });
        if (wrapperRef.current) wrapperRef.current.style.opacity = "1";
      };
      runWhenReady(show);
      panelsRef.current = panels;
      return;
    }

    // Has active or inactive panels — remove marker and draw both states together.
    if (markerRef.current) { markerRef.current.remove(); markerRef.current = null; }
    // Draw excluded panels first so overlapping included surfaces remain visibly green.
    const displayPanels = [...inactivePanels, ...panels];

    // Refit only when the property/data changes (fitKey), not when the filter toggles
    const fitKeyChanged    = fitKey !== fitKeyRef.current;
    const azimuthsChanged  = segmentAzimuths !== azimuthsRef.current;
    const hadNoPanelsBefore = !panelsRef.current?.length;
    panelsRef.current   = panels;
    azimuthsRef.current = segmentAzimuths;
    fitKeyRef.current   = fitKey;
    // hadNoPanelsBefore is a belt-and-suspenders case: the marker→panels transition should
    // already trip azimuthsChanged in practice, but that's incidental to azimuths being fetched
    // alongside panels, not a guarantee -- don't rely on it alone to reveal the pane again.
    const shouldFit = fitKeyChanged || azimuthsChanged || hadNoPanelsBefore;

    const halfH = panelHeightM / 2 * 0.95;
    const halfW = panelWidthM / 2 * 0.95;

    // Share selection order with the roof buttons so colors and DC sizing agree.
    const ranks = new Map<SolarPanel, number>();
    orderedLayoutPanels(panels, preferredSegments, panelEdits).forEach((panel, rank) => ranks.set(panel, rank));

    const geojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: displayPanels.map((p, i) => {
        const az    = segmentAzimuths[p.segmentIndex] ?? 180;
        const pitch = segmentPitches[p.segmentIndex] ?? 20;
        const tsrf  = panelTsrf(p.yearlyEnergyDcKwh);
        const coords = panelPolygon(p.lat, p.lon, halfH, halfW, az, pitch, p.orientation === "LANDSCAPE");
        return {
          type: "Feature",
          geometry: { type: "Polygon", coordinates: [[...coords, coords[0]]] },
          // A layout panel with no rank was removed by hand: draw it with the deselected ones.
          properties: { id: i, tsrf, rank: ranks.get(p) ?? -1, seg: p.segmentIndex, key: panelKey(p), active: i >= inactivePanels.length && ranks.has(p) },
        };
      }),
    };

    const lats = displayPanels.map(p => p.lat);
    const lons = displayPanels.map(p => p.lon);
    const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
    const mPerDegLon = M_PER_DEG_LAT * Math.cos(midLat * RAD);
    const dLat = halfH / M_PER_DEG_LAT;
    const dLon = halfW / mPerDegLon;
    const bounds: mapboxgl.LngLatBoundsLike = [
      [Math.min(...lons) - dLon, Math.min(...lats) - dLat],
      [Math.max(...lons) + dLon, Math.max(...lats) + dLat],
    ];

    const fitView = () => {
      try {
        const el = containerRef.current;
        const boxW = (Math.max(...lons) - Math.min(...lons)) * mPerDegLon;
        const boxH = (Math.max(...lats) - Math.min(...lats)) * M_PER_DEG_LAT;
        const diag = Math.sqrt(boxW ** 2 + boxH ** 2);
        const t = Math.max(0, Math.min(1, (diag - 20) / (100 - 20)));
        const padFrac = 0.25 - t * 0.15;
        const padX = el ? el.clientWidth  * padFrac : 80;
        const padY = el ? el.clientHeight * padFrac : 80;
        map.fitBounds(bounds, { padding: { top: padY, bottom: padY, left: padX, right: padX }, maxZoom: 19.5, animate: false });
      } finally {
        if (wrapperRef.current) wrapperRef.current.style.opacity = "1";
      }
    };

    const rootStyle = getComputedStyle(document.documentElement);
    // Mapbox's color parser expects comma-separated HSL rather than CSS Color 4 spaces.
    const tokenColor = (name: string) => `hsl(${rootStyle.getPropertyValue(name).trim().split(/\s+/).join(", ")})`;
    const activeColor = tokenColor("--primary");
    const inactiveColor = tokenColor("--accent");
    const availableColor = tokenColor("--chart-blue");
    panelColorsRef.current = { active: activeColor, available: availableColor };
    const colorExpr = fillColorExpr(activeColor, availableColor, selectedCountRef.current);
    const activeFilter: mapboxgl.FilterSpecification = ["==", ["get", "active"], true];
    const inactiveFilter: mapboxgl.FilterSpecification = ["==", ["get", "active"], false];

    // Walkway GeoJSON (gray tiles for removed walkway panels)
    const walkwayGeojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: (walkwayPanels ?? []).map((p) => {
        const az    = segmentAzimuths[p.segmentIndex] ?? 180;
        const pitch = segmentPitches[p.segmentIndex] ?? 0;
        const coords = panelPolygon(p.lat, p.lon, halfH, halfW, az, pitch, p.orientation === "LANDSCAPE");
        return {
          type: "Feature" as const,
          geometry: { type: "Polygon" as const, coordinates: [[...coords, coords[0]]] },
          properties: {},
        };
      }),
    };

    // Debug holes — red dots at interior hole cell centres
    const debugGeojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: (debugHoles ?? []).map(h => ({
        type: "Feature" as const,
        geometry: { type: "Point" as const, coordinates: [h.lon, h.lat] },
        properties: {},
      })),
    };

    // Detected roof edge — dashed orange polyline along the panel/open-space boundary
    const hullGeojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: (edgeSegments ?? []).length
        ? [{
            type: "Feature" as const,
            geometry: {
              type: "MultiLineString" as const,
              coordinates: (edgeSegments ?? []).map(seg => seg.map(p => [p.lon, p.lat] as [number, number])),
            },
            properties: {},
          }]
        : [],
    };

    const addLayers = () => {
      if (map.getSource("panels")) {
        (map.getSource("panels") as mapboxgl.GeoJSONSource).setData(geojson);
        if (map.getLayer("panels-fill")) {
          map.setFilter("panels-fill", activeFilter);
          map.setPaintProperty("panels-fill", "fill-opacity", PANEL_OPACITY);
          map.setPaintProperty("panels-fill", "fill-color", colorExpr);
        }
        if (map.getLayer("panels-fill-inactive")) {
          map.setFilter("panels-fill-inactive", inactiveFilter);
          map.setPaintProperty("panels-fill-inactive", "fill-color", inactiveColor);
        }
        if (map.getSource("walkways")) {
          (map.getSource("walkways") as mapboxgl.GeoJSONSource).setData(walkwayGeojson);
        }
        if (map.getSource("debug-holes")) {
          (map.getSource("debug-holes") as mapboxgl.GeoJSONSource).setData(debugGeojson);
        }
        if (map.getSource("hull-outline")) {
          (map.getSource("hull-outline") as mapboxgl.GeoJSONSource).setData(hullGeojson);
        }
      } else {
        map.addSource("panels", { type: "geojson", data: geojson });
        map.addLayer({
          id: "panels-fill-inactive",
          type: "fill",
          source: "panels",
          filter: inactiveFilter,
          paint: { "fill-color": inactiveColor, "fill-opacity": PANEL_OPACITY },
        });
        // Active is a separate upper layer: Mapbox does not guarantee feature order within
        // one fill layer, and overlapping roof segments must not hide the included state.
        map.addLayer({
          id: "panels-fill",
          type: "fill",
          source: "panels",
          filter: activeFilter,
          paint: {
            "fill-color": colorExpr,
            "fill-opacity": PANEL_OPACITY,
          },
        });
        map.addLayer({
          id: "panels-outline",
          type: "line",
          source: "panels",
          paint: { "line-color": "#000", "line-opacity": 0.3, "line-width": 0.5 },
        });

        // Walkway layer (always created; empty when no walkways active)
        map.addSource("walkways", { type: "geojson", data: walkwayGeojson });
        map.addLayer({
          id: "walkways-fill",
          type: "fill",
          source: "walkways",
          paint: { "fill-color": "#e5e7eb", "fill-opacity": 0.75 },
        });
        map.addLayer({
          id: "walkways-outline",
          type: "line",
          source: "walkways",
          paint: { "line-color": "#6b7280", "line-opacity": 0.6, "line-width": 0.5 },
        });

        // Hull outline (dashed orange polygon)
        map.addSource("hull-outline", { type: "geojson", data: hullGeojson });
        map.addLayer({
          id: "hull-line",
          type: "line",
          source: "hull-outline",
          paint: { "line-color": "#f97316", "line-width": 2, "line-dasharray": [4, 3], "line-opacity": 0.9 },
        });

        // Debug holes (red circles)
        map.addSource("debug-holes", { type: "geojson", data: debugGeojson });
        map.addLayer({
          id: "debug-holes-circles",
          type: "circle",
          source: "debug-holes",
          paint: {
            "circle-radius": 5,
            "circle-color": "#ef4444",
            "circle-opacity": 0.6,
            "circle-stroke-color": "#991b1b",
            "circle-stroke-width": 1,
            "circle-stroke-opacity": 0.9,
          },
        });

        popupRef.current = new mapboxgl.Popup({ closeButton: false, closeOnClick: false, offset: 8 });

        for (const layerId of ["panels-fill", "panels-fill-inactive"]) {
          map.on("mouseenter", layerId, (e) => {
            map.getCanvas().style.cursor = "pointer";
            const feature = e.features?.[0]?.properties;
            const tsrf = feature?.tsrf;
            if (tsrf == null) return;
            const available = feature?.active === false || (selectedCountRef.current != null && feature?.rank >= selectedCountRef.current);
            const action = available ? "include" : "remove";
            popupRef.current?.setLngLat(e.lngLat)
              .setHTML(`<strong style="font-size:13px">${Math.round(tsrf * 100)}% of optimal</strong>${panelModeRef.current ? `<br/><span style="font-size:11px">Click to ${available ? "add" : "remove"} this panel</span>` : segmentClickRef.current ? `<br/><span style="font-size:11px">Click to ${action} this roof surface</span>` : ''}`)
              .addTo(map);
          });
          map.on("click", layerId, (e) => {
            if (pickingRef.current) return;
            // Both fill layers can report the same click where surfaces overlap; act once.
            if ((e.originalEvent as any)._panelHandled) return;
            (e.originalEvent as any)._panelHandled = true;
            if (panelModeRef.current) {
              const key = e.features?.[0]?.properties?.key;
              popupRef.current?.remove();
              if (key) panelClickRef.current?.(String(key));
              return;
            }
            const seg = e.features?.[0]?.properties?.seg;
            if (seg == null || !segmentClickRef.current) return;
            popupRef.current?.remove();
            segmentClickRef.current(Number(seg));
          });
          map.on("mousemove", layerId, (e) => {
            popupRef.current?.setLngLat(e.lngLat);
          });
          map.on("mouseleave", layerId, () => {
            map.getCanvas().style.cursor = "";
            popupRef.current?.remove();
          });
        }
      }
      if (shouldFit) fitView();
      else if (wrapperRef.current) wrapperRef.current.style.opacity = "1";
    };

    runWhenReady(addLayers);
  }, [panels, inactivePanels, walkwayPanels, debugHoles, edgeSegments, panelHeightM, panelWidthM, segmentAzimuths, preferredSegments, panelEdits]);

  // Selected-count changes (e.g. a system-size slider) only move the color threshold,
  // so update the paint expression in place rather than rebuilding the overlay.
  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("panels-fill")) return;
    const colors = panelColorsRef.current;
    map.setPaintProperty("panels-fill", "fill-color", fillColorExpr(colors.active, colors.available, selectedPanelCount));
  }, [selectedPanelCount]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("panels-fill")) return;
    const vis = panelsVisible ? "visible" : "none";
    for (const id of PANEL_LAYERS) {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", vis);
    }
    if (!panelsVisible) popupRef.current?.remove();
  }, [panelsVisible]);

  useEffect(() => {
    const canvas = mapRef.current?.getCanvas();
    if (canvas) canvas.style.cursor = onMapClick || blockingMode ? "crosshair" : "";
  }, [onMapClick, blockingMode]);

  // Disable map panning while drawing a block-out rectangle.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (blockingMode) {
      map.dragPan.disable();
    } else {
      map.dragPan.enable();
      dragStartRef.current = null;
      setDragRect(null);
    }
  }, [blockingMode]);

  // Draw user-blocked areas as translucent red dashed boxes on the map.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const blockedGeojson: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: blockedAreas.map((b, i) => ({
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [[[b.minLon, b.minLat], [b.maxLon, b.minLat], [b.maxLon, b.maxLat], [b.minLon, b.maxLat], [b.minLon, b.minLat]]],
        },
        properties: { id: i },
      })),
    };
    const updateBlocked = () => {
      if (map.getSource("blocked-areas")) {
        (map.getSource("blocked-areas") as mapboxgl.GeoJSONSource).setData(blockedGeojson);
        return;
      }
      const rootStyle = getComputedStyle(document.documentElement);
      const destructiveColor = `hsl(${rootStyle.getPropertyValue("--destructive").trim().split(/\s+/).join(", ")})`;
      map.addSource("blocked-areas", { type: "geojson", data: blockedGeojson });
      map.addLayer({
        id: "blocked-areas-fill",
        type: "fill",
        source: "blocked-areas",
        paint: { "fill-color": destructiveColor, "fill-opacity": 0.2 },
      });
      map.addLayer({
        id: "blocked-areas-outline",
        type: "line",
        source: "blocked-areas",
        paint: { "line-color": destructiveColor, "line-width": 2, "line-dasharray": [4, 3], "line-opacity": 0.9 },
      });
    };
    if (styleLoadedRef.current || map.isStyleLoaded()) {
      styleLoadedRef.current = true;
      updateBlocked();
    } else {
      map.once("load", () => { styleLoadedRef.current = true; updateBlocked(); });
    }
  }, [blockedAreas]);

  useEffect(() => {
    if (panels === undefined || panels.length > 0 || inactivePanels.length > 0) return;
    mapRef.current?.jumpTo({ center: [lon, lat], zoom: 18 });
    markerRef.current?.setLngLat([lon, lat]);
  }, [lat, lon]);

  const getLocalPoint = (clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return null;
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!blockingMode || e.button !== 0) return;
    const pt = getLocalPoint(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStartRef.current = pt;
    setDragRect({ left: pt.x, top: pt.y, width: 0, height: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!blockingMode || !dragStartRef.current) return;
    const pt = getLocalPoint(e.clientX, e.clientY);
    if (!pt) return;
    const start = dragStartRef.current;
    setDragRect({
      left: Math.min(start.x, pt.x),
      top: Math.min(start.y, pt.y),
      width: Math.abs(pt.x - start.x),
      height: Math.abs(pt.y - start.y),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!blockingMode || !dragStartRef.current) return;
    const start = dragStartRef.current;
    dragStartRef.current = null;
    const pt = getLocalPoint(e.clientX, e.clientY);
    setDragRect(null);
    const map = mapRef.current;
    if (!pt || !map) return;
    if (Math.abs(pt.x - start.x) < 8 || Math.abs(pt.y - start.y) < 8) return;
    const a = map.unproject([Math.min(start.x, pt.x), Math.min(start.y, pt.y)]);
    const b = map.unproject([Math.max(start.x, pt.x), Math.max(start.y, pt.y)]);
    boxDrawnRef.current?.({
      minLat: Math.min(a.lat, b.lat),
      maxLat: Math.max(a.lat, b.lat),
      minLon: Math.min(a.lng, b.lng),
      maxLon: Math.max(a.lng, b.lng),
    });
  };

  return (
    <div
      ref={wrapperRef}
      className="w-full h-full relative"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <div ref={containerRef} className="w-full h-full" />
      {dragRect && dragRect.width > 2 && dragRect.height > 2 && (
        <div
          className="pointer-events-none absolute border-2 border-dashed border-destructive bg-destructive/20"
          style={{ left: dragRect.left, top: dragRect.top, width: dragRect.width, height: dragRect.height }}
        />
      )}
    </div>
  );
}

export default function SatellitePane({
  lat, lon,
  className = "w-full h-64 rounded-lg overflow-hidden border border-border",
  panels, inactivePanels, walkwayPanels, debugHoles, edgeSegments, panelHeightM, panelWidthM,
  segmentAzimuths, segmentPitches, selectedPanelCount, preferredSegments, fitKey, onPickLocation, onAddRoof, addingRoof,
  blockedAreas, onAddBlockedArea, onClearBlockedAreas, onSegmentClick, panelEdits, onPanelClick,
}: Props) {
  const [panelsVisible, setPanelsVisible] = useState(true);
  const [toolMode, setToolMode] = useState<"idle" | "pick" | "add-roof" | "block-area" | "single-panel">("idle");
  const toggleTool = (next: "pick" | "add-roof" | "block-area" | "single-panel") => setToolMode((cur) => (cur === next ? "idle" : next));
  const hasToolbar = Boolean(onPickLocation || onAddRoof || onPanelClick || onAddBlockedArea || (blockedAreas?.length && onClearBlockedAreas));

  return (
    <div className={`${className} relative`}>
      <MapTokenLoader>
        <SatelliteMap
          lat={lat} lon={lon}
          panels={panels} inactivePanels={inactivePanels} walkwayPanels={walkwayPanels}
          debugHoles={debugHoles} edgeSegments={edgeSegments}
          panelHeightM={panelHeightM} panelWidthM={panelWidthM}
          segmentAzimuths={segmentAzimuths} segmentPitches={segmentPitches}
          blockedAreas={blockedAreas}
          panelsVisible={panelsVisible} selectedPanelCount={selectedPanelCount} preferredSegments={preferredSegments}
          fitKey={fitKey}
          onSegmentClick={onSegmentClick}
          panelEdits={panelEdits} onPanelClick={onPanelClick} panelMode={toolMode === "single-panel"}
          blockingMode={toolMode === "block-area" && !!onAddBlockedArea}
          onBoxDrawn={onAddBlockedArea ? (area) => { setToolMode("idle"); onAddBlockedArea(area); } : undefined}
          onMapClick={
            toolMode === "pick" && onPickLocation
              ? (la, lo) => { setToolMode("idle"); onPickLocation(la, lo); }
              : toolMode === "add-roof" && onAddRoof
                ? (la, lo) => { setToolMode("idle"); onAddRoof(la, lo); }
                : undefined
          }
        />
      </MapTokenLoader>
      {hasToolbar ? (
        <div className="absolute top-3 left-3 right-14 flex flex-wrap items-center gap-2 pointer-events-none">
          {onAddRoof ? (
            <button
              type="button"
              disabled={addingRoof}
              onClick={() => toggleTool("add-roof")}
              className={`pointer-events-auto rounded-full px-3 py-1.5 text-xs font-medium shadow border transition-colors disabled:opacity-60 ${
                toolMode === "add-roof"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background/90 text-foreground border-border hover:bg-background"
              }`}
            >
              {addingRoof ? "Adding roof…" : toolMode === "add-roof" ? "Cancel" : "Add roof section"}
            </button>
          ) : null}
          {onPanelClick && (panels?.length || inactivePanels?.length) ? (
            <button
              type="button"
              aria-pressed={toolMode === "single-panel"}
              onClick={() => toggleTool("single-panel")}
              className={`pointer-events-auto rounded-full px-3 py-1.5 text-xs font-medium shadow border transition-colors ${
                toolMode === "single-panel"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background/90 text-foreground border-border hover:bg-background"
              }`}
            >
              {toolMode === "single-panel" ? "Done editing panels" : "Edit single panels"}
            </button>
          ) : null}
          {onAddBlockedArea ? (
            <button
              type="button"
              onClick={() => toggleTool("block-area")}
              className={`pointer-events-auto rounded-full px-3 py-1.5 text-xs font-medium shadow border transition-colors ${
                toolMode === "block-area"
                  ? "bg-destructive text-destructive-foreground border-destructive"
                  : "bg-background/90 text-foreground border-border hover:bg-background"
              }`}
            >
              {toolMode === "block-area" ? "Cancel" : "Block out area"}
            </button>
          ) : null}
          {blockedAreas?.length && onClearBlockedAreas ? (
            <button
              type="button"
              onClick={onClearBlockedAreas}
              className="pointer-events-auto rounded-full bg-background/90 px-3 py-1.5 text-xs font-medium text-destructive shadow border border-destructive/40 hover:bg-background"
            >
              Clear blocked ({blockedAreas.length})
            </button>
          ) : null}
          {onPickLocation ? (
            <button
              type="button"
              onClick={() => toggleTool("pick")}
              className={`pointer-events-auto rounded-full px-3 py-1.5 text-xs font-medium shadow border transition-colors ${
                toolMode === "pick"
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background/90 text-foreground border-border hover:bg-background"
              }`}
            >
              {toolMode === "pick" ? "Cancel" : onAddRoof ? "Wrong building?" : "Wrong building? Pick your roof"}
            </button>
          ) : null}
          {toolMode === "pick" ? (
            <span className="rounded-full bg-primary px-3 py-1.5 text-xs text-primary-foreground shadow">
              Move the map, then click the middle of your roof
            </span>
          ) : toolMode === "add-roof" ? (
            <span className="rounded-full bg-primary px-3 py-1.5 text-xs text-primary-foreground shadow">
              Click a roof section on the map to lay out panels there
            </span>
          ) : toolMode === "single-panel" ? (
            <span className="rounded-full bg-primary px-3 py-1.5 text-xs text-primary-foreground shadow">
              Click any panel to add or remove just that one
            </span>
          ) : toolMode === "block-area" ? (
            <span className="rounded-full bg-destructive px-3 py-1.5 text-xs text-destructive-foreground shadow">
              Drag a box over any area to block out
            </span>
          ) : null}
        </div>
      ) : null}
      {panels?.length || inactivePanels?.length ? (
        <div className="absolute bottom-2 left-3 flex items-center gap-2 pointer-events-none">
          <label className="flex items-center gap-2 bg-black/40 backdrop-blur-sm rounded-full px-3 py-1.5 pointer-events-auto cursor-pointer">
            <input
              type="checkbox"
              checked={panelsVisible}
              onChange={e => setPanelsVisible(e.target.checked)}
              className="rounded accent-white cursor-pointer"
            />
            <span className="text-white/80 text-xs select-none">Panels</span>
          </label>
        </div>
      ) : null}
    </div>
  );
}
