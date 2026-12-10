import { panelTsrf, type SolarPanel } from "@/lib/solar-filters";

/** Single-panel edits on top of the automatic layout, keyed by panelKey. */
export interface PanelEdits {
  /** Panels the user added by hand; they are always first in the layout order. */
  pinned: string[];
  /** Panels the user took out by hand; they never count toward system size. */
  removed: string[];
}
export const NO_PANEL_EDITS: PanelEdits = { pinned: [], removed: [] };
export const panelKey = (p: Pick<SolarPanel, "lat" | "lon">) => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`;
export const hasPanelEdits = (edits?: PanelEdits) => !!edits && (edits.pinned.length > 0 || edits.removed.length > 0);

/** Same contiguous, high-sunlight priority for map colors and roof selection sizing.
 *  With edits, hand-added panels come first and hand-removed panels are left out entirely.
 *  Pinned panels are ordered outside the automatic chain and removed ones are filtered after
 *  it, so one edit never reshuffles which other panels are included. */
export function orderedLayoutPanels(panels: SolarPanel[], preferredSegments: number[] = [], edits?: PanelEdits): SolarPanel[] {
  if (hasPanelEdits(edits)) {
    const pinned = new Set(edits.pinned), removed = new Set(edits.removed);
    const byKey = new Map(panels.map(p => [panelKey(p), p] as const));
    const front = edits.pinned.filter(k => !removed.has(k)).map(k => byKey.get(k)).filter((p): p is SolarPanel => !!p);
    const rest = orderedLayoutPanels(panels.filter(p => !pinned.has(panelKey(p))), preferredSegments)
      .filter(p => !removed.has(panelKey(p)));
    return [...front, ...rest];
  }
  if (preferredSegments.length) {
    const preferred = new Set(preferredSegments);
    return [
      ...preferredSegments.flatMap(segment => orderedLayoutPanels(panels.filter(p => p.segmentIndex === segment))),
      ...orderedLayoutPanels(panels.filter(p => !preferred.has(p.segmentIndex))),
    ];
  }
  const high = panels.filter(p => panelTsrf(p.yearlyEnergyDcKwh) >= 0.8);
  const low = panels.filter(p => panelTsrf(p.yearlyEnergyDcKwh) < 0.8)
    .sort((a, b) => b.yearlyEnergyDcKwh - a.yearlyEnergyDcKwh);
  if (!high.length) return low;
  const remaining = new Set(high.map((_, i) => i));
  const distances = new Float64Array(high.length).fill(Infinity);
  const ordered: SolarPanel[] = [];
  let next = high.reduce((best, p, i) => p.lat > high[best].lat || (p.lat === high[best].lat && p.lon < high[best].lon) ? i : best, 0);
  while (remaining.size) {
    const panel = high[next];
    ordered.push(panel);
    remaining.delete(next);
    let nearest = -1, distance = Infinity;
    for (const i of remaining) {
      const candidate = high[i];
      distances[i] = Math.min(distances[i], (candidate.lat - panel.lat) ** 2 + (candidate.lon - panel.lon) ** 2);
      if (distances[i] < distance) { nearest = i; distance = distances[i]; }
    }
    if (nearest < 0) break;
    next = nearest;
  }
  return [...ordered, ...low];
}

export function activeRoofPanelCounts(orderedPanels: SolarPanel[], systemKw: number, panelWatts: number): Record<number, number> {
  const counts: Record<number, number> = {};
  if (!(panelWatts > 0)) return counts;
  const selected = Math.max(0, Math.round(systemKw * 1000 / panelWatts));
  for (const panel of orderedPanels.slice(0, selected)) {
    counts[panel.segmentIndex] = (counts[panel.segmentIndex] ?? 0) + 1;
  }
  return counts;
}

/** Add or remove exactly one panel. An included panel is removed (-1); any other panel is added (+1).
 *  `panels` is the buildable layout the map shows and `activeCount` the number included now. */
export function togglePanelEdit(
  panels: SolarPanel[], preferredSegments: number[], activeCount: number, edits: PanelEdits, key: string,
): { edits: PanelEdits; delta: 1 | -1 } {
  const index = orderedLayoutPanels(panels, preferredSegments, edits).findIndex(p => panelKey(p) === key);
  if (index >= 0 && index < activeCount) {
    return { edits: { pinned: edits.pinned, removed: [...edits.removed, key] }, delta: -1 };
  }
  const restored: PanelEdits = { pinned: edits.pinned, removed: edits.removed.filter(k => k !== key) };
  if (edits.pinned.includes(key)) return { edits: restored, delta: 1 };
  if (edits.removed.includes(key)) {
    // Put a removed panel back in its own place when that place is still inside the layout.
    const place = orderedLayoutPanels(panels, preferredSegments, restored).findIndex(p => panelKey(p) === key);
    if (place >= 0 && place <= activeCount) return { edits: restored, delta: 1 };
  }
  return { edits: { pinned: [...restored.pinned, key], removed: restored.removed }, delta: 1 };
}

/** Remove only selected panels, or include all available panels on a blue/yellow roof. */
export function roofToggleSystemKw(systemKw: number, activeCount: number, availableCount: number, panelWatts: number): number {
  return Math.max(0, Math.round((systemKw + (activeCount > 0 ? -activeCount : availableCount) * panelWatts / 1000) * 1000) / 1000);
}

export interface BlockedArea {
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
}

export interface AddedRoofPayload {
  panels: SolarPanel[];
  roofSegments: { segmentIndex: number; azimuthDeg: number; pitchDeg: number; areaM2?: number | null }[];
}

const DUPLICATE_DEG_TOL = 0.000006; // ~0.6 m

export function isPanelInBlockedArea(panel: Pick<SolarPanel, "lat" | "lon">, areas: BlockedArea[]): boolean {
  return areas.some(
    (box) =>
      panel.lat >= box.minLat &&
      panel.lat <= box.maxLat &&
      panel.lon >= box.minLon &&
      panel.lon <= box.maxLon,
  );
}

export function filterBlockedPanels(panels: SolarPanel[], areas: BlockedArea[]): SolarPanel[] {
  if (!areas.length) return panels;
  return panels.filter((panel) => !isPanelInBlockedArea(panel, areas));
}

/** Merge an additional Google Solar building onto an existing roof layout without segment collisions
 *  or duplicate panels when the user clicks an already-loaded roof. */
export function mergeAddedRoof(
  existingPanels: SolarPanel[],
  existingAzimuths: Record<number, number>,
  existingPitches: Record<number, number>,
  existingAreas: Record<number, number>,
  added: AddedRoofPayload,
): {
  panels: SolarPanel[];
  azimuths: Record<number, number>;
  pitches: Record<number, number>;
  segmentAreas: Record<number, number>;
  addedCount: number;
} {
  const segKeys = [
    ...existingPanels.map((p) => p.segmentIndex),
    ...Object.keys(existingAzimuths).map(Number),
  ];
  const offset = segKeys.length ? Math.max(...segKeys) + 1 : 0;

  const isDuplicate = (candidate: SolarPanel) =>
    existingPanels.some(
      (p) =>
        Math.abs(p.lat - candidate.lat) < DUPLICATE_DEG_TOL &&
        Math.abs(p.lon - candidate.lon) < DUPLICATE_DEG_TOL,
    );

  const newPanels: SolarPanel[] = [];
  for (const panel of added.panels) {
    if (isDuplicate(panel)) continue;
    newPanels.push({ ...panel, segmentIndex: panel.segmentIndex + offset });
  }

  const azimuths = { ...existingAzimuths };
  const pitches = { ...existingPitches };
  const segmentAreas = { ...existingAreas };

  if (newPanels.length > 0) {
    for (const seg of added.roofSegments) {
      const idx = seg.segmentIndex + offset;
      azimuths[idx] = seg.azimuthDeg;
      pitches[idx] = seg.pitchDeg;
      if (typeof seg.areaM2 === "number") segmentAreas[idx] = seg.areaM2;
    }
  }

  return {
    panels: newPanels.length ? [...existingPanels, ...newPanels] : existingPanels,
    azimuths,
    pitches,
    segmentAreas,
    addedCount: newPanels.length,
  };
}