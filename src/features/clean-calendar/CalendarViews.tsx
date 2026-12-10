import { eachMonthOfInterval, eachWeekOfInterval, differenceInCalendarDays, endOfMonth, format, isSameDay, isSameMonth, isToday } from "date-fns";
import { CATEGORY_COLOR, eventsInRange, eventsOnDay, ganttBar, monthGridDays, viewRange, weekDays, type CalendarEvent } from "./model";

type ViewProps = { anchor: Date; events: CalendarEvent[]; onOpen: (event: CalendarEvent) => void };

function timeLabel(event: CalendarEvent, day: Date) {
  const start = new Date(event.starts_at);
  return event.all_day || !isSameDay(start, day) ? "All day" : format(start, "h:mm a");
}

function EventChip({ event, day, onOpen }: { event: CalendarEvent; day: Date; onOpen: (e: CalendarEvent) => void }) {
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(event); }} title={event.title}
      className="flex w-full items-center gap-1.5 rounded px-1.5 py-0.5 text-left text-xs hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CATEGORY_COLOR[event.category] }} />
      <span className="truncate"><span className="text-muted-foreground">{timeLabel(event, day) === "All day" ? "" : `${format(new Date(event.starts_at), "h:mma").toLowerCase()} `}</span>{event.title}</span>
    </button>
  );
}

function EventCard({ event, day, onOpen }: { event: CalendarEvent; day: Date; onOpen: (e: CalendarEvent) => void }) {
  return (
    <button type="button" onClick={() => onOpen(event)}
      className="w-full rounded-md border bg-card p-2 text-left shadow-sm transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      style={{ borderLeft: `4px solid ${CATEGORY_COLOR[event.category]}` }}>
      <p className="text-xs text-muted-foreground">{timeLabel(event, day)}</p>
      <p className="text-sm font-medium leading-snug [overflow-wrap:anywhere]">{event.title}</p>
      {event.location && <p className="mt-0.5 truncate text-xs text-muted-foreground">{event.location}</p>}
    </button>
  );
}

