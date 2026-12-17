import { useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImageOff, LogIn, MapPin, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useSeo } from "@/hooks/use-seo";
import PageHeader from "@/components/PageHeader";
import AccountAuthButton from "@/components/AccountAuthButton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/search-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ContactSellerForm } from "@/features/solar-marketplace/ContactSellerForm";
import { ListingForm, blankListing, listingToForm } from "@/features/solar-marketplace/ListingForm";
import { fetchInquiries, fetchListing, fetchListings, fetchMyListings, photoUrls, removePhotos, type BrowseFilters, type InquiryWithListing } from "@/features/solar-marketplace/api";
import { CATEGORIES, CONDITIONS, INSTALL_NOTICE, MARKETPLACE_PATH, PAGE_SIZE, SORTS, STATUSES, canContact, formatPrice, listingPrice, type Category, type Condition, type Listing, type ListingFormValues, type ListingStatus, type SortKey } from "@/features/solar-marketplace/model";

type View = "browse" | "mine" | "messages";

function displayName(user: User): string {
  const name = String(user.user_metadata?.full_name || user.user_metadata?.name || user.email?.split("@")[0] || "").trim();
  return name.length >= 2 ? name.slice(0, 80) : "Neighbor";
}
const postedOn = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function usePhotoUrls(paths: string[]) {
  const key = useMemo(() => Array.from(new Set(paths)).sort(), [paths]);
  return useQuery({ queryKey: ["marketplace-photo-urls", key], queryFn: () => photoUrls(key), staleTime: 30 * 60_000, enabled: key.length > 0 }).data ?? {};
}

function StatusBadge({ status }: { status: ListingStatus }) {
  if (status === "active") return null;
  return <Badge variant="outline" className="bg-background text-foreground">{STATUSES[status]}</Badge>;
}

function ListingCard({ listing, url, onOpen }: { listing: Listing; url?: string; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} aria-label={`${listing.title}, ${formatPrice(listing.price)}`} className="group flex flex-col overflow-hidden rounded-lg border bg-card text-left shadow-sm transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="relative aspect-[4/3] w-full bg-muted">
        {url ? <img src={url} alt="" loading="lazy" className={`h-full w-full object-cover ${listing.status === "sold" ? "opacity-60" : ""}`} />
          : <div className="flex h-full items-center justify-center text-muted-foreground"><ImageOff className="h-8 w-8" aria-hidden="true" /></div>}
        <div className="absolute left-2 top-2"><StatusBadge status={listing.status} /></div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-lg font-bold text-foreground">{formatPrice(listing.price)}</p>
        <p className="line-clamp-2 font-medium text-foreground group-hover:underline">{listing.title}</p>
        <p className="text-xs text-muted-foreground">{CATEGORIES[listing.category]} · {CONDITIONS[listing.condition]}</p>
        <p className="mt-auto flex items-center gap-1 pt-1 text-xs text-muted-foreground">{listing.area && <><MapPin className="h-3 w-3" aria-hidden="true" />{listing.area} · </>}{postedOn(listing.created_at)}</p>
      </div>
    </button>
  );
}

function Grid({ listings, onOpen }: { listings: Listing[]; onOpen: (id: string) => void }) {
  const urls = usePhotoUrls(useMemo(() => listings.map((l) => l.photos[0]).filter(Boolean), [listings]));
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
      {listings.map((l) => <ListingCard key={l.id} listing={l} url={urls[l.photos[0]]} onOpen={() => onOpen(l.id)} />)}
    </div>
  );
}

