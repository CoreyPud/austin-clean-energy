import { Fragment, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import AccountAuthButton from "@/components/AccountAuthButton";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useSeo } from "@/hooks/use-seo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SearchField } from "@/components/ui/search-field";
import { CommentThread } from "@/features/permit-kpi/CommentThread";
import { GENERAL_ITEM_ID, KPI_COLUMNS, KPI_STATUSES, groupComments, validateComment, kpiTableRows, filterSortKpiRows, type KpiComment, type KpiColumn, type KpiTableRow, type KpiStatus } from "@/features/permit-kpi/model";

const NAME_KEY = "permit-kpi-name";
const QUERY_KEY = ["permit-kpi-comments"];
const STATUS_KEY = ["permit-kpi-statuses"];
const LABELS: Record<KpiColumn, string> = { kpi: "KPI", source: "Source", who: "Who", status: "Status", comments: "Comments" };

function Detail({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">{label}:</span> {value}</p>;
}

// Unlisted working page: no navigation links or sitemap entry; public named comments.
export default function PermitKpi() {
  useSeo({ title: "Austin Solar Permit & Inspection KPIs — Working Group", description: "Working group notes on KPI ideas for Austin solar permitting and inspection." });
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, []);

  const [name, setName] = useState(() => { try { return localStorage.getItem(NAME_KEY) ?? ""; } catch { return ""; } });
  const changeName = (value: string) => { setName(value); try { localStorage.setItem(NAME_KEY, value); } catch { /* private browsing */ } };
  const [params, setParams] = useSearchParams();
  const setParam = (key: string, value: string) => setParams(previous => { const next = new URLSearchParams(previous); if (value) next.set(key, value); else next.delete(key); return next; }, { replace: true });
  const filters = Object.fromEntries(KPI_COLUMNS.map(column => [column, params.get(`q_${column}`) ?? ""])) as Record<KpiColumn, string>;
  const sort = KPI_COLUMNS.includes(params.get("sort") as KpiColumn) ? params.get("sort") as KpiColumn : null;
  const direction = params.get("direction") === "desc" ? "desc" : "asc";
  const toggleSort = (column: KpiColumn) => setParams(previous => {
    const next = new URLSearchParams(previous);
    next.set("sort", column); next.set("direction", sort === column && direction === "asc" ? "desc" : "asc"); return next;
  }, { replace: true });

  const queryClient = useQueryClient();
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  const { data: canEdit = false } = useQuery({
    queryKey: ["permit-kpi-edit-permission", userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("can_edit_permit_kpi_status");
      if (error) throw error;
      return data === true;
    },
  });
  const { data: statuses = {}, isError: statusError, isLoading: statusesLoading } = useQuery({
    queryKey: STATUS_KEY,
    refetchInterval: 20000,
    queryFn: async (): Promise<Record<string, KpiStatus>> => {
      const { data, error } = await supabase.from("permit_kpi_statuses").select("item_id,status").order("item_id");
      if (error) throw error;
      return Object.fromEntries(data.filter(row => row.status !== null).map(row => [row.item_id, row.status as KpiStatus]));
    },
  });
  const statusMutation = useMutation({
    mutationFn: async ({ itemId, status }: { itemId: string; status: KpiStatus | "" }) => {
      const { data, error } = await supabase.from("permit_kpi_statuses").update({ status: status || null }).eq("item_id", itemId).select("item_id");
      if (error || data?.length !== 1) throw new Error("Status couldn't be saved. Sign in with your owner account and try again.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: STATUS_KEY }),
  });
  const { data: comments = [], isError, isLoading } = useQuery({
    queryKey: QUERY_KEY,
    refetchInterval: 20000,
    queryFn: async (): Promise<KpiComment[]> => {
      const all: KpiComment[] = [];
      for (;;) {
        const { data, error } = await (supabase as any).from("permit_kpi_comments").select("id,item_id,author_name,body,created_at")
          .order("created_at", { ascending: true }).order("id", { ascending: true }).range(all.length, all.length + 999);
        if (error) throw error;
        all.push(...(data ?? []).map((r: any) => ({ id: r.id, itemId: r.item_id, authorName: r.author_name, body: r.body, createdAt: r.created_at })));
        if (!data || data.length === 0) return all;
      }
    },
  });
  const byItem = useMemo(() => groupComments(comments), [comments]);
  const allRows = useMemo(() => kpiTableRows(comments, statuses), [comments, statuses]);
  const rows = filterSortKpiRows(allRows, filters, sort, direction);

  const post = async (itemId: string, body: string): Promise<string | null> => {
    const checked = validateComment(name, body);
    if (checked.ok === false) return checked.error;
    const { error } = await (supabase as any).from("permit_kpi_comments").insert({ item_id: itemId, author_name: checked.authorName, body: checked.body });
    if (error) return "Your comment couldn't be posted. Please try again.";
    await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    return null;
  };

  const thread = (itemId: string, label: string, item?: KpiTableRow) => (
    <CommentThread itemId={itemId} label={label} comments={byItem.get(itemId) ?? []} name={name} onNameChange={changeName} onPost={post}
      notes={item && <div className="space-y-1 rounded bg-muted/40 p-3"><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Spreadsheet notes</p>
        <Detail label="AE / ASD input notes" value={item.notes} /><Detail label="AE already measuring" value={item.alreadyMeasured} />
        <Detail label="Questions" value={item.questions} /><Detail label="External source" value={item.externalSource} />
        {!item.notes && !item.alreadyMeasured && !item.questions && !item.externalSource && <p className="text-sm text-muted-foreground">No notes in the spreadsheet.</p>}
      </div>} />
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-primary text-primary-foreground">
        <div className="mx-auto max-w-7xl px-4 py-6">
          <p className="text-sm opacity-80">Austin Solar Permit &amp; Inspection Working Group</p>
          <div className="flex items-center justify-between gap-4"><h1 className="mt-1 text-3xl font-bold">Ideas for KPIs</h1><AccountAuthButton signInLabel="Owner sign in" /></div>
          <p className="mt-2 max-w-3xl text-sm opacity-90">Ideally AE and ADS is tracking these KPIs, reporting and improving on them. We would like this for resi, commercial, Base.</p>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-muted/30 px-4 py-3">
          <div className="max-w-2xl"><p className="text-sm">Anyone with the link can comment without signing in. Open a Comments dropdown to see notes and join the conversation.</p>
            <p className="mt-1 text-xs text-muted-foreground">Names are self-reported. Spreadsheet wording is preserved. Only the page owner can change statuses.</p>
            {canEdit && <p className="mt-1 text-xs font-medium text-primary">Owner status editing enabled.</p>}</div>
          <div><label className="mb-1 block text-xs font-medium" htmlFor="kpi-name">Your name</label>
            <Input id="kpi-name" value={name} onChange={e => changeName(e.target.value)} placeholder="First and last name" maxLength={80} className="w-60 bg-background" /></div>
        </section>
        {isError && <p role="alert" className="mt-3 text-sm text-destructive">Comments couldn't load right now. Please refresh to try again.</p>}
        {statusError && <p role="alert" className="mt-3 text-sm text-destructive">Statuses couldn't load. Please refresh to try again.</p>}
        {statusMutation.isError && <p role="alert" className="mt-3 text-sm text-destructive">{statusMutation.error.message}</p>}
        {statusMutation.isSuccess && <p role="status" className="mt-3 text-sm text-primary">Status saved.</p>}
        {isLoading && <p role="status" className="mt-3 text-sm text-muted-foreground">Loading comments…</p>}
        <div className="my-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">{rows.length} of {allRows.length} KPIs · Click a column heading to sort. Search boxes combine across columns.</p>
          {(sort || Object.values(filters).some(Boolean)) && <Button variant="ghost" size="sm" onClick={() => setParams(previous => { const next = new URLSearchParams(previous); KPI_COLUMNS.forEach(c => next.delete(`q_${c}`)); next.delete("sort"); next.delete("direction"); return next; }, { replace: true })}>Reset table</Button>}
        </div>
        <div className="max-h-[70vh] overflow-auto rounded-lg border" role="region" aria-label="Scrollable KPI table" tabIndex={0}>
          <table className="w-full min-w-[1000px] table-fixed border-collapse text-left text-sm" aria-label="KPI working group spreadsheet">
            <colgroup><col className="w-[28%]" /><col className="w-[14%]" /><col className="w-[14%]" /><col className="w-[19%]" /><col className="w-[25%]" /></colgroup>
            <thead className="bg-muted">
              <tr>{KPI_COLUMNS.map(column => <th key={column} scope="col" aria-sort={sort === column ? direction === "asc" ? "ascending" : "descending" : "none"} className="sticky top-0 z-10 border-b border-r bg-muted px-3 py-2 last:border-r-0">
                <button onClick={() => toggleSort(column)} aria-label={`Sort by ${LABELS[column]}`} className="flex w-full items-center justify-between gap-2 py-1 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {LABELS[column]}{sort === column ? direction === "asc" ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" /> : <ArrowUpDown className="h-4 w-4 text-muted-foreground" />}
                </button>
                <SearchField value={filters[column]} onChange={value => setParam(`q_${column}`, value)} label={`Search ${LABELS[column]}`} placeholder={`Search ${LABELS[column]}`} showIcon={false} inputClassName="h-8 bg-background text-xs" />
              </th>)}</tr>
            </thead>
            <tbody>
              {rows.map((item, index) => <Fragment key={item.id}>
                {!sort && (index === 0 || rows[index - 1].section !== item.section) && <tr className="bg-secondary/60"><th colSpan={5} scope="rowgroup" className="border-b px-3 py-2 text-sm font-semibold">{item.section}</th></tr>}
                <tr id={item.id} data-testid={`kpi-${item.id}`} className="border-b bg-card align-top last:border-b-0 hover:bg-muted/20">
                  <th scope="row" className="border-r px-3 py-3 font-medium"><span className="whitespace-pre-wrap break-words">{item.kpi}</span>{sort && <p className="mt-1 text-xs font-normal text-muted-foreground">{item.section}</p>}</th>
                  <td className="border-r px-3 py-3 whitespace-pre-wrap break-words">{item.source || <span className="text-muted-foreground">—</span>}</td>
                  <td className="border-r px-3 py-3 whitespace-pre-wrap break-words">{item.who || <span className="text-muted-foreground">—</span>}</td>
                  <td className="border-r px-3 py-3">{statusError ? <span className="text-muted-foreground">Unavailable</span> : statusesLoading ? <span className="text-muted-foreground">Loading…</span> : canEdit ?
                    <select aria-label={`Status for ${item.kpi}`} value={item.status} disabled={statusMutation.isPending} onChange={e => statusMutation.mutate({ itemId: item.id, status: e.target.value as KpiStatus | "" })} className="w-full rounded-md border bg-background p-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <option value="">Not assigned</option>{KPI_STATUSES.map(status => <option key={status} value={status}>{status}</option>)}
                    </select> : <span className={item.status ? "font-medium" : "text-muted-foreground"}>{item.status || "Not assigned"}</span>}</td>
                  <td className="px-3 py-1">{thread(item.id, item.kpi, item)}</td>
                </tr>
              </Fragment>)}
              {rows.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No KPIs match your column searches.</td></tr>}
            </tbody>
          </table>
        </div>
        <section className="mt-6 rounded-lg border bg-card p-4">
          <h2 className="text-base font-semibold">General discussion</h2>
          <p className="mt-1 text-sm text-muted-foreground">Suggest a new KPI or leave a note that doesn't belong to one line item.</p>
          {thread(GENERAL_ITEM_ID, "General discussion")}
        </section>
      </main>
    </div>
  );
}
