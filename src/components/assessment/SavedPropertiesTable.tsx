import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Link, ListPlus, Plus, Trash2, Wrench, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchField } from "@/components/ui/search-field";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  normalizePlaylistName,
  propertyTypeName,
  savedPropertyMetrics,
  selectSavedProperties,
  type PlaylistItem,
  type PropertyPlaylist,
  type SavedSortColumn,
} from "@/lib/saved-property-table";
import type { SavedRow } from "./SavedPropertiesDrawer";

interface Props {
  rows: SavedRow[];
  playlists: PropertyPlaylist[];
  playlistItems: PlaylistItem[];
  activePlaylistId: string | null;
  updatingIds: Set<string>;
  onOpen: (row: SavedRow) => void;
  onLowIncome: (row: SavedRow, checked: boolean) => void;
  onTogglePlaylist: (playlistId: string, assessmentId: string, member: boolean) => void;
  onCreatePlaylistAndAdd: (name: string, assessmentId: string) => Promise<void>;
  onShare: (token: string) => void;
  onSuite: (row: SavedRow) => void;
  onDelete: (id: string) => void;
}
const columns: { key: SavedSortColumn; label: string }[] = [
  { key: "address", label: "Address" }, { key: "type", label: "Property type" },
  { key: "systemKw", label: "Saved size (kW)" }, { key: "ssoKw", label: "Std Offer size (kW)" },
  { key: "lowIncome", label: "Low income (+10%)" }, { key: "creditUsd", label: "Federal benefit" }, { key: "updated_at", label: "Updated" },
];
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export default function SavedPropertiesTable({
  rows,
  playlists,
  playlistItems,
  activePlaylistId,
  updatingIds,
  onOpen,
  onLowIncome,
  onTogglePlaylist,
  onCreatePlaylistAndAdd,
  onShare,
  onSuite,
  onDelete,
}: Props) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [sort, setSort] = useState<SavedSortColumn>("updated_at");
  const [ascending, setAscending] = useState(false);
  const [quickPlaylistName, setQuickPlaylistName] = useState("");
  const types = useMemo(() => [...new Set(rows.map(r => propertyTypeName(r.property_type)))].sort(), [rows]);
  const visible = useMemo(() => selectSavedProperties(rows, search, type, sort, ascending), [rows, search, type, sort, ascending]);
  const membershipsByRow = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const item of playlistItems) {
      const set = map.get(item.assessment_id) ?? new Set<string>();
      set.add(item.playlist_id);
      map.set(item.assessment_id, set);
    }
    return map;
  }, [playlistItems]);

  const handleQuickCreate = async (assessmentId: string) => {
    const clean = normalizePlaylistName(quickPlaylistName);
    if (!clean) return;
    setQuickPlaylistName("");
    await onCreatePlaylistAndAdd(clean, assessmentId);
  };

  return <section className="space-y-3" aria-label="Saved properties table">
    <div className="flex flex-wrap gap-3 items-center">
      <SearchField
        value={search}
        onChange={setSearch}
        placeholder="Search address"
        label="Search saved addresses"
        className="min-w-[180px] flex-1"
      />
      <Select value={type} onValueChange={setType}>
        <SelectTrigger className="w-[190px]" aria-label="Filter by property type"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="all">All property types</SelectItem>{types.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
      </Select>
      <span className="text-sm text-muted-foreground">{visible.length} of {rows.length}</span>
    </div>
    <p className="text-xs text-muted-foreground">Standard Offer size is the estimated maximum roof fit, subject to program eligibility. Federal benefit uses the saved size and program. Low-income bonus requires an awarded allocation; eligibility and tax rules apply. Residential homeowner credits are excluded.</p>
    <div className="rounded-md border border-border">
      <Table className="min-w-[1100px]">
        <TableHeader><TableRow>{columns.map(c => <TableHead key={c.key} aria-sort={sort === c.key ? ascending ? "ascending" : "descending" : "none"}>
          <Button variant="ghost" size="sm" className="px-0 gap-1 whitespace-nowrap" onClick={() => { setSort(c.key); setAscending(sort === c.key ? !ascending : true); }}>
            {c.label}{sort === c.key ? ascending ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" /> : <ArrowUpDown className="h-3 w-3" />}
          </Button>
        </TableHead>)}<TableHead>Actions</TableHead></TableRow></TableHeader>
        <TableBody>{visible.map(row => {
          const metrics = savedPropertyMetrics(row);
          const rowPlaylists = membershipsByRow.get(row.id) ?? new Set<string>();
          return <TableRow key={row.id}>
            <TableCell className="min-w-[230px] max-w-[300px]"><Button variant="link" className="h-auto p-0 text-left whitespace-normal break-words justify-start" onClick={() => onOpen(row)}>{row.address}</Button></TableCell>
            <TableCell>{propertyTypeName(row.property_type)}</TableCell>
            <TableCell className="tabular-nums">{metrics.systemKw?.toLocaleString() ?? "—"}</TableCell>
            <TableCell className="tabular-nums">{metrics.ssoKw?.toLocaleString() ?? "Not eligible"}</TableCell>
            <TableCell><Checkbox aria-label={`Low income for ${row.address}`} checked={metrics.lowIncome} disabled={updatingIds.has(row.id) || !metrics.canSetLowIncome} onCheckedChange={checked => onLowIncome(row, checked === true)} />{updatingIds.has(row.id) && <span className="ml-2 text-xs text-muted-foreground">Saving…</span>}</TableCell>
            <TableCell className="tabular-nums">{metrics.creditUsd === null ? "—" : usd.format(metrics.creditUsd)}</TableCell>
            <TableCell className="whitespace-nowrap">{new Date(row.updated_at).toLocaleDateString()}</TableCell>
            <TableCell><div className="flex gap-1">
              <Popover onOpenChange={(open) => { if (!open) setQuickPlaylistName(""); }}>
                <PopoverTrigger asChild>
                  <Button size="icon" variant="ghost" title="Add to playlist" aria-label={`Manage playlists for ${row.address}`}>
                    <ListPlus className="h-4 w-4" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-64 p-3 space-y-2.5">
                  <div className="text-xs font-medium text-foreground">Playlists</div>
                  {playlists.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No playlists yet. Create one below.</p>
                  ) : (
                    <div className="max-h-40 overflow-y-auto space-y-1.5">
                      {playlists.map((p) => {
                        const checked = rowPlaylists.has(p.id);
                        return (
                          <label key={p.id} className="flex items-center gap-2 text-xs cursor-pointer">
                            <Checkbox
                              checked={checked}
                              aria-label={`${p.name} for ${row.address}`}
                              onCheckedChange={(v) => onTogglePlaylist(p.id, row.id, v === true)}
                            />
                            <span className="truncate">{p.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  <form
                    className="flex gap-1.5 pt-1 border-t border-border"
                    onSubmit={(e) => { e.preventDefault(); handleQuickCreate(row.id); }}
                  >
                    <Input
                      value={quickPlaylistName}
                      onChange={(e) => setQuickPlaylistName(e.target.value)}
                      placeholder="New playlist…"
                      aria-label={`New playlist name for ${row.address}`}
                      className="h-7 text-xs"
                      maxLength={120}
                    />
                    <Button type="submit" size="icon" variant="outline" className="h-7 w-7 shrink-0" aria-label="Create playlist and add">
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                  </form>
                </PopoverContent>
              </Popover>
              {activePlaylistId && (
                <Button
                  size="icon"
                  variant="ghost"
                  title="Remove from this playlist"
                  aria-label={`Remove ${row.address} from playlist`}
                  onClick={() => onTogglePlaylist(activePlaylistId, row.id, false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
              <Button size="icon" variant="ghost" title="Copy share link" aria-label={`Copy share link for ${row.address}`} onClick={() => onShare(row.share_token)}><Link className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" title="Open in Solar Suite" aria-label={`Open ${row.address} in Solar Suite`} onClick={() => onSuite(row)}><Wrench className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" disabled={updatingIds.has(row.id)} title="Delete property" aria-label={`Delete ${row.address}`} onClick={() => onDelete(row.id)}><Trash2 className="h-4 w-4" /></Button>
            </div></TableCell>
          </TableRow>;
        })}{visible.length === 0 && <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">
          {rows.length
            ? "No matching properties."
            : activePlaylistId
              ? "No properties in this playlist yet. Upload a CSV into it or click the playlist icon on any saved property to add it."
              : "No saved properties yet."}
        </TableCell></TableRow>}</TableBody>
      </Table>
    </div>
  </section>;
}