function MessageCard({ item, mine, onOpen, onDelete }: { item: InquiryWithListing; mine: boolean; onOpen: (id: string) => void; onDelete: () => void }) {
  return (
    <li className="space-y-2 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <button type="button" className="text-left font-semibold text-primary underline-offset-2 hover:underline" onClick={() => onOpen(item.listing_id)}>{item.listing?.title ?? "Listing"}</button>
          <p className="text-xs text-muted-foreground">{mine ? `You wrote to ${item.listing?.seller_name ?? "the seller"}` : `From ${item.buyer_name}`} · {postedOn(item.created_at)}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onDelete} aria-label="Delete message"><Trash2 className="h-4 w-4" /></Button>
      </div>
      <p className="whitespace-pre-wrap text-sm">{item.message}</p>
      {item.wants_install_help && (
        <div className="rounded-md border bg-muted p-3 text-sm">
          <p className="flex items-center gap-1.5 font-medium"><Wrench className="h-4 w-4" />{mine ? "You asked for help installing it" : "The buyer would like help installing it"}</p>
          {item.install_notes && <p className="mt-1 whitespace-pre-wrap">{item.install_notes}</p>}
          <p className="mt-1 text-xs text-muted-foreground">{INSTALL_NOTICE}</p>
        </div>
      )}
      {!mine && <p className="text-sm">Reply to <a className="text-primary underline" href={`mailto:${item.buyer_email}?subject=${encodeURIComponent(`Re: ${item.listing?.title ?? "your message"}`)}`}>{item.buyer_email}</a>{item.buyer_phone && <> or <a className="text-primary underline" href={`tel:${item.buyer_phone.replace(/[^\d+]/g, "")}`}>{item.buyer_phone}</a></>}</p>}
    </li>
  );
}

