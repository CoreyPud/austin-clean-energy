import { z } from "zod";

export const CRM_PATH = "/solar-crm";
/** Must match the status CHECK on public.crm_contacts. */
export const CRM_STATUSES = ["New lead", "Contacted", "Site visit scheduled", "Proposal sent", "Negotiating", "Won", "Lost", "On hold"] as const;
export type CrmStatus = typeof CRM_STATUSES[number];
export const CRM_COLUMNS = ["name", "phone", "email", "status", "notes"] as const;
export type CrmColumn = typeof CRM_COLUMNS[number];
export const CRM_LABELS: Record<CrmColumn, string> = { name: "Name", phone: "Phone", email: "Email", status: "Status", notes: "Notes" };

export interface CrmNote { id: string; contactId: string; body: string; createdAt: string }
export interface CrmContact { id: string; name: string; phone: string; email: string; status: CrmStatus; createdAt: string; updatedAt: string }
export interface CrmRow extends CrmContact { notes: CrmNote[]; notesText: string }

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Enter a contact name").max(120, "Name must be 120 characters or fewer"),
  phone: z.string().trim().max(40, "Phone must be 40 characters or fewer"),
  email: z.union([z.literal(""), z.string().trim().max(255, "Email must be 255 characters or fewer").email("Enter a valid email address")]),
  status: z.enum(CRM_STATUSES),
});
export const noteSchema = z.string().trim().min(1, "Write a note first").max(4000, "Note must be 4,000 characters or fewer");

/** Cleaned value for one edited cell, or the problem to show. */
export function validateField(field: "name" | "phone" | "email", value: string): { ok: true; value: string } | { ok: false; error: string } {
  const parsed = contactSchema.shape[field].safeParse(value.trim());
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, error: parsed.error.issues[0].message };
}

/** Joins each contact with its notes, oldest note first. */
export function crmRows(contacts: CrmContact[], notes: CrmNote[]): CrmRow[] {
  const byContact = new Map<string, CrmNote[]>();
  for (const note of [...notes].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) byContact.set(note.contactId, [...(byContact.get(note.contactId) ?? []), note]);
  return contacts.map(contact => { const own = byContact.get(contact.id) ?? []; return { ...contact, notes: own, notesText: own.map(n => n.body).join("\n") }; });
}

/** Every column search must match (case-insensitive contains); sorting is numeric-aware with a stable id tie-break. */
export function filterSortCrmRows(rows: CrmRow[], filters: Partial<Record<CrmColumn, string>>, sort: CrmColumn | null, direction: "asc" | "desc"): CrmRow[] {
  const text = (row: CrmRow, column: CrmColumn) => column === "notes" ? row.notesText : row[column];
  const filtered = rows.filter(row => CRM_COLUMNS.every(column => text(row, column).toLocaleLowerCase().includes((filters[column] ?? "").trim().toLocaleLowerCase())));
  if (!sort) return filtered;
  const rank = (row: CrmRow) => CRM_STATUSES.indexOf(row.status);
  return filtered.sort((a, b) => ((sort === "status" ? rank(a) - rank(b) : text(a, sort).localeCompare(text(b, sort), undefined, { numeric: true, sensitivity: "base" })) * (direction === "asc" ? 1 : -1)) || a.id.localeCompare(b.id));
}

/** How many contacts sit at each stage, in pipeline order. */
export function statusCounts(rows: CrmContact[]): { status: CrmStatus; count: number }[] {
  return CRM_STATUSES.map(status => ({ status, count: rows.filter(r => r.status === status).length }));
}
