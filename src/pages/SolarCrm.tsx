import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, ArrowUpDown, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import AccountAuthButton from "@/components/AccountAuthButton";
import { supabase } from "@/integrations/supabase/client";
import { useSeo } from "@/hooks/use-seo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { SearchField } from "@/components/ui/search-field";
import { CRM_COLUMNS, CRM_LABELS, CRM_STATUSES, contactSchema, crmRows, filterSortCrmRows, noteSchema, statusCounts, validateField, type CrmColumn, type CrmContact, type CrmNote, type CrmRow, type CrmStatus } from "@/features/crm/model";

const cellInput = "h-8 w-full rounded border border-transparent bg-transparent px-2 text-sm hover:border-input focus-visible:border-input focus-visible:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const selectClass = "w-full rounded-md border bg-background p-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

async function fetchAll<T>(table: "crm_contacts" | "crm_contact_notes", columns: string, map: (row: any) => T): Promise<T[]> {
  const all: T[] = [];
  for (;;) {
    const { data, error } = await supabase.from(table).select(columns).order("created_at", { ascending: false }).order("id", { ascending: true }).range(all.length, all.length + 999);
    if (error) throw error;
    all.push(...(data ?? []).map(map));
    if (!data || data.length === 0) return all;
  }
}

/** Spreadsheet cell that saves when the person leaves it or presses Enter. */
function EditableCell({ row, field, type, onSave }: { row: CrmRow; field: "name" | "phone" | "email"; type: string; onSave: (id: string, patch: Partial<CrmContact>) => void }) {
  const [value, setValue] = useState(row[field]);
  const [error, setError] = useState("");
  useEffect(() => setValue(row[field]), [row, field]);
  const commit = () => {
    const checked = validateField(field, value);
    if (checked.ok === false) { setError(checked.error); return; }
    setError("");
    if (checked.value !== row[field]) onSave(row.id, { [field]: checked.value });
    else setValue(row[field]);
  };
  return <div>
    <input type={type} value={value} aria-label={`${CRM_LABELS[field]} for ${row.name}`} aria-invalid={!!error} className={cellInput}
      onChange={e => setValue(e.target.value)} onBlur={commit}
      onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { setValue(row[field]); setError(""); } }} />
    {error && <p role="alert" className="px-2 text-xs text-destructive">{error}</p>}
  </div>;
}

function NotesCell({ row, onAdd, onDeleteNote, onDeleteContact }: { row: CrmRow; onAdd: (contactId: string, body: string) => Promise<string | null>; onDeleteNote: (id: string) => void; onDeleteContact: (row: CrmRow) => void }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const latest = row.notes[row.notes.length - 1];
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const problem = await onAdd(row.id, body);
    setBusy(false);
    setError(problem ?? "");
    if (!problem) setBody("");
  };
  return <details className="group">
    <summary className="cursor-pointer rounded px-1 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="font-medium">{row.notes.length === 0 ? "No notes yet" : `${row.notes.length} ${row.notes.length === 1 ? "note" : "notes"}`}</span>
      {latest && <span className="ml-2 text-muted-foreground group-open:hidden">· {latest.body.length > 60 ? `${latest.body.slice(0, 60)}…` : latest.body}</span>}
    </summary>
    <div className="space-y-3 pb-3">
      <ul className="space-y-2">{row.notes.map(note => <li key={note.id} className="rounded bg-muted/40 p-2">
        <div className="flex items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{when(note.createdAt)}</span>
          <button type="button" onClick={() => onDeleteNote(note.id)} aria-label="Delete note" className="rounded p-1 text-muted-foreground hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><Trash2 className="h-3.5 w-3.5" /></button></div>
        <p className="whitespace-pre-wrap break-words text-sm">{note.body}</p></li>)}</ul>
      <form onSubmit={submit} className="space-y-2">
        <Textarea value={body} onChange={e => setBody(e.target.value)} aria-label={`New note for ${row.name}`} placeholder="Add a dated note about this contact" rows={2} maxLength={4000} />
        {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-between gap-2"><Button type="submit" size="sm" disabled={busy}>Add note</Button>
          <Button type="button" size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => onDeleteContact(row)}><Trash2 className="h-4 w-4" /> Delete contact</Button></div>
      </form>
    </div>
  </details>;
}

