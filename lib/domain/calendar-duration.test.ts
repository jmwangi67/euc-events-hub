import { expect, it } from "vitest";
import { publicContext } from "../../data/public-calendar/context";
import {
  calendarInterval,
  potentialCalendarOverlaps,
} from "./calendar-duration";
import { toExternalCalendarItem } from "../../components/calendar/planner-events";
import { dayGridItems } from "../../components/calendar/display-items";
import { displayBusynessDays } from "../../components/calendar/display-busyness";
import { getExternalEvents } from "../data/weekly-planning";
import { formatEventClockRange } from "../time/eastern";
const army = publicContext.find((e) => e.id === "bjc-army")!;
const range = {
  start: "2026-12-10T18:00:00-05:00",
  end: "2026-12-10T19:00:00-05:00",
};
it.each([
  ["bjc-army", "womens-basketball", 120],
  ["bjc-ualbany", "mens-basketball", 130],
  ["bjc-iowa-wrestling", "wrestling-dual", 120],
  ["psu-football-2026-11-14", "football", 200],
  ["bjc-globetrotters", undefined, 60],
  ["find-summer-research-2026", undefined, 60],
])("uses structured classification for %s", (id, sport, minutes) => {
  const record = publicContext.find((x) => x.id === id)!;
  expect(record.sport).toBe(sport);
  const interval = calendarInterval({ ...record, title: "Unrelated label" });
  expect(interval.minutes).toEqual(minutes);
  expect(Date.parse(interval.end!) - Date.parse(record.reportedStart!)).toBe(
    Number(minutes) * 60000,
  );
  expect(toExternalCalendarItem(record)).toMatchObject({
    allDay: false,
    start: record.reportedStart,
    end: interval.end,
  });
  expect(record.timeKnown).toBe(false);
});
it("separates official intervals, possible overlaps, deadlines, date-only and door-only listings", () => {
  const official = {
    ...army,
    id: "official-game",
    timeKnown: true as const,
    ...range,
  };
  expect(calendarInterval(official)).toEqual({ method: "official", ...range });
  expect(potentialCalendarOverlaps([army, army, official], range)).toEqual([
    army,
  ]);
  expect(
    potentialCalendarOverlaps([army, { ...official, id: army.id }], range),
  ).toEqual([]);
  expect(
    potentialCalendarOverlaps([army], {
      start: "2026-12-11T01:00:00Z",
      end: "2026-12-11T02:00:00Z",
    }),
  ).toEqual([]);
  for (const id of [
    "movin-on-2027",
    "psu-football-2027-09-04",
    "psu-academic-fall-withdrawal",
    "thon-2027",
  ]) {
    const record = publicContext.find((e) => e.id === id)!;
    expect(calendarInterval(record).method).toBe("unknown");
    expect(toExternalCalendarItem(record).allDay).toBe(true);
  }
  expect(calendarInterval({ ...army, endDate: "2026-12-12" }).method).toBe(
    "unknown",
  );
});
it("retrieves an overnight continuation without adding a second activity dot", () => {
  const late = { ...army, reportedStart: "2026-12-10T23:30:00-05:00" };
  const day = { start: "2026-12-11", end: "2026-12-12" };
  const item = toExternalCalendarItem(late);
  expect(
    getExternalEvents({ ...day, displayIntervals: true }, [late]),
  ).toHaveLength(1);
  expect(getExternalEvents(day, [late])).toHaveLength(0);
  expect(
    dayGridItems([item]).map((x) => x.extendedProps?.canonicalEventId),
  ).toEqual([item.id, item.id]);
  expect(displayBusynessDays(day, [item], [item]).get(day.start)?.filled).toBe(
    0,
  );
});
it.each([
  ["2026-03-08", "2026-03-09", "2026-03-08T01:30:00-05:00", "1:30–3:30 AM"],
  [
    "2026-11-01",
    "2026-11-02",
    "2026-11-01T01:30:00-04:00",
    "1:30–1:30 AM (60 min elapsed)",
  ],
])(
  "adds elapsed minutes through Eastern clock changes on %s",
  (startDate, endDate, reportedStart, label) => {
    const interval = calendarInterval({
      ...army,
      sport: undefined,
      startDate,
      endDate,
      reportedStart,
    });
    expect(
      formatEventClockRange({ start: reportedStart, end: interval.end! }, true),
    ).toBe(label);
  },
);
