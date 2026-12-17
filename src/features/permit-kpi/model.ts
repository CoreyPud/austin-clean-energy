import { z } from "zod";
import data from "./kpi-items.json" with { type: "json" };

export interface KpiItem { id: string; kpi: string; notes: string; alreadyMeasured: string; source: string; who: string; questions: string; externalSource: string }
export interface KpiSection { title: string; items: KpiItem[] }
export interface KpiComment { id: string; itemId: string; authorName: string; body: string; createdAt: string }

/** First tab of the working group spreadsheet, kept verbatim. Item ids are the sheet row numbers, so comments stay attached if text is edited. */
export const KPI_SECTIONS = data.sections as KpiSection[];
export const GENERAL_ITEM_ID = "general";
export const KPI_STATUSES = ["In discussion", "Needs data source", "Needs data cleaning", "Archive", "Operational"] as const;
export type KpiStatus = typeof KPI_STATUSES[number];
export const KPI_COLUMNS = ["kpi", "source", "who", "status", "comments"] as const;
export type KpiColumn = typeof KPI_COLUMNS[number];
export interface KpiTableRow extends KpiItem { section: string; status: KpiStatus | ""; commentsText: string; commentCount: number }

export function kpiTableRows(comments: KpiComment[], statuses: Record<string, KpiStatus> = {}): KpiTableRow[] {
  const grouped = groupComments(comments);
  return KPI_SECTIONS.flatMap(section => section.items.map(item => ({
    ...item, section: section.title, status: statuses[item.id] ?? "",
    commentCount: grouped.get(item.id)?.length ?? 0,
    commentsText: [item.notes, item.questions, item.alreadyMeasured && `AE already measuring: ${item.alreadyMeasured}`, item.externalSource && `External source: ${item.externalSource}`, ...(grouped.get(item.id) ?? []).map(c => `${c.authorName}: ${c.body}`)].filter(Boolean).join("\n"),
  })));
}

export function filterSortKpiRows(rows: KpiTableRow[], filters: Partial<Record<KpiColumn, string>>, sort: KpiColumn | null, direction: "asc" | "desc"): KpiTableRow[] {
  const text = (row: KpiTableRow, column: KpiColumn) => column === "comments" ? row.commentsText : row[column];
  const filtered = rows.filter(row => KPI_COLUMNS.every(column => text(row, column).toLocaleLowerCase().includes((filters[column] ?? "").trim().toLocaleLowerCase())));
  if (!sort) return filtered;
  return filtered.sort((a, b) => (text(a, sort).localeCompare(text(b, sort), undefined, { numeric: true, sensitivity: "base" }) * (direction === "asc" ? 1 : -1)) || a.id.localeCompare(b.id, undefined, { numeric: true }));
}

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
