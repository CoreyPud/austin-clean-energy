import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { COUNCIL_MEMBERS, fmtUSD } from "@/lib/council-members";
import SectorBar from "@/components/SectorBar";
import CouncilPageCards from "@/components/CouncilPageCards";
import PageHeader from "@/components/PageHeader";
import { useSeo } from "@/hooks/use-seo";

interface MemberStat { raised: number; climateDissents: number; sectors: Record<string, number> }

export default function CouncilMembers() {
  const [stats, setStats] = useState<Record<number, MemberStat>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [fin, dis, split] = await Promise.all([
        supabase.from("campaign_finance_summary").select("recipient,total_amount,sector_breakdown"),
        supabase.from("council_vote_dissents").select("voter_name,item_id"),
        supabase.from("council_votes").select("item_id").eq("is_climate", true).gt("no_count", 0),
      ]);
      const splitIds = new Set((split.data ?? []).map((r: any) => r.item_id));
      const out: Record<number, MemberStat> = {};
      for (const m of COUNCIL_MEMBERS) {
        const rows = (fin.data ?? []).filter((r: any) => (r.recipient ?? "").startsWith(m.financePrefix));
        const raised = rows.reduce((s: number, r: any) => s + (Number(r.total_amount) || 0), 0);
        const sectors: Record<string, number> = {};
        for (const r of rows) for (const [k, v] of Object.entries(r.sector_breakdown ?? {})) sectors[k] = (sectors[k] ?? 0) + (Number(v) || 0);
        const climateDissents = (dis.data ?? [])
          .filter((r: any) => r.voter_name === m.voterName && splitIds.has(r.item_id)).length;
        out[m.district] = { raised, climateDissents, sectors };
      }
      setStats(out);
      setLoading(false);
    })();
  }, []);

  useSeo({
    title: "Who Funds Your Council",
    description: "Campaign finance by Austin City Council member, and the rare climate votes where they broke from the pack.",
  });

  return (
    <>
      <PageHeader backTo="/austin-at-a-glance" backLabel="Back to Austin at a Glance"
        title="Who funds your council"
        subtitle={
          <>
            Pick a member to see their campaign money and the rare climate votes where they broke
            from the pack. For the body's overall record, see the{" "}
            <Link to="/council-climate-record" className="underline">climate record</Link>.
          </>
        }
      />
      <div className="min-h-screen bg-background">
      <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {COUNCIL_MEMBERS.map(m => {
            const s = stats[m.district];
            return (
              <Link
                key={m.district}
                to={`/council-members/${m.slug}`}
                className="rounded-lg border border-border bg-card p-4 space-y-2 hover:border-primary/50 transition-colors"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-semibold text-foreground leading-tight">{m.name}</h2>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {m.district === 0 ? "Mayor" : `District ${m.district}`}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground -mt-1">In office since {m.since}</p>
                {loading || !s ? (
                  <p className="text-xs text-muted-foreground">Loading…</p>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between text-sm">
                      <span><span className="font-bold tabular-nums">{fmtUSD(s.raised)}</span> <span className="text-muted-foreground text-xs">raised</span></span>
                      <span className="text-xs text-muted-foreground">{s.climateDissents} climate dissent{s.climateDissents === 1 ? "" : "s"}</span>
                    </div>
                    <SectorBar breakdown={s.sectors} height={8} />
                  </div>
                )}
              </Link>
            );
          })}
        </div>

        <p className="text-xs text-muted-foreground">
          Sources: campaign finance from the{" "}
          <a href="https://www.austintexas.gov/department/campaign-finance" target="_blank" rel="noopener noreferrer" className="underline">City of Austin Clerk</a>
          {" "}(2016–present, all reported contributions across cycles; contributor street addresses are
          redacted by the Clerk); climate votes and dissents from the City's{" "}
          <a href="https://data.austintexas.gov/resource/3c89-i35a.json" target="_blank" rel="noopener noreferrer" className="underline">council voting record</a>
          {" "}(open data).
        </p>

        <CouncilPageCards current="members" />
      </div>
      </div>
    </>
  );
}
