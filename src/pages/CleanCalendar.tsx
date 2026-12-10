import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { addMonths, addWeeks, format, startOfDay } from "date-fns";
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, LogIn, LogOut, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useSeo } from "@/hooks/use-seo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SearchField } from "@/components/ui/search-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EventForm } from "@/features/clean-calendar/EventForm";
import { GanttView, MonthView, WeekView } from "@/features/clean-calendar/CalendarViews";
import { CALENDAR_CATEGORIES, CATEGORY_COLOR, GANTT_MONTHS, blankFormValues, eventFromRow, eventTimes, filterEvents, formValuesFromEvent, formatEventWhen, viewRange, type CalendarCategory, type CalendarEvent, type CalendarView, type EventFormValues } from "@/features/clean-calendar/model";

export const CLEAN_CALENDAR_PATH = "/austin-clean-energy-calendar";

function defaultDisplayName(user: User): string {
  const metadataName = user.user_metadata?.full_name || user.user_metadata?.name;
  const candidate = String(metadataName || user.email?.split("@")[0] || "Neighbor").trim();
  return candidate.length >= 2 ? candidate.slice(0, 80) : "Neighbor";
}

const headerButton = "border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground";

export default function CleanCalendar() {
  useSeo({
    title: "Clean Calendar — Austin Clean Energy Events",
    description: "Austin clean energy meetings, deadlines, workshops and campaigns in week, month and Gantt timeline views. Sign in to add an event.",
  });

  const [user, setUser] = useState<User | null>(null);
  const [view, setView] = useState<CalendarView>("month");
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(new Date()));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CalendarCategory | "">("");
  const [openEvent, setOpenEvent] = useState<CalendarEvent | null>(null);
  const [formState, setFormState] = useState<{ event: CalendarEvent | null; initial: EventFormValues } | null>(null);
  const [saving, setSaving] = useState(false);
  const userId = user?.id ?? null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => { if (!userId) setFormState(null); }, [userId]);

  const range = useMemo(() => viewRange(view, anchor), [view, anchor]);
  const rangeStart = range.start.toISOString(), rangeEnd = range.end.toISOString();

  const loadSeq = useRef(0);
  const loadEvents = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoadError(null);
    const { data, error } = await supabase.from("clean_calendar_events").select("*")
      .lte("starts_at", rangeEnd).gte("ends_at", rangeStart).order("starts_at", { ascending: true }).limit(1000);
    if (seq !== loadSeq.current) return; // a newer month/week was requested; drop this stale answer
    if (error) setLoadError("The calendar couldn't load right now. Please refresh to try again.");
    else setEvents((data ?? []).map((row) => eventFromRow(row as Record<string, unknown>)));
    setLoading(false);
  }, [rangeStart, rangeEnd]);
  useEffect(() => { void loadEvents(); }, [loadEvents]);

  const signIn = useCallback(async () => {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: `${window.location.origin}${CLEAN_CALENDAR_PATH}` });
    if (result.error) toast.error("Unable to sign in with Google right now");
  }, []);

  const startAdd = () => {
    if (!userId) return void signIn();
    setFormState({ event: null, initial: blankFormValues(view === "month" ? selectedDay : anchor) });
  };

  const saveEvent = async (values: EventFormValues, displayName: string) => {
    if (!userId || !formState) return;
    const { start, end } = eventTimes(values);
    const payload = {
      title: values.title.trim(), description: values.description.trim(), category: values.category,
      location: values.location.trim(), link: values.link.trim(), all_day: values.allDay,
      starts_at: start.toISOString(), ends_at: end.toISOString(), author_name: displayName,
    };
    setSaving(true);
    const { error } = formState.event
      ? await supabase.from("clean_calendar_events").update(payload).eq("id", formState.event.id)
      : await supabase.from("clean_calendar_events").insert({ ...payload, author_id: userId });
    setSaving(false);
    if (error) return void toast.error("The event couldn't be saved. Check the details and try again.");
    toast.success(formState.event ? "Event updated" : "Event added to the calendar");
    setFormState(null);
    setAnchor(startOfDay(start));
    setSelectedDay(startOfDay(start));
    void loadEvents();
  };

  const deleteEvent = async (event: CalendarEvent) => {
    if (!window.confirm(`Delete “${event.title}”? This can't be undone.`)) return;
    const { error } = await supabase.from("clean_calendar_events").delete().eq("id", event.id);
    if (error) return void toast.error("The event couldn't be deleted.");
    toast.success("Event deleted");
    setOpenEvent(null);
    void loadEvents();
  };

  const step = (dir: 1 | -1) => setAnchor((a) => (view === "week" ? addWeeks(a, dir) : addMonths(a, dir)));
  const goToday = () => { const t = startOfDay(new Date()); setAnchor(t); setSelectedDay(t); };
  const visible = useMemo(() => filterEvents(events, query, category), [events, query, category]);
  const heading = view === "month" ? format(anchor, "MMMM yyyy")
    : view === "week" ? `${format(range.start, "MMM d")} – ${format(range.end, "MMM d, yyyy")}`
    : `${format(range.start, "MMM yyyy")} – ${format(range.end, "MMM yyyy")}`;

  return (
    <main className="min-h-screen bg-background">
      <header className="border-b bg-primary text-primary-foreground">
        <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button asChild variant="ghost" className="-ml-3 text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground">
              <Link to="/austin-at-a-glance"><ArrowLeft className="mr-2 h-4 w-4" />Austin at a Glance</Link>
            </Button>
            {user ? (
              <div className="flex items-center gap-2">
                <span className="hidden text-sm text-primary-foreground/80 sm:inline">Signed in as {defaultDisplayName(user)}</span>
                <Button variant="outline" size="sm" className={headerButton} onClick={() => void supabase.auth.signOut()}><LogOut className="mr-2 h-4 w-4" />Sign out</Button>
              </div>
            ) : <Button variant="outline" size="sm" className={headerButton} onClick={() => void signIn()}><LogIn className="mr-2 h-4 w-4" />Sign in to add events</Button>}
          </div>
          <div className="mt-8 max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/70">Austin clean energy events</p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Clean Calendar</h1>
            <p className="mt-4 text-lg leading-relaxed text-primary-foreground/85">Meetings, deadlines, workshops and campaigns in one place. Anyone can browse; sign in to add an event.</p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <div className="flex flex-wrap items-center gap-3">
          <div role="group" aria-label="Calendar view" className="flex items-center gap-1">
            {(["week", "month", "gantt"] as const).map((v) => (
              <Button key={v} variant={view === v ? "default" : "outline"} aria-pressed={view === v} onClick={() => setView(v)}>{v === "week" ? "Week" : v === "month" ? "Month" : "Gantt"}</Button>
            ))}
          </div>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="icon" onClick={() => step(-1)} aria-label={view === "week" ? "Previous week" : "Previous month"}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="outline" onClick={goToday}>Today</Button>
            <Button variant="outline" size="icon" onClick={() => step(1)} aria-label={view === "week" ? "Next week" : "Next month"}><ChevronRight className="h-4 w-4" /></Button>
          </div>
          <p className="text-lg font-semibold" aria-live="polite">{heading}</p>
          <Button className="ml-auto" onClick={startAdd}><Plus className="mr-2 h-4 w-4" />{userId ? "Add event" : "Sign in to add an event"}</Button>
        </div>

        <div className="flex flex-col gap-3 rounded-xl border bg-card p-3 sm:flex-row sm:items-center">
          <SearchField value={query} onChange={setQuery} placeholder="Search events" label="Search events" className="min-w-0 flex-1" />
          <Select value={category || "all"} onValueChange={(v) => setCategory(v === "all" ? "" : (v as CalendarCategory))}>
            <SelectTrigger className="sm:w-60" aria-label="Filter by category"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All categories</SelectItem>{CALENDAR_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </div>

        {loadError ? <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/5 p-6 text-sm">{loadError}</p>
          : loading ? <p className="p-8 text-center text-sm text-muted-foreground">Loading events…</p>
          : view === "month" ? <MonthView anchor={anchor} events={visible} onOpen={setOpenEvent} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
          : view === "week" ? <WeekView anchor={anchor} events={visible} onOpen={setOpenEvent} />
          : <GanttView anchor={anchor} events={visible} onOpen={setOpenEvent} />}

        {view === "gantt" && !loading && !loadError && <p className="text-xs text-muted-foreground">The timeline shows {GANTT_MONTHS} months at a time; the red line marks today. Scroll sideways on small screens.</p>}

        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Category colors">
          {CALENDAR_CATEGORIES.map((c) => <li key={c} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORY_COLOR[c] }} />{c}</li>)}
        </ul>
        <p className="text-xs leading-relaxed text-muted-foreground">Events are posted by community members and are not verified by this site. Times are shown in your device's time zone. Confirm details with the organizer before attending.</p>
      </div>

      <Dialog open={!!openEvent} onOpenChange={(o) => !o && setOpenEvent(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          {openEvent && (
            <>
              <DialogHeader>
                <Badge variant="outline" className="w-fit gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_COLOR[openEvent.category] }} />{openEvent.category}</Badge>
                <DialogTitle className="text-left [overflow-wrap:anywhere]">{openEvent.title}</DialogTitle>
                <DialogDescription className="text-left">{formatEventWhen(openEvent)}</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                {openEvent.location && <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />{openEvent.location}</p>}
                {openEvent.description && <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">{openEvent.description}</p>}
                {openEvent.link && <a href={openEvent.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline [overflow-wrap:anywhere]"><ExternalLink className="h-4 w-4 shrink-0" />Event link</a>}
                <p className="text-xs text-muted-foreground">Posted by {openEvent.author_name}</p>
              </div>
              {userId === openEvent.author_id && (
                <div className="flex justify-end gap-2 border-t pt-4">
                  <Button variant="outline" size="sm" onClick={() => { setFormState({ event: openEvent, initial: formValuesFromEvent(openEvent) }); setOpenEvent(null); }}><Pencil className="mr-2 h-4 w-4" />Edit</Button>
                  <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => void deleteEvent(openEvent)}><Trash2 className="mr-2 h-4 w-4" />Delete</Button>
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!formState} onOpenChange={(o) => !o && setFormState(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{formState?.event ? "Edit event" : "Add an event"}</DialogTitle>
            <DialogDescription>Events appear publicly on the calendar as soon as you save.</DialogDescription>
          </DialogHeader>
          {formState && user && (
            <EventForm key={formState.event?.id ?? "new"} initial={formState.initial} displayName={formState.event?.author_name ?? defaultDisplayName(user)}
              saving={saving} submitLabel={formState.event ? "Save changes" : "Add event"} onSubmit={(v, n) => void saveEvent(v, n)} onCancel={() => setFormState(null)} />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
