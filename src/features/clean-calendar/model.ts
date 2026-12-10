import { addMonths, differenceInCalendarDays, eachDayOfInterval, endOfDay, endOfMonth, endOfWeek, format, startOfDay, startOfMonth, startOfWeek } from "date-fns";

export const CALENDAR_CATEGORIES = ["Council & Commissions", "Community", "Deadline", "Workshop", "Campaign", "Other"] as const;
export type CalendarCategory = (typeof CALENDAR_CATEGORIES)[number];
export type CalendarView = "month" | "week" | "gantt";
export const GANTT_MONTHS = 3;

/** Colors come from the site's shared tokens so light and dark themes both work. */
export const CATEGORY_COLOR: Record<CalendarCategory, string> = {
  "Council & Commissions": "hsl(var(--gantt-3))",
  Community: "hsl(var(--gantt-1))",
  Deadline: "hsl(var(--gantt-5))",
  Workshop: "hsl(var(--gantt-2))",
  Campaign: "hsl(var(--gantt-4))",
  Other: "hsl(var(--muted-foreground))",
};

export type CalendarEvent = {
  id: string;
  author_id: string;
  author_name: string;
  title: string;
  description: string;
  category: CalendarCategory;
  location: string;
  link: string;
  starts_at: string;
  ends_at: string;
  all_day: boolean;
};

export type EventFormValues = {
  title: string;
  description: string;
  category: CalendarCategory;
  location: string;
  link: string;
  startDate: string; // yyyy-MM-dd, local
  startTime: string; // HH:mm, local
  endDate: string;
  endTime: string;
  allDay: boolean;
};

export function eventFromRow(row: Record<string, unknown>): CalendarEvent {
  const category = CALENDAR_CATEGORIES.includes(row.category as CalendarCategory) ? (row.category as CalendarCategory) : "Other";
  return {
    id: String(row.id), author_id: String(row.author_id), author_name: String(row.author_name ?? "Neighbor"),
    title: String(row.title ?? ""), description: String(row.description ?? ""), category,
    location: String(row.location ?? ""), link: String(row.link ?? ""),
    starts_at: String(row.starts_at), ends_at: String(row.ends_at), all_day: Boolean(row.all_day),
  };
}

function localDate(date: string, time: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
}

/** Returns a message for the first problem with the form, or null when it can be saved. */
export function validateEventForm(v: EventFormValues): string | null {
  const title = v.title.trim();
  if (title.length < 3 || title.length > 140) return "Give the event a title of 3 to 140 characters.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.startDate)) return "Choose a start date.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.endDate)) return "Choose an end date.";
  if (!v.allDay && (!/^\d{2}:\d{2}$/.test(v.startTime) || !/^\d{2}:\d{2}$/.test(v.endTime))) return "Choose a start and end time, or mark the event as all day.";
  const { start, end } = eventTimes(v);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return "Check the event dates.";
  if (end < start) return "The event can't end before it starts.";
  if (v.description.trim().length > 2000) return "Keep the description under 2,000 characters.";
  if (v.location.trim().length > 200) return "Keep the location under 200 characters.";
  const link = v.link.trim();
  if (link && (!/^https?:\/\/\S+$/i.test(link) || link.length > 500)) return "The link must be a web address starting with http:// or https://.";
  if (!CALENDAR_CATEGORIES.includes(v.category)) return "Choose a category.";
  return null;
}

/** All-day events cover whole local days; timed events use the times entered. */
export function eventTimes(v: Pick<EventFormValues, "startDate" | "startTime" | "endDate" | "endTime" | "allDay">): { start: Date; end: Date } {
  if (v.allDay) return { start: startOfDay(localDate(v.startDate, "00:00")), end: endOfDay(localDate(v.endDate, "00:00")) };
  return { start: localDate(v.startDate, v.startTime), end: localDate(v.endDate, v.endTime) };
}