export function MonthView({ anchor, events, onOpen, selectedDay, onSelectDay }: ViewProps & { selectedDay: Date; onSelectDay: (day: Date) => void }) {
  const days = monthGridDays(anchor);
  const selectedEvents = eventsOnDay(events, selectedDay);
  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border bg-card">
        <div className="grid grid-cols-7 border-b bg-muted/40 text-center text-xs font-semibold text-muted-foreground">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <div key={d} className="py-2">{d}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const dayEvents = eventsOnDay(events, day);
            const selected = isSameDay(day, selectedDay);
            return (
              <div key={day.toISOString()} role="button" tabIndex={0} aria-pressed={selected}
                aria-label={`${format(day, "EEEE, MMMM d")}, ${dayEvents.length} event${dayEvents.length === 1 ? "" : "s"}`}
                onClick={() => onSelectDay(day)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelectDay(day); } }}
                className={`min-h-[56px] cursor-pointer border-b border-r p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:min-h-[104px] ${isSameMonth(day, anchor) ? "" : "bg-muted/30 text-muted-foreground"} ${selected ? "bg-primary/5 ring-2 ring-inset ring-primary/50" : ""}`}>
                <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${isToday(day) ? "bg-primary text-primary-foreground" : ""}`}>{format(day, "d")}</span>
                <div className="mt-1 hidden space-y-0.5 sm:block">
                  {dayEvents.slice(0, 3).map((event) => <EventChip key={event.id} event={event} day={day} onOpen={onOpen} />)}
                  {dayEvents.length > 3 && <p className="px-1.5 text-xs text-muted-foreground">+{dayEvents.length - 3} more</p>}
                </div>
                <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                  {dayEvents.slice(0, 4).map((event) => <span key={event.id} className="h-1.5 w-1.5 rounded-full" style={{ background: CATEGORY_COLOR[event.category] }} />)}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <section aria-live="polite">
        <h2 className="text-base font-semibold">{format(selectedDay, "EEEE, MMMM d")}</h2>
        {selectedEvents.length === 0
          ? <p className="mt-2 text-sm text-muted-foreground">No events on this day.</p>
          : <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{selectedEvents.map((event) => <EventCard key={event.id} event={event} day={selectedDay} onOpen={onOpen} />)}</div>}
      </section>
    </div>
  );
}

export function WeekView({ anchor, events, onOpen }: ViewProps) {
  return (
    <div className="grid gap-3 md:grid-cols-7 md:gap-0 md:overflow-hidden md:rounded-xl md:border md:bg-card">
      {weekDays(anchor).map((day) => {
        const dayEvents = eventsOnDay(events, day);
        return (
          <section key={day.toISOString()} className="min-w-0 rounded-xl border bg-card md:min-h-[360px] md:rounded-none md:border-0 md:border-r md:last:border-r-0">
            <h2 className={`flex items-baseline gap-2 border-b px-3 py-2 text-sm font-semibold md:flex-col md:items-center md:gap-0 ${isToday(day) ? "bg-primary/10 text-primary" : "bg-muted/40"}`}>
              <span>{format(day, "EEE")}</span>
              <span className="md:text-lg">{format(day, "MMM d")}</span>
            </h2>
            <div className="space-y-2 p-2">
              {dayEvents.length === 0
                ? <p className="px-1 py-1 text-xs text-muted-foreground">No events</p>
                : dayEvents.map((event) => <EventCard key={event.id} event={event} day={day} onOpen={onOpen} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function GanttView({ anchor, events, onOpen }: ViewProps) {
  const { start, end } = viewRange("gantt", anchor);
  const totalDays = differenceInCalendarDays(end, start) + 1;
  const pct = (date: Date) => (differenceInCalendarDays(date, start) / totalDays) * 100;
  const months = eachMonthOfInterval({ start, end });
  const weeks = eachWeekOfInterval({ start, end }).filter((w) => w >= start);
  const rows = eventsInRange(events, start, end);
  const today = new Date();
  const showToday = today >= start && today <= end;

  if (rows.length === 0) return <p className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">No events between {format(start, "MMMM d")} and {format(end, "MMMM d, yyyy")}.</p>;

  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <div className="min-w-[760px]">
        <div className="flex border-b bg-muted/40 text-xs font-semibold text-muted-foreground">
          <div className="sticky left-0 z-10 w-36 shrink-0 border-r bg-muted px-3 py-2 sm:w-56">Event</div>
          <div className="relative h-8 flex-1">
            {months.map((m) => (
              <div key={m.toISOString()} className="absolute inset-y-0 flex items-center border-l px-2"
                style={{ left: `${pct(m)}%`, width: `${((differenceInCalendarDays(endOfMonth(m), m) + 1) / totalDays) * 100}%` }}>{format(m, "MMMM yyyy")}</div>
            ))}
          </div>
        </div>
        {rows.map((event) => {
          const bar = ganttBar(event, start, end);
          if (!bar) return null;
          return (
            <div key={event.id} className="flex border-b last:border-b-0">
              <button type="button" onClick={() => onOpen(event)} title={event.title}
                className="sticky left-0 z-10 w-36 shrink-0 truncate border-r bg-card px-3 py-2 text-left text-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:w-56">{event.title}</button>
              <div className="relative h-10 flex-1">
                {weeks.map((w) => <div key={w.toISOString()} className="absolute inset-y-0 border-l border-border/60" style={{ left: `${pct(w)}%` }} />)}
                {showToday && <div className="absolute inset-y-0 w-0.5 bg-destructive/70" style={{ left: `${pct(today) + 50 / totalDays}%` }} aria-hidden />}
                <button type="button" onClick={() => onOpen(event)}
                  aria-label={`${event.title}, ${format(new Date(event.starts_at), "MMM d")} to ${format(new Date(event.ends_at), "MMM d")}`}
                  className="absolute top-2 h-6 min-w-[8px] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                  style={{ left: `${bar.leftPct}%`, width: `${bar.widthPct}%`, background: CATEGORY_COLOR[event.category] }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
