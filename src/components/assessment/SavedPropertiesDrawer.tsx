import { sharePathFor } from "@/lib/share-slug";
import { useEffect, useState, useCallback, useMemo } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { lovable } from "@/integrations/lovable/index";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Bookmark, List, Loader2, LogOut, Plus, Save, Trash2 } from "lucide-react";
import { encodeProjectParam, projectFromSaved } from "@/lib/shared-project";
import { toast } from "sonner";
import BatchCsvUpload from "./BatchCsvUpload";
import SavedPropertiesTable from "./SavedPropertiesTable";
import {
  filterByPlaylist,
  normalizePlaylistName,
  playlistCounts,
  savedPropertyMetrics,
  withSavedLowIncome,
  type PlaylistItem,
  type PropertyPlaylist,
} from "@/lib/saved-property-table";

export type AssessmentSnapshot = {
  address: string;
  property_type: string;
  calculator_state: Record<string, unknown>;
  results: unknown;
};

export type SavedRow = AssessmentSnapshot & {
  id: string;
  share_token: string;
  label: string | null;
  updated_at: string;
};

interface Props {
  getSnapshot: () => AssessmentSnapshot | null;
  onOpenSaved: (row: AssessmentSnapshot) => void;
}

export const shareUrlFor = (token: string, address?: string | null) =>
  `${window.location.origin}${sharePathFor(address, token)}`;

const PENDING_KEY = "ace_pending_save";

