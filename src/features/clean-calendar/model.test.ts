import { test } from "node:test";
import assert from "node:assert/strict";
import { blankFormValues, eventTimes, eventsInRange, eventsOnDay, filterEvents, ganttBar, monthGridDays, validateEventForm, viewRange, weekDays, type CalendarEvent } from "./model.ts";

function ev(patch: Partial<CalendarEvent>): CalendarEvent {
  return { id: "1", author_id: "a", author_name: "Neighbor", title: "Council meeting", description: "", category: "Community", location: "", link: "", starts_at: new Date(2027, 0, 14, 10).toISOString(), ends_at: new Date(2027, 0, 14, 12).toISOString(), all_day: false, ...patch };
}

test("month view shows whole weeks that cover the month", () => {
  const days = monthGridDays(new Date(2027, 0, 15));
  assert.equal(days.length % 7, 0);
  assert.equal(days[0].getDay(), 0);
  assert.ok(days[0] <= new Date(2027, 0, 1) && days[days.length - 1] >= new Date(2027, 0, 31));
});

test("week view shows the seven days of the anchor's week", () => {
  const days = weekDays(new Date(2027, 0, 14));
  assert.equal(days.length, 7);
  assert.equal(days[0].getDate(), 10);
  assert.equal(days[6].getDate(), 16);
});

test("gantt view covers three whole months from the anchor month", () => {
  const { start, end } = viewRange("gantt", new Date(2027, 0, 20));
  assert.equal(start.getTime(), new Date(2027, 0, 1).getTime());
  assert.equal(end.getMonth(), 2);
  assert.equal(end.getDate(), 31);
});

test("a multi-day event appears on every day it spans and no others", () => {
  const e = ev({ starts_at: new Date(2027, 0, 14, 9).toISOString(), ends_at: new Date(2027, 0, 16, 17).toISOString() });
  for (const d of [14, 15, 16]) assert.equal(eventsOnDay([e], new Date(2027, 0, d)).length, 1);
  assert.equal(eventsOnDay([e], new Date(2027, 0, 13)).length, 0);
  assert.equal(eventsOnDay([e], new Date(2027, 0, 17)).length, 0);
});

test("events in a range are ordered by start time", () => {
  const late = ev({ id: "late", starts_at: new Date(2027, 0, 14, 15).toISOString(), ends_at: new Date(2027, 0, 14, 16).toISOString() });
  const early = ev({ id: "early" });
  assert.deepEqual(eventsInRange([late, early], new Date(2027, 0, 1), new Date(2027, 0, 31)).map((e) => e.id), ["early", "late"]);
});

test("search and category filters narrow the list", () => {
  const a = ev({ id: "a", title: "Solar workshop", category: "Workshop", location: "Central Library" });
  const b = ev({ id: "b", title: "Budget hearing", category: "Council & Commissions" });
  assert.deepEqual(filterEvents([a, b], "library", "").map((e) => e.id), ["a"]);
  assert.deepEqual(filterEvents([a, b], "", "Council & Commissions").map((e) => e.id), ["b"]);
  assert.equal(filterEvents([a, b], "solar", "Council & Commissions").length, 0);
});

test("gantt bars are placed by day and clipped to the window", () => {
  const start = new Date(2027, 0, 1), end = new Date(2027, 0, 10, 23, 59);
  const inside = ganttBar(ev({ starts_at: new Date(2027, 0, 3, 9).toISOString(), ends_at: new Date(2027, 0, 4, 17).toISOString() }), start, end);
  assert.deepEqual(inside, { leftPct: 20, widthPct: 20 });
  const clipped = ganttBar(ev({ starts_at: new Date(2026, 11, 20).toISOString(), ends_at: new Date(2027, 0, 2, 12).toISOString() }), start, end);
  assert.deepEqual(clipped, { leftPct: 0, widthPct: 20 });
  assert.equal(ganttBar(ev({ starts_at: new Date(2027, 1, 1).toISOString(), ends_at: new Date(2027, 1, 2).toISOString() }), start, end), null);
});

test("an event cannot end before it starts and needs a real title and link", () => {
  const base = { ...blankFormValues(new Date(2027, 0, 14)), title: "Town hall" };
  assert.equal(validateEventForm(base), null);
  assert.match(validateEventForm({ ...base, endTime: "17:00" }) ?? "", /end before/);
  assert.match(validateEventForm({ ...base, title: "x" }) ?? "", /title/);
  assert.match(validateEventForm({ ...base, link: "javascript:alert(1)" }) ?? "", /http/);
  assert.equal(validateEventForm({ ...base, link: "https://austintexas.gov/" }), null);
});

test("all-day events cover the whole of their first and last days", () => {
  const { start, end } = eventTimes({ startDate: "2027-01-14", startTime: "", endDate: "2027-01-15", endTime: "", allDay: true });
  assert.equal(start.getTime(), new Date(2027, 0, 14).getTime());
  assert.equal(end.getDate(), 15);
  assert.equal(end.getHours(), 23);
});