export function formValuesFromEvent(event: CalendarEvent): EventFormValues {
  const start = new Date(event.starts_at), end = new Date(event.ends_at);
  return {
    title: event.title, description: event.description, category: event.category, location: event.location, link: event.link,
    startDate: format(start, "yyyy-MM-dd"), startTime: format(start, "HH:mm"),
    endDate: format(end, "yyyy-MM-dd"), endTime: format(end, "HH:mm"), allDay: event.all_day,
  };
}

export function blankFormValues(day: Date): EventFormValues {
  const date = format(day, "yyyy-MM-dd");
  return { title: "", description: "", category: "Community", location: "", link: "", startDate: date, startTime: "18:00", endDate: date, endTime: "19:00", allDay: false };
}

export function monthGridDays(anchor: Date): Date[] {
  return eachDayOfInterval({ start: startOfWeek(startOfMonth(anchor)), end: endOfWeek(endOfMonth(anchor)) });
}
export function weekDays(anchor: Date): Date[] {
  return eachDayOfInterval({ start: startOfWeek(anchor), end: endOfWeek(anchor) });
}

/** The span of time a view shows; the Gantt covers the anchor month and the two after it. */
export function viewRange(view: CalendarView, anchor: Date): { start: Date; end: Date } {
  if (view === "week") return { start: startOfWeek(anchor), end: endOfWeek(anchor) };
  if (view === "gantt") return { start: startOfMonth(anchor), end: endOfMonth(addMonths(anchor, GANTT_MONTHS - 1)) };
  return { start: startOfWeek(startOfMonth(anchor)), end: endOfWeek(endOfMonth(anchor)) };
}

export function eventOverlaps(event: CalendarEvent, start: Date, end: Date): boolean {
  return new Date(event.starts_at) <= end && new Date(event.ends_at) >= start;
}
function byStart(a: CalendarEvent, b: CalendarEvent) {
  return a.starts_at.localeCompare(b.starts_at) || a.title.localeCompare(b.title);
}
export function eventsInRange(events: CalendarEvent[], start: Date, end: Date): CalendarEvent[] {
  return events.filter((e) => eventOverlaps(e, start, end)).sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime() || byStart(a, b));
}
export function eventsOnDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  return eventsInRange(events, startOfDay(day), endOfDay(day));
}

export function filterEvents(events: CalendarEvent[], query: string, category: CalendarCategory | ""): CalendarEvent[] {
  const q = query.trim().toLowerCase();
  return events.filter((e) => (!category || e.category === category) && (!q || [e.title, e.description, e.location, e.author_name, e.category].some((t) => t.toLowerCase().includes(q))));
}

/** Position of an event's bar inside the Gantt window, as percentages, clipped to the window. */
export function ganttBar(event: CalendarEvent, start: Date, end: Date): { leftPct: number; widthPct: number } | null {
  if (!eventOverlaps(event, start, end)) return null;
  const totalDays = differenceInCalendarDays(end, start) + 1;
  const first = Math.max(0, differenceInCalendarDays(new Date(event.starts_at), start));
  const last = Math.min(totalDays - 1, differenceInCalendarDays(new Date(event.ends_at), start));
  return { leftPct: (first / totalDays) * 100, widthPct: ((last - first + 1) / totalDays) * 100 };
}

export function formatEventWhen(event: CalendarEvent): string {
  const start = new Date(event.starts_at), end = new Date(event.ends_at);
  const sameDay = differenceInCalendarDays(end, start) === 0;
  if (event.all_day) return sameDay ? `${format(start, "EEE, MMM d, yyyy")} · All day` : `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
  // A timed event with no published end time is stored with end = start; show the start only.
  if (end.getTime() === start.getTime()) return `${format(start, "EEE, MMM d, yyyy")} · Starts ${format(start, "h:mm a")}`;
  if (sameDay) return `${format(start, "EEE, MMM d, yyyy")} · ${format(start, "h:mm a")} – ${format(end, "h:mm a")}`;
  return `${format(start, "MMM d, h:mm a")} – ${format(end, "MMM d, yyyy, h:mm a")}`;
}
