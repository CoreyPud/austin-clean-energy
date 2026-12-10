# Clean Calendar

- model.ts keeps date-range, filter, Gantt-bar and form rules in tested model.ts; events are publicly readable, author-owned rows validated by a database trigger; times stored as timestamptz and shown in the viewer's zone — keeps the three views consistent.
- Each view loads only events overlapping its visible range (viewRange) — keeps loads small as the calendar grows.
