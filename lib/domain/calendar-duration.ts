import type { ExternalEvent } from "./external-events";
import { addCalendarDays } from "../time/eastern";
import { intervalsOverlap } from "./planning";

function historical(label: string, minutes: number[], sources: string[]) {
  return {
    label,
    method: "historical-average" as const,
    minutes:
      5 * Math.round(minutes.reduce((a, b) => a + b, 0) / minutes.length / 5),
    sources,
    sampleSize: minutes.length,
  };
}

export const sportDurations = {
  football: historical(
    "College football",
    [199, 214, 209, 206, 200, 201, 195, 186, 207, 203, 192, 204],
    ["https://scarletknights.com/sports/football/stats/2025"],
  ),
  "mens-basketball": historical(
    "Men’s college basketball",
    [130, 130, 131],
    [
      "https://storage.googleapis.com/gopsusports-prod/2025/02/22/pwCcXjAN5dUzBf4N4XlXGM7MBVrwTA0c048wF5g3.pdf",
      "https://storage.googleapis.com/gopsusports-prod/2025/11/26/6hS4giAa9wSt85R7c2ZUDICIFobKQPhdiDXauh8Z.pdf",
      "https://s3.us-east-2.amazonaws.com/sidearm.nextgen.sites/mgoblue.com/documents/2026/1/7/20260106-bkm-penn-state.pdf?timestamp=20260107023528",
    ],
  ),
  "womens-basketball": historical(
    "Women’s college basketball",
    [114, 100, 123, 140],
    [
      "https://bucknellbison.com/documents/download/2025/3/4/WBBNotesAmericanII24-25.pdf#page=25",
      "https://s3.us-east-2.amazonaws.com/sidearm.nextgen.sites/iuhoosiers.com/documents/2025/3/18/3-21_NCAA_Tournament_First_Round.pdf?timestamp=20250318051907#page=35",
      "https://mgoblue.com/documents/download/2026/1/9/20260108-bkw-penn-state.pdf",
      "https://storage.googleapis.com/gopsusports-prod/2026/02/05/8BegIGV06vAMENIkPBNvLqcgLgLUyddh8lykunTV.pdf",
    ],
  ),
  "wrestling-dual": {
    label: "College wrestling dual meets",
    method: "documented-typical" as const,
    minutes: 120,
    sources: ["https://pennstatewrestlingclub.org/event/dual-meet-iowa/"],
    sampleSize: 0,
  },
};

/** Only the calendar consumes these elapsed-time estimates. Source records retain their precision. */
export function calendarInterval(event: ExternalEvent) {
  if (event.timeKnown)
    return { method: "official" as const, start: event.start, end: event.end };
  if (event.reportedStart && event.reportedEnd)
    return {
      method: "official" as const,
      start: event.reportedStart,
      end: event.reportedEnd,
    };
  if (
    !event.reportedStart ||
    event.dateWide ||
    event.category === "academic-date" ||
    event.category === "academic-break" ||
    event.endDate !== addCalendarDays(event.startDate, 1)
  )
    return { method: "unknown" as const };
  const basis = event.sport ? sportDurations[event.sport] : undefined;
  const minutes = basis?.minutes ?? 60;
  const start = event.reportedStart;
  return {
    method: basis?.method ?? ("default-hour" as const),
    start,
    end: new Date(Date.parse(start) + minutes * 60000).toISOString(),
    minutes,
    basis,
  };
}

export function potentialCalendarOverlaps(
  events: readonly ExternalEvent[],
  proposal: { start: string; end: string },
) {
  const potential = new Map<string, ExternalEvent>();
  const official = new Set<string>();
  for (const event of events) {
    const interval = calendarInterval(event);
    if (interval.method === "official") official.add(event.id);
    if (interval.minutes !== undefined && intervalsOverlap(proposal, interval))
      potential.set(event.id, event);
  }
  return [...potential.values()].filter((event) => !official.has(event.id));
}
