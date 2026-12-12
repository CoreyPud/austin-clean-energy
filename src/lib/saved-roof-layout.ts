import { z } from "zod";
import type { AddedRoofPayload, BlockedArea, PanelEdits } from "./roof-layout-edits";

const panel = z.object({
  lat: z.number().finite(), lon: z.number().finite(),
  orientation: z.enum(["PORTRAIT", "LANDSCAPE"]),
  yearlyEnergyDcKwh: z.number().finite(), segmentIndex: z.number().int().nonnegative(),
});
const segment = z.object({
  segmentIndex: z.number().int().nonnegative(), azimuthDeg: z.number().finite(),
  pitchDeg: z.number().finite(), areaM2: z.number().finite().nullable().optional(),
});
const schema = z.object({
  version: z.literal(1),
  panelEdits: z.object({ pinned: z.array(z.string()), removed: z.array(z.string()) }),
  excludedSegments: z.array(z.number().int().nonnegative()),
  preferredSegments: z.array(z.number().int().nonnegative()),
  addedRoofs: z.array(z.object({ panels: z.array(panel), roofSegments: z.array(segment) })),
  blockedAreas: z.array(z.object({
    minLat: z.number().finite(), maxLat: z.number().finite(),
    minLon: z.number().finite(), maxLon: z.number().finite(),
  })),
});

export interface RoofLayoutChoices {
  panelEdits: PanelEdits;
  excludedSegments: Set<number>;
  preferredSegments: number[];
  addedRoofs: AddedRoofPayload[];
  blockedAreas: BlockedArea[];
}

/** Store choices beside the saved Google panel data, not in a browser cache. */
export function saveRoofLayout(choices: RoofLayoutChoices) {
  return schema.parse({ ...choices, version: 1, excludedSegments: [...choices.excludedSegments] });
}

/** Older saves have no layout; never inherit the previously opened property's choices. */
export function restoreRoofLayout(value: unknown): RoofLayoutChoices {
  const parsed = schema.safeParse(value);
  if (!parsed.success) return {
    panelEdits: { pinned: [], removed: [] }, excludedSegments: new Set(),
    preferredSegments: [], addedRoofs: [], blockedAreas: [],
  };
  const { version: _version, ...choices } = parsed.data;
  return { ...choices, excludedSegments: new Set(choices.excludedSegments) } as RoofLayoutChoices;
}