const SavedPropertiesDrawer = ({ getSnapshot, onOpenSaved }: Props) => {
  const [open, setOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [rows, setRows] = useState<SavedRow[]>([]);
  const [playlists, setPlaylists] = useState<PropertyPlaylist[]>([]);
  const [playlistItems, setPlaylistItems] = useState<PlaylistItem[]>([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [updatingIds, setUpdatingIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => sub.subscription.unsubscribe();
  }, []);

  const userId = session?.user?.id;

  const loadRows = useCallback(async () => {
    if (!userId) {
      setRows([]);
      setPlaylists([]);
      setPlaylistItems([]);
      setSelectedPlaylistId(null);
      return;
    }
    setLoadingList(true);
    const allRows: SavedRow[] = [];
    let failed = false;
    for (let offset = 0; ; offset += 500) {
      const { data, error } = await supabase
        .from("saved_assessments")
        .select("id, share_token, label, address, property_type, calculator_state, results, updated_at")
        .eq("user_id", userId)
        .order("updated_at", { ascending: false }).order("id")
        .range(offset, offset + 499);
      if (error) { failed = true; break; }
      allRows.push(...(data ?? []) as SavedRow[]);
      if ((data?.length ?? 0) < 500) break;
    }
    const [{ data: plData, error: plErr }, { data: itemData, error: itemErr }] = await Promise.all([
      supabase.from("property_playlists").select("id, name, created_at, updated_at").eq("user_id", userId).order("name"),
      supabase.from("property_playlist_items").select("playlist_id, assessment_id"),
    ]);
    setLoadingList(false);
    if (failed) return toast.error("Couldn't load saved properties");
    setRows(allRows);
    if (!plErr && plData) setPlaylists(plData as PropertyPlaylist[]);
    if (!itemErr && itemData) setPlaylistItems(itemData as PlaylistItem[]);
  }, [userId]);

  useEffect(() => { loadRows(); }, [loadRows]);
  useEffect(() => { if (open) loadRows(); }, [open, loadRows]);

  const ensurePlaylist = useCallback(async (rawName: string): Promise<PropertyPlaylist | null> => {
    if (!userId) return null;
    const name = normalizePlaylistName(rawName);
    if (!name) return null;
    const existing = playlists.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing;
    const { data, error } = await supabase
      .from("property_playlists")
      .insert({ user_id: userId, name })
      .select("id, name, created_at, updated_at")
      .single();
    if (error || !data) {
      toast.error("Couldn't create playlist", { description: error?.message });
      return null;
    }
    const created = data as PropertyPlaylist;
    setPlaylists((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
    return created;
  }, [userId, playlists]);

  const addToPlaylist = useCallback(async (playlistId: string, assessmentId: string) => {
    const { error } = await supabase
      .from("property_playlist_items")
      .upsert({ playlist_id: playlistId, assessment_id: assessmentId }, { onConflict: "playlist_id,assessment_id", ignoreDuplicates: true });
    if (error) {
      toast.error("Couldn't add property to playlist", { description: error.message });
      return;
    }
    setPlaylistItems((prev) =>
      prev.some((i) => i.playlist_id === playlistId && i.assessment_id === assessmentId)
        ? prev
        : [...prev, { playlist_id: playlistId, assessment_id: assessmentId }],
    );
  }, []);

  const togglePlaylistMembership = useCallback(async (playlistId: string, assessmentId: string, member: boolean) => {
    if (member) {
      await addToPlaylist(playlistId, assessmentId);
      return;
    }
    const { error } = await supabase
      .from("property_playlist_items")
      .delete()
      .eq("playlist_id", playlistId)
      .eq("assessment_id", assessmentId);
    if (error) return toast.error("Couldn't remove property from playlist", { description: error.message });
    setPlaylistItems((prev) => prev.filter((i) => !(i.playlist_id === playlistId && i.assessment_id === assessmentId)));
  }, [addToPlaylist]);

  const createPlaylistAndAdd = useCallback(async (name: string, assessmentId: string) => {
    const pl = await ensurePlaylist(name);
    if (!pl) return;
    await addToPlaylist(pl.id, assessmentId);
    toast.success(`Added to "${pl.name}"`);
  }, [ensurePlaylist, addToPlaylist]);

  const deletePlaylist = async (playlist: PropertyPlaylist) => {
    if (!confirm(`Delete playlist "${playlist.name}"? Your saved properties will not be deleted.`)) return;
    const { error } = await supabase.from("property_playlists").delete().eq("id", playlist.id);
    if (error) return toast.error("Couldn't delete playlist", { description: error.message });
    setPlaylists((prev) => prev.filter((p) => p.id !== playlist.id));
    setPlaylistItems((prev) => prev.filter((i) => i.playlist_id !== playlist.id));
    if (selectedPlaylistId === playlist.id) setSelectedPlaylistId(null);
    toast.success(`Deleted playlist "${playlist.name}"`);
  };

  const handleCreatePlaylistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const pl = await ensurePlaylist(newPlaylistName);
    if (!pl) return;
    setNewPlaylistName("");
    setCreatingPlaylist(false);
    setSelectedPlaylistId(pl.id);
    toast.success(`Playlist "${pl.name}" ready`);
  };

  const save = useCallback(async (snap: AssessmentSnapshot) => {
    if (!userId) return;
    setBusy(true);
    const existing = rows.find((r) => r.address.toLowerCase() === snap.address.toLowerCase());
    const payload = { ...snap, calculator_state: snap.calculator_state as any, results: snap.results as any };
    const { data: savedRow, error } = existing
      ? await supabase.from("saved_assessments").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", existing.id).select("id").single()
      : await supabase.from("saved_assessments").insert({ ...payload, user_id: userId }).select("id").single();
    setBusy(false);
    if (error || !savedRow) return toast.error("Couldn't save", { description: error?.message });
    if (selectedPlaylistId) {
      await addToPlaylist(selectedPlaylistId, savedRow.id);
      const activeName = playlists.find((p) => p.id === selectedPlaylistId)?.name;
      toast.success(activeName ? `Saved to "${activeName}"` : "Property saved");
    } else {
      toast.success(existing ? "Saved property updated" : "Property saved");
    }
    loadRows();
  }, [userId, rows, loadRows, selectedPlaylistId, playlists, addToPlaylist]);

  // Finish a save that was started before signing in (Google redirect loses page state).
  useEffect(() => {
    if (!userId) return;
    const pending = sessionStorage.getItem(PENDING_KEY);
    if (!pending) return;
    sessionStorage.removeItem(PENDING_KEY);
    try { save(JSON.parse(pending)); setOpen(true); } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const signIn = async () => {
    const snap = getSnapshot();
    if (snap) {
      try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(snap)); } catch { /* too large */ }
    }
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.href });
    if (result.error) toast.error("Sign-in failed", { description: String((result.error as any).message ?? result.error) });
  };

  const handleSaveCurrent = () => {
    const snap = getSnapshot();
    if (!snap) return toast("Run an assessment first, then save it.");
    save(snap);
  };

  // The standalone "Save property" button next to the drawer trigger:
  // signed in -> saves in one click; not signed in -> starts Google sign-in and
  // the assessment is saved automatically right after the redirect back.
  const handleSaveDirect = () => {
    if (!session) {
      if (!getSnapshot()) {
        setOpen(true);
        return toast("Run an assessment first, then save it.");
      }
      return signIn();
    }
    if (!getSnapshot()) {
      setOpen(true);
      return toast("Run an assessment first, then save it.");
    }
    handleSaveCurrent();
  };

  const copyLink = async (token: string) => {
    const url = shareUrlFor(token, rows.find((r) => r.share_token === token)?.address);
    try { await navigator.clipboard.writeText(url); toast.success("Share link copied", { description: "Anyone with the link can view it — no login needed." }); }
    catch { window.prompt("Copy this link:", url); }
  };

  const updateLowIncome = async (row: SavedRow, checked: boolean) => {
    if (!userId || updatingIds.has(row.id) || !savedPropertyMetrics(row).canSetLowIncome) return;
    setUpdatingIds(prev => new Set(prev).add(row.id));
    try {
      // Read the latest inputs before changing just this property's low-income choice.
      const { data: latest, error: readError } = await supabase.from("saved_assessments")
        .select("calculator_state").eq("id", row.id).eq("user_id", userId).single();
      if (readError || !latest) throw new Error("Couldn't read the property");
      const calculator_state = withSavedLowIncome(latest.calculator_state as Record<string, unknown>, checked);
      const { data: updated, error } = await supabase.from("saved_assessments")
        .update({ calculator_state: calculator_state as Json, updated_at: new Date().toISOString() })
        .eq("id", row.id).eq("user_id", userId)
        .select("id, share_token, label, address, property_type, calculator_state, results, updated_at").single();
      if (error || !updated) throw new Error("Couldn't save the low-income selection");
      setRows(prev => prev.map(r => r.id === row.id ? updated as SavedRow : r));
      toast.success("Low-income selection saved");
    } catch {
      toast.error("Couldn't save the low-income selection. Please try again.");
    } finally {
      setUpdatingIds(prev => { const next = new Set(prev); next.delete(row.id); return next; });
    }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this saved property?")) return;
    const { error } = await supabase.from("saved_assessments").delete().eq("id", id);
    if (error) return toast.error("Couldn't delete");
    setRows((r) => r.filter((x) => x.id !== id));
    setPlaylistItems((prev) => prev.filter((i) => i.assessment_id !== id));
  };

  // Opens all three Solar Suite tools linked to this saved property; each tool re-reads it on focus.
  const openInSuite = (r: SavedRow) => {
    try {
      const cur = JSON.parse(localStorage.getItem("ace-shared-project-v2") || "{}");
      localStorage.setItem("ace-shared-project-v2", JSON.stringify({ ...cur, ...projectFromSaved(r) }));
    } catch { /* ignore */ }
    const paths = ["/solar-bom", "/solar-draft", "/solar-flow"];
    const packed = encodeURIComponent(encodeProjectParam(projectFromSaved(r)));
    const opened = paths.map((p) => window.open(`${p}?saved=${r.id}&p=${packed}`, "_blank"));
    if (opened.some((w) => !w)) toast("Your browser blocked some tabs", { description: "Allow pop-ups for this site to open all three tools." });
  };

  const canSave = !!getSnapshot();
  const validRowIds = useMemo(() => new Set(rows.map((r) => r.id)), [rows]);
  const countsByPlaylist = useMemo(() => playlistCounts(playlists, playlistItems, validRowIds), [playlists, playlistItems, validRowIds]);
  const filteredRows = useMemo(() => filterByPlaylist(rows, selectedPlaylistId, playlistItems), [rows, selectedPlaylistId, playlistItems]);
  const activePlaylist = useMemo(() => playlists.find((p) => p.id === selectedPlaylistId) ?? null, [playlists, selectedPlaylistId]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={handleSaveDirect} disabled={busy && canSave} className="gap-2">
        {busy && canSave ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {session ? "Save property" : "Save property (sign in)"}
      </Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="outline" className="gap-2">
            <Bookmark className="h-4 w-4" />
            My saved properties
          </Button>
        </SheetTrigger>
        <SheetContent className="w-full sm:max-w-[min(1400px,95vw)] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Saved properties</SheetTitle>
            <SheetDescription>
              Save an assessment with all your settings and share a view-only link with anyone.
            </SheetDescription>
          </SheetHeader>

          {!session ? (
            <div className="mt-6 space-y-3">
              <p className="text-sm text-muted-foreground">
                Sign in to save properties{canSave ? " — the current assessment will be saved right after." : "."}
              </p>
              <Button onClick={signIn} className="w-full">Continue with Google</Button>
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span className="truncate">{session.user.email}</span>
                <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()} className="gap-1">
                  <LogOut className="h-3.5 w-3.5" /> Sign out
                </Button>
              </div>
              <Button onClick={handleSaveCurrent} disabled={busy || !canSave} className="w-full gap-2">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {canSave ? "Save current assessment" : "Run an assessment to save it"}
              </Button>

              <BatchCsvUpload
                userId={session.user.id}
                playlists={playlists}
                onEnsurePlaylist={ensurePlaylist}
                onAddToPlaylist={addToPlaylist}
                onFinished={(playlistId) => {
                  loadRows();
                  if (playlistId) setSelectedPlaylistId(playlistId);
                }}
              />

              <div className="space-y-2" aria-label="Address playlists">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground mr-1">
                    <List className="h-3.5 w-3.5" /> Playlists:
                  </span>
                  <Button
                    size="sm"
                    variant={selectedPlaylistId === null ? "default" : "outline"}
                    className="h-7 px-2.5 text-xs"
                    onClick={() => setSelectedPlaylistId(null)}
                  >
                    All properties ({rows.length})
                  </Button>
                  {playlists.map((p) => (
                    <Button
                      key={p.id}
                      size="sm"
                      variant={selectedPlaylistId === p.id ? "default" : "outline"}
                      className="h-7 px-2.5 text-xs"
                      onClick={() => setSelectedPlaylistId(p.id)}
                    >
                      {p.name} ({countsByPlaylist.get(p.id) ?? 0})
                    </Button>
                  ))}
                  {!creatingPlaylist && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs gap-1"
                      onClick={() => setCreatingPlaylist(true)}
                    >
                      <Plus className="h-3.5 w-3.5" /> New playlist
                    </Button>
                  )}
                </div>

                {creatingPlaylist && (
                  <form onSubmit={handleCreatePlaylistSubmit} className="flex flex-wrap items-center gap-2">
                    <Input
                      autoFocus
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Escape") { setCreatingPlaylist(false); setNewPlaylistName(""); } }}
                      placeholder="Playlist name (e.g., Austin Schools)"
                      aria-label="New playlist name"
                      className="h-8 text-xs max-w-xs"
                      maxLength={120}
                    />
                    <Button type="submit" size="sm" className="h-8 text-xs">Create</Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs"
                      onClick={() => { setCreatingPlaylist(false); setNewPlaylistName(""); }}
                    >
                      Cancel
                    </Button>
                  </form>
                )}

                {activePlaylist && (
                  <div className="flex items-center justify-between gap-2 rounded-md bg-muted/50 px-3 py-1.5 text-xs">
                    <span>
                      Viewing playlist <b>{activePlaylist.name}</b> ({filteredRows.length}{" "}
                      {filteredRows.length === 1 ? "property" : "properties"})
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-xs text-muted-foreground hover:text-destructive gap-1"
                      onClick={() => deletePlaylist(activePlaylist)}
                    >
                      <Trash2 className="h-3 w-3" /> Delete playlist
                    </Button>
                  </div>
                )}
              </div>

              {loadingList ? <p className="text-sm text-muted-foreground">Loading…</p> :
                <SavedPropertiesTable
                  rows={filteredRows}
                  playlists={playlists}
                  playlistItems={playlistItems}
                  activePlaylistId={selectedPlaylistId}
                  updatingIds={updatingIds}
                  onOpen={r => { onOpenSaved(r); setOpen(false); }}
                  onLowIncome={updateLowIncome}
                  onTogglePlaylist={togglePlaylistMembership}
                  onCreatePlaylistAndAdd={createPlaylistAndAdd}
                  onShare={copyLink}
                  onSuite={openInSuite}
                  onDelete={remove}
                />}
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default SavedPropertiesDrawer;
