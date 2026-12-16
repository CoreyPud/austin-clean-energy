import { z } from "zod";
import data from "./kpi-items.json" with { type: "json" };

export interface KpiItem { id: string; kpi: string; notes: string; alreadyMeasured: string; source: string; who: string; questions: string; externalSource: string }
export interface KpiSection { title: string; items: KpiItem[] }
export interface KpiComment { id: string; itemId: string; authorName: string; body: string; createdAt: string }

/** First tab of the working group spreadsheet, kept verbatim. Item ids are the sheet row numbers, so comments stay attached if text is edited. */
export const KPI_SECTIONS = data.sections as KpiSection[];
export const GENERAL_ITEM_ID = "general";

export const commentSchema = z.object({
  authorName: z.string().trim().min(2, "Please enter your name before commenting").max(80, "Name must be 80 characters or fewer"),
  body: z.string().trim().min(1, "Write a comment first").max(2000, "Comment must be 2,000 characters or fewer"),
});

/** Returns the cleaned comment, or the first problem to show the commenter. */
export function validateComment(authorName: string, body: string): { ok: true; authorName: string; body: string } | { ok: false; error: string } {
  const parsed = commentSchema.safeParse({ authorName, body });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  return { ok: true, authorName: parsed.data.authorName, body: parsed.data.body };
}

/** Comments per line item, oldest first, so each thread reads as a running conversation. */
export function groupComments(comments: KpiComment[]): Map<string, KpiComment[]> {
  const sorted = [...comments].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const map = new Map<string, KpiComment[]>();
  for (const c of sorted) map.set(c.itemId, [...(map.get(c.itemId) ?? []), c]);
  return map;
}