// Shared contact tracker: access is enforced by service-managed team membership and RLS.
export default function SolarCrm() {
  useSeo({ title: "Solar CRM — Contact Tracker", description: "Private contact tracker for solar projects: names, phone, email, notes and status." });
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots"; meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  const [params, setParams] = useSearchParams();
  const setParam = (key: string, value: string) => setParams(previous => { const next = new URLSearchParams(previous); if (value) next.set(key, value); else next.delete(key); return next; }, { replace: true });
  const filters = Object.fromEntries(CRM_COLUMNS.map(column => [column, params.get(`q_${column}`) ?? ""])) as Record<CrmColumn, string>;
  const sort = CRM_COLUMNS.includes(params.get("sort") as CrmColumn) ? params.get("sort") as CrmColumn : null;
  const direction = params.get("direction") === "desc" ? "desc" : "asc";
  const toggleSort = (column: CrmColumn) => setParams(previous => {
    const next = new URLSearchParams(previous);
    next.set("sort", column); next.set("direction", sort === column && direction === "asc" ? "desc" : "asc"); return next;
  }, { replace: true });

  const queryClient = useQueryClient();
  const contactsKey = ["crm-contacts", userId];
  const notesKey = ["crm-notes", userId];
  const accessQuery = useQuery({
    queryKey: ["crm-access", userId], enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("can_access_crm");
      if (error) throw error;
      return data === true;
    },
  });
  const canAccess = !!userId && accessQuery.data === true;
  const contactsQuery = useQuery({
    queryKey: contactsKey, enabled: canAccess,
    queryFn: () => fetchAll<CrmContact>("crm_contacts", "id,name,phone,email,status,created_at,updated_at", r => ({ id: r.id, name: r.name, phone: r.phone, email: r.email, status: r.status, createdAt: r.created_at, updatedAt: r.updated_at })),
  });
  const notesQuery = useQuery({
    queryKey: notesKey, enabled: canAccess,
    queryFn: () => fetchAll<CrmNote>("crm_contact_notes", "id,contact_id,body,created_at", r => ({ id: r.id, contactId: r.contact_id, body: r.body, createdAt: r.created_at })),
  });
  const allRows = useMemo(() => crmRows(contactsQuery.data ?? [], notesQuery.data ?? []), [contactsQuery.data, notesQuery.data]);
  const rows = filterSortCrmRows([...allRows], filters, sort, direction);
  const counts = statusCounts(allRows).filter(s => s.count > 0);
  const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: contactsKey }), queryClient.invalidateQueries({ queryKey: notesKey })]);

  const updateContact = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<CrmContact> }) => {
      const { data, error } = await supabase.from("crm_contacts").update(patch).eq("id", id).select("id");
      if (error || data?.length !== 1) throw new Error("save failed");
    },
    onSuccess: () => { toast.success("Saved"); return refresh(); },
    onError: () => { toast.error("That change couldn't be saved. Please try again."); return refresh(); },
  });
  const save = (id: string, patch: Partial<CrmContact>) => updateContact.mutate({ id, patch });

  const blank = { name: "", phone: "", email: "", status: "New lead" as CrmStatus };
  const [draft, setDraft] = useState(blank);
  const [draftError, setDraftError] = useState("");
  const addContact = useMutation({
    mutationFn: async () => {
      const parsed = contactSchema.safeParse(draft);
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);
      const { error } = await supabase.from("crm_contacts").insert({ name: parsed.data.name, phone: parsed.data.phone, email: parsed.data.email, status: parsed.data.status });
      if (error) throw new Error("The contact couldn't be added. Please try again.");
    },
    onSuccess: () => { setDraft(blank); setDraftError(""); toast.success("Contact added"); return refresh(); },
    onError: (error: Error) => setDraftError(error.message),
  });

  const addNote = async (contactId: string, body: string): Promise<string | null> => {
    const parsed = noteSchema.safeParse(body);
    if (!parsed.success) return parsed.error.issues[0].message;
    const { error } = await supabase.from("crm_contact_notes").insert({ contact_id: contactId, body: parsed.data });
    if (error) return "The note couldn't be saved. Please try again.";
    await refresh();
    return null;
  };
  const remove = async (table: "crm_contacts" | "crm_contact_notes", id: string) => {
    const { error } = await supabase.from(table).delete().eq("id", id);
    if (error) toast.error("That couldn't be deleted. Please try again.");
    await refresh();
  };
  const deleteContact = (row: CrmRow) => { if (window.confirm(`Delete ${row.name} and all of their notes? This can't be undone.`)) void remove("crm_contacts", row.id); };
  const deleteNote = (id: string) => { if (window.confirm("Delete this note?")) void remove("crm_contact_notes", id); };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-primary text-primary-foreground">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <Link to="/solar-flow" className="inline-flex items-center gap-1 text-sm opacity-80 hover:opacity-100"><ArrowLeft className="h-4 w-4" /> Back to Solar Suite</Link>
          <div className="flex items-center justify-between gap-4"><h1 className="mt-1 text-3xl font-bold">Solar CRM</h1><AccountAuthButton /></div>
          <p className="mt-2 max-w-3xl text-sm opacity-90">Track the people you're working with: name, phone, email, dated notes and where each one stands. This page only tracks progress — it never emails anyone.</p>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        {userId === undefined && <p role="status" className="text-sm text-muted-foreground">Checking sign-in…</p>}
        {userId === null && <section className="rounded-lg border bg-muted/30 p-6"><h2 className="text-lg font-semibold">Sign in to see your contacts</h2>
          <p className="mt-1 text-sm text-muted-foreground">This is one private, shared team list. Only approved team members can see or edit it. Use Sign in at the top right.</p></section>}
        {userId && accessQuery.isLoading && <p role="status">Checking team access…</p>}
        {userId && accessQuery.isError && <p role="alert">Team access couldn't be checked. Please refresh to try again.</p>}
        {userId && accessQuery.data === false && <section className="rounded-lg border bg-muted/30 p-6"><h2 className="text-lg font-semibold">This account isn't on the CRM team</h2><p className="mt-1 text-sm text-muted-foreground">Sign in with an approved account, or ask the owner to approve your account. Contacts remain private.</p></section>}
        {canAccess && <>
          <form onSubmit={e => { e.preventDefault(); addContact.mutate(); }} aria-label="Add a contact" className="rounded-lg border bg-muted/30 p-4">
            <h2 className="text-sm font-semibold">Add a contact</h2>
            <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-[2fr_1.3fr_2fr_1.5fr_auto]">
              <Input aria-label="New contact name" placeholder="Name" maxLength={120} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} className="bg-background" />
              <Input aria-label="New contact phone" type="tel" placeholder="Phone" maxLength={40} value={draft.phone} onChange={e => setDraft({ ...draft, phone: e.target.value })} className="bg-background" />
              <Input aria-label="New contact email" type="text" inputMode="email" placeholder="Email" maxLength={255} value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} className="bg-background" />
              <select aria-label="New contact status" value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value as CrmStatus })} className="h-10 rounded-md border bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{CRM_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}</select>
              <Button type="submit" disabled={addContact.isPending}><Plus className="h-4 w-4" /> Add contact</Button>
            </div>
            {draftError && <p role="alert" className="mt-2 text-sm text-destructive">{draftError}</p>}
          </form>
          {(contactsQuery.isError || notesQuery.isError) && <p role="alert" className="mt-3 text-sm text-destructive">Your contacts couldn't load right now. Please refresh to try again.</p>}
          {contactsQuery.isLoading && <p role="status" className="mt-3 text-sm text-muted-foreground">Loading contacts…</p>}
          <div className="my-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{rows.length} of {allRows.length} contacts{counts.length > 0 && <> · {counts.map(s => `${s.status} ${s.count}`).join(" · ")}</>}</p>
            {(sort || Object.values(filters).some(Boolean)) && <Button variant="ghost" size="sm" onClick={() => setParams(previous => { const next = new URLSearchParams(previous); CRM_COLUMNS.forEach(c => next.delete(`q_${c}`)); next.delete("sort"); next.delete("direction"); return next; }, { replace: true })}>Reset table</Button>}
          </div>
          <div className="max-h-[70vh] overflow-auto rounded-lg border" role="region" aria-label="Scrollable contact table" tabIndex={0}>
            <table className="w-full min-w-[1000px] table-fixed border-collapse text-left text-sm" aria-label="Contact spreadsheet">
              <colgroup><col className="w-[20%]" /><col className="w-[14%]" /><col className="w-[20%]" /><col className="w-[16%]" /><col className="w-[30%]" /></colgroup>
              <thead className="bg-muted">
                <tr>{CRM_COLUMNS.map(column => <th key={column} scope="col" aria-sort={sort === column ? direction === "asc" ? "ascending" : "descending" : "none"} className="sticky top-0 z-10 border-b border-r bg-muted px-3 py-2 last:border-r-0">
                  <button onClick={() => toggleSort(column)} aria-label={`Sort by ${CRM_LABELS[column]}`} className="flex w-full items-center justify-between gap-2 py-1 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {CRM_LABELS[column]}{sort === column ? direction === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" /> : <ArrowUpDown className="h-4 w-4 text-muted-foreground" />}
                  </button>
                  <SearchField value={filters[column]} onChange={value => setParam(`q_${column}`, value)} label={`Search ${CRM_LABELS[column]}`} placeholder={`Search ${CRM_LABELS[column]}`} showIcon={false} inputClassName="h-8 bg-background text-xs" />
                </th>)}</tr>
              </thead>
              <tbody>
                {rows.map(row => <tr key={row.id} data-testid={`crm-${row.id}`} className="border-b bg-card align-top last:border-b-0 hover:bg-muted/20">
                  <td className="border-r px-1 py-2 font-medium"><EditableCell row={row} field="name" type="text" onSave={save} /></td>
                  <td className="border-r px-1 py-2"><EditableCell row={row} field="phone" type="tel" onSave={save} /></td>
                  <td className="border-r px-1 py-2"><EditableCell row={row} field="email" type="text" onSave={save} /></td>
                  <td className="border-r px-3 py-2"><select aria-label={`Status for ${row.name}`} value={row.status} onChange={e => save(row.id, { status: e.target.value as CrmStatus })} className={selectClass}>{CRM_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}</select></td>
                  <td className="px-3 py-1"><NotesCell row={row} onAdd={addNote} onDeleteNote={deleteNote} onDeleteContact={deleteContact} /></td>
                </tr>)}
                {!contactsQuery.isLoading && rows.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">{allRows.length === 0 ? "No contacts yet. Add your first one above." : "No contacts match your column searches."}</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Click a name, phone or email to edit it; changes save when you leave the cell. Approved team members share this contact list.</p>
        </>}
      </main>
    </div>
  );
}