export default function SolarMarketplace() {
  useSeo({
    title: "Used Solar Equipment Marketplace — Austin Clean Energy",
    description: "Buy, sell or give away used solar panels, inverters, batteries and racking in the Austin area. Browse freely; sign in to post or message a seller privately.",
  });
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [formState, setFormState] = useState<{ listing: Listing | null; initial: ListingFormValues } | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const userId = user?.id ?? null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user ?? null); setAuthReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (!userId) setFormState(null); }, [userId]);

  const setParam = (key: string, value: string) => setParams((prev) => { const next = new URLSearchParams(prev); if (value) next.set(key, value); else next.delete(key); return next; }, { replace: key !== "listing" && key !== "view" });
  const requestedView = params.get("view");
  const view: View = userId && (requestedView === "mine" || requestedView === "messages") ? requestedView : "browse";
  const filters: BrowseFilters = {
    q: params.get("q") ?? "",
    category: (params.get("category") ?? "") in CATEGORIES ? (params.get("category") as Category) : "",
    condition: (params.get("condition") ?? "") in CONDITIONS ? (params.get("condition") as Condition) : "",
    sort: (params.get("sort") ?? "") in SORTS ? (params.get("sort") as SortKey) : "newest",
    showSold: params.get("sold") === "1",
  };
  const openId = params.get("listing");
  const openListing = (id: string) => { setPhotoIndex(0); setParam("listing", id); };

  const signIn = async () => {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.href });
    if (result.error) toast.error("Unable to sign in with Google right now");
  };

  const browse = useInfiniteQuery({
    queryKey: ["marketplace-listings", filters.q, filters.category, filters.condition, filters.sort, filters.showSold],
    queryFn: ({ pageParam }) => fetchListings(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => (last.length === PAGE_SIZE ? pages.reduce((n, p) => n + p.length, 0) : undefined),
    enabled: view === "browse",
  });
  const listings = useMemo(() => browse.data?.pages.flat() ?? [], [browse.data]);
  const mine = useQuery({ queryKey: ["marketplace-mine", userId], queryFn: () => fetchMyListings(userId!), enabled: view === "mine" && !!userId });
  const inquiries = useQuery({ queryKey: ["marketplace-inquiries", userId], queryFn: fetchInquiries, enabled: !!userId, refetchInterval: 60_000 });
  const detail = useQuery({ queryKey: ["marketplace-listing", openId, userId], queryFn: () => fetchListing(openId!), enabled: !!openId });
  const open = detail.data ?? null;
  const detailUrls = usePhotoUrls(open?.photos ?? []);
  const received = (inquiries.data ?? []).filter((i) => i.seller_id === userId);
  const sent = (inquiries.data ?? []).filter((i) => i.buyer_id === userId);

  const refreshListings = () => Promise.all(["marketplace-listings", "marketplace-mine", "marketplace-listing"].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));

  const save = useMutation({
    mutationFn: async ({ values, removed }: { values: ListingFormValues; removed: string[] }) => {
      const payload = { seller_name: values.seller_name.trim(), title: values.title.trim(), description: values.description.trim(), category: values.category, condition: values.condition, price: listingPrice(values), area: values.area.trim(), photos: values.photos };
      const editing = formState?.listing;
      const { error } = editing
        ? await supabase.from("marketplace_listings").update(payload).eq("id", editing.id)
        : await supabase.from("marketplace_listings").insert({ ...payload, seller_id: userId! });
      if (error) throw error;
      await removePhotos(removed);
      return Boolean(editing);
    },
    onSuccess: async (edited) => {
      toast.success(edited ? "Listing updated" : "Your listing is posted");
      setFormState(null);
      await refreshListings();
      if (!edited) setParams((prev) => { const next = new URLSearchParams(prev); next.set("view", "mine"); next.delete("listing"); return next; });
    },
    onError: () => toast.error("The listing couldn't be saved. Check the details and try again."),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: ListingStatus }) => {
      const { data, error } = await supabase.from("marketplace_listings").update({ status }).eq("id", id).select("id");
      if (error || data?.length !== 1) throw error ?? new Error("not updated");
    },
    onSuccess: async (_d, v) => { toast.success(`Marked as ${STATUSES[v.status].toLowerCase()}`); await refreshListings(); },
    onError: () => toast.error("The status couldn't be changed."),
  });

  const deleteListing = useMutation({
    mutationFn: async (listing: Listing) => {
      const { error } = await supabase.from("marketplace_listings").delete().eq("id", listing.id);
      if (error) throw error;
      await removePhotos(listing.photos);
    },
    onSuccess: async () => { toast.success("Listing deleted"); setParam("listing", ""); await refreshListings(); void queryClient.invalidateQueries({ queryKey: ["marketplace-inquiries"] }); },
    onError: () => toast.error("The listing couldn't be deleted."),
  });

  const deleteMessage = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("marketplace_inquiries").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { toast.success("Message deleted"); void queryClient.invalidateQueries({ queryKey: ["marketplace-inquiries"] }); },
    onError: () => toast.error("The message couldn't be deleted."),
  });

  const startPost = () => { if (!user) return void signIn(); setFormState({ listing: null, initial: blankListing(displayName(user)) }); };
  const confirmDelete = (l: Listing) => { if (window.confirm(`Delete “${l.title}”? Messages about it are deleted too. This can't be undone.`)) deleteListing.mutate(l); };
  const isOwner = !!open && open.seller_id === userId;

  return (
    <main className="min-h-screen bg-background">
      <PageHeader title="Used Solar Equipment Marketplace" backTo="/austin-at-a-glance" backLabel="Back to Austin at a Glance" contentClassName="max-w-7xl mx-auto px-4"
        subtitle="Buy, sell or give away panels, inverters, batteries and hardware around Austin. Anyone can browse; sign in to post an item or message a seller privately."
        action={<AccountAuthButton user={user} loading={!authReady} onSignIn={signIn} signInLabel="Sign in to post or message" />} />

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 lg:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Marketplace view" className="flex flex-wrap items-center gap-1">
            <Button variant={view === "browse" ? "default" : "outline"} aria-pressed={view === "browse"} onClick={() => setParam("view", "")}>Browse</Button>
            {userId && <>
              <Button variant={view === "mine" ? "default" : "outline"} aria-pressed={view === "mine"} onClick={() => setParam("view", "mine")}>My listings</Button>
              <Button variant={view === "messages" ? "default" : "outline"} aria-pressed={view === "messages"} onClick={() => setParam("view", "messages")}>Messages{received.length > 0 && <Badge variant="secondary" className="ml-2">{received.length}</Badge>}</Button>
            </>}
          </div>
          <Button onClick={startPost}><Plus className="mr-2 h-4 w-4" />List an item</Button>
        </div>

        {view === "browse" && <>
          <div className="flex flex-wrap items-center gap-3">
            <SearchField value={filters.q} onChange={(v) => setParam("q", v)} placeholder="Search equipment or area" className="w-full sm:w-72" />
            <Select value={filters.category || "all"} onValueChange={(v) => setParam("category", v === "all" ? "" : v)}>
              <SelectTrigger className="w-48" aria-label="Category"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All categories</SelectItem>{Object.entries(CATEGORIES).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={filters.condition || "all"} onValueChange={(v) => setParam("condition", v === "all" ? "" : v)}>
              <SelectTrigger className="w-48" aria-label="Condition"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">Any condition</SelectItem>{Object.entries(CONDITIONS).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={filters.sort} onValueChange={(v) => setParam("sort", v === "newest" ? "" : v)}>
              <SelectTrigger className="w-48" aria-label="Sort"><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(SORTS).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
            </Select>
            <label className="flex items-center gap-2 text-sm"><Checkbox checked={filters.showSold} onCheckedChange={(c) => setParam("sold", c === true ? "1" : "")} />Show sold items</label>
          </div>
          {browse.isPending ? <p role="status" className="py-10 text-center text-muted-foreground">Loading listings…</p>
            : browse.isError ? <p role="alert" className="py-10 text-center text-destructive">Listings couldn't load right now. Please refresh to try again.</p>
            : listings.length === 0 ? (
              <div className="rounded-lg border border-dashed p-10 text-center">
                <p className="font-medium">{filters.q || filters.category || filters.condition ? "No listings match your search." : "No equipment is listed yet."}</p>
                <p className="mt-1 text-sm text-muted-foreground">Have panels, an inverter or hardware you no longer need? Be the first to post.</p>
                <Button className="mt-4" onClick={startPost}><Plus className="mr-2 h-4 w-4" />List an item</Button>
              </div>
            ) : <>
              <Grid listings={listings} onOpen={openListing} />
              {browse.hasNextPage && <div className="text-center"><Button variant="outline" disabled={browse.isFetchingNextPage} onClick={() => void browse.fetchNextPage()}>{browse.isFetchingNextPage ? "Loading…" : "Show more"}</Button></div>}
            </>}
          <p className="text-xs text-muted-foreground">Listings are posted by community members. Austin Clean Energy doesn't inspect, test or guarantee any item, and isn't a party to any sale. Used electrical equipment should be checked by a licensed installer before use.</p>
        </>}

        {view === "mine" && (mine.isPending ? <p role="status" className="py-10 text-center text-muted-foreground">Loading your listings…</p>
          : mine.isError ? <p role="alert" className="py-10 text-center text-destructive">Your listings couldn't load. Please refresh to try again.</p>
          : mine.data.length === 0 ? <p className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">You haven't listed anything yet.</p>
          : <Grid listings={mine.data} onOpen={openListing} />)}

        {view === "messages" && (inquiries.isPending ? <p role="status" className="py-10 text-center text-muted-foreground">Loading messages…</p>
          : inquiries.isError ? <p role="alert" className="py-10 text-center text-destructive">Messages couldn't load. Please refresh to try again.</p>
          : <div className="grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="mk-received"><h2 id="mk-received" className="mb-3 text-xl font-semibold">About my listings ({received.length})</h2>
              {received.length ? <ul className="space-y-3">{received.map((i) => <MessageCard key={i.id} item={i} mine={false} onOpen={openListing} onDelete={() => deleteMessage.mutate(i.id)} />)}</ul> : <p className="text-sm text-muted-foreground">No one has messaged you yet.</p>}
            </section>
            <section aria-labelledby="mk-sent"><h2 id="mk-sent" className="mb-3 text-xl font-semibold">Sent by me ({sent.length})</h2>
              {sent.length ? <ul className="space-y-3">{sent.map((i) => <MessageCard key={i.id} item={i} mine onOpen={openListing} onDelete={() => deleteMessage.mutate(i.id)} />)}</ul> : <p className="text-sm text-muted-foreground">You haven't messaged any sellers yet.</p>}
            </section>
          </div>)}
      </div>

      <Dialog open={!!openId && !formState} onOpenChange={(o) => { if (!o) setParam("listing", ""); }}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          {detail.isPending ? <DialogHeader><DialogTitle>Loading…</DialogTitle><DialogDescription>Fetching this listing.</DialogDescription></DialogHeader>
            : !open ? <DialogHeader><DialogTitle>Listing not found</DialogTitle><DialogDescription>This item may have been removed by the seller.</DialogDescription></DialogHeader>
            : <>
              <DialogHeader>
                <DialogTitle className="pr-6 text-2xl">{open.title}</DialogTitle>
                <DialogDescription>{CATEGORIES[open.category]} · {CONDITIONS[open.condition]}{open.area && ` · ${open.area}`} · Posted {postedOn(open.created_at)} by {open.seller_name}</DialogDescription>
              </DialogHeader>
              <div className="flex items-center gap-3"><p className="text-3xl font-bold">{formatPrice(open.price)}</p><StatusBadge status={open.status} /></div>
              {open.photos.length > 0 && (
                <div className="space-y-2">
                  <div className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg bg-muted">
                    {detailUrls[open.photos[photoIndex] ?? open.photos[0]] && <img src={detailUrls[open.photos[photoIndex] ?? open.photos[0]]} alt={`${open.title} — photo ${photoIndex + 1} of ${open.photos.length}`} className="max-h-full max-w-full object-contain" />}
                  </div>
                  {open.photos.length > 1 && <div className="flex flex-wrap gap-2">{open.photos.map((p, i) => (
                    <button key={p} type="button" onClick={() => setPhotoIndex(i)} aria-label={`Show photo ${i + 1}`} aria-pressed={i === photoIndex} className={`h-16 w-16 overflow-hidden rounded-md border-2 bg-muted ${i === photoIndex ? "border-primary" : "border-transparent"}`}>
                      {detailUrls[p] && <img src={detailUrls[p]} alt="" className="h-full w-full object-cover" />}
                    </button>))}</div>}
                </div>
              )}
              {open.description && <p className="whitespace-pre-wrap text-sm leading-relaxed">{open.description}</p>}
              <div className="border-t pt-4">
                {isOwner ? (
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-sm text-muted-foreground">This is your listing.</span>
                    <Select value={open.status} onValueChange={(v) => setStatus.mutate({ id: open.id, status: v as ListingStatus })}>
                      <SelectTrigger className="w-40" aria-label="Listing status"><SelectValue /></SelectTrigger>
                      <SelectContent>{Object.entries(STATUSES).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
                    </Select>
                    <Button variant="outline" onClick={() => setFormState({ listing: open, initial: listingToForm(open) })}><Pencil className="mr-2 h-4 w-4" />Edit</Button>
                    <Button variant="outline" onClick={() => confirmDelete(open)}><Trash2 className="mr-2 h-4 w-4" />Delete</Button>
                  </div>
                ) : open.status === "sold" ? <p className="text-sm text-muted-foreground">This item has been sold.</p>
                  : !user ? (
                    <div className="space-y-2">
                      <p className="text-sm">Sign in to message {open.seller_name} privately. You can also ask for help installing it — {INSTALL_NOTICE.charAt(0).toLowerCase() + INSTALL_NOTICE.slice(1)}</p>
                      <Button onClick={() => void signIn()}><LogIn className="mr-2 h-4 w-4" />Sign in to contact the seller</Button>
                    </div>
                  ) : canContact(open, userId) && <ContactSellerForm key={open.id} listing={open} userId={user.id} defaultName={displayName(user)} defaultEmail={user.email ?? ""} />}
              </div>
            </>}
        </DialogContent>
      </Dialog>

      <Dialog open={!!formState} onOpenChange={(o) => { if (!o) setFormState(null); }}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{formState?.listing ? "Edit listing" : "List solar equipment"}</DialogTitle>
            <DialogDescription>Describe the item, add photos and set a price. Buyers contact you through a private message.</DialogDescription>
          </DialogHeader>
          {formState && userId && <ListingForm userId={userId} initial={formState.initial} editing={!!formState.listing} saving={save.isPending} onCancel={() => setFormState(null)} onSubmit={(values, removed) => save.mutate({ values, removed })} />}
        </DialogContent>
      </Dialog>
    </main>
  );
}
