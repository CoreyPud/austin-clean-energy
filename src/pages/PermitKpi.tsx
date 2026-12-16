import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSeo } from "@/hooks/use-seo";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { CommentThread } from "@/features/permit-kpi/CommentThread";
import { GENERAL_ITEM_ID, KPI_SECTIONS, groupComments, validateComment, type KpiComment, type KpiItem } from "@/features/permit-kpi/model";

const NAME_KEY = "permit-kpi-name";
const QUERY_KEY = ["permit-kpi-comments"];

function Detail({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return <p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">{label}:</span> {value}</p>;
}

// Unlisted working page: no navigation links, not in the sitemap, hidden from search engines. Anyone with the link can comment.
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

  const queryClient = useQueryClient();
  const { data: comments = [], isError } = useQuery({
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

  const post = async (itemId: string, body: string): Promise<string | null> => {
    const checked = validateComment(name, body);
    if (checked.ok === false) return checked.error;
    const { error } = await (supabase as any).from("permit_kpi_comments").insert({ item_id: itemId, author_name: checked.authorName, body: checked.body });
    if (error) return "Your comment couldn't be posted. Please try again.";
    await queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    return null;
  };

  const thread = (itemId: string, label: string) => (
    <CommentThread itemId={itemId} label={label} comments={byItem.get(itemId) ?? []} name={name} onNameChange={changeName} onPost={post} />
  );

  const card = (item: KpiItem) => (
    <article key={item.id} id={item.id} className="rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="text-base font-semibold text-foreground">{item.kpi}</h3>
        {item.alreadyMeasured && <Badge variant="secondary">AE already measuring: {item.alreadyMeasured}</Badge>}
      </div>
      <div className="mt-2 space-y-1">
        <Detail label="AE / ASD input notes" value={item.notes} />
        <Detail label="Estimated source" value={item.source} />
        <Detail label="Who" value={item.who} />
        <Detail label="Questions" value={item.questions} />
        <Detail label="External source" value={item.externalSource} />
      </div>
      {thread(item.id, item.kpi)}
    </article>
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto max-w-4xl px-4 py-8">
          <p className="text-sm opacity-80">Austin Solar Permit &amp; Inspection Working Group</p>
          <h1 className="mt-1 text-3xl font-bold">Ideas for KPIs</h1>
          <p className="mt-3 max-w-2xl text-sm opacity-90">Ideally AE and ADS is tracking these KPIs, reporting and improving on them. We would like this for resi, commercial, Base.</p>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">
        <section className="rounded-lg border bg-muted/30 p-4">
          <p className="text-sm text-foreground">This is a shared working page — anyone with the link can read and comment, with no sign-in. Enter your name once and it's used for every comment you post from this browser.</p>
          <label className="mt-3 block text-sm font-medium text-foreground" htmlFor="kpi-name">Your name</label>
          <Input id="kpi-name" value={name} onChange={(e) => changeName(e.target.value)} placeholder="First and last name" maxLength={80} className="mt-1 max-w-xs bg-background" />
          {isError && <p role="alert" className="mt-3 text-sm text-destructive">Comments couldn't load right now. Please refresh to try again.</p>}
        </section>

        {KPI_SECTIONS.map((section) => (
          <section key={section.title} className="mt-8">
            <h2 className="text-xl font-bold text-foreground">{section.title}</h2>
            <div className="mt-3 space-y-3">{section.items.map(card)}</div>
          </section>
        ))}

        <section className="mt-8">
          <h2 className="text-xl font-bold text-foreground">General discussion</h2>
          <article className="mt-3 rounded-lg border bg-card p-4">
            <p className="text-sm text-muted-foreground">Suggest a new KPI or leave a note that doesn't belong to one line item.</p>
            {thread(GENERAL_ITEM_ID, "General discussion")}
          </article>
        </section>
      </main>
    </div>
  );
}
