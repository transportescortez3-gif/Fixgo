import assert from "node:assert/strict";
import { calendarDaysUntil } from "./subscription-days";

assert.equal(
  calendarDaysUntil("2026-12-14T23:59:00-03:00", new Date("2026-12-11T00:05:00-03:00")),
  3,
  "the calendar difference is three days regardless of the remaining hours",
);
assert.equal(
  calendarDaysUntil("2026-12-14T00:05:00-03:00", new Date("2026-12-11T23:55:00-03:00")),
  3,
  "crossing midnight changes the result by a calendar date, not by 24-hour blocks",
);
assert.equal(
  calendarDaysUntil("2026-12-11T23:59:00-03:00", new Date("2026-12-11T08:00:00-03:00")),
  0,
  "an expiry later on the same local date is due today",
);
assert.equal(
  calendarDaysUntil("2026-12-10T23:59:00-03:00", new Date("2026-12-11T08:00:00-03:00")),
  0,
  "an already-past calendar date never produces a negative countdown",
);
assert.equal(
  calendarDaysUntil(
    "2026-12-14T03:30:00Z",
    new Date("2026-12-11T02:30:00Z"),
  ),
  4,
  "the result follows Chilean calendar dates, not UTC dates",
);
assert.equal(calendarDaysUntil("invalid", new Date("2026-12-11T12:00:00Z")), 0);

console.log("Subscription calendar-day checks passed");
