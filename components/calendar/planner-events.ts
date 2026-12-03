import { calendarInterval } from "../../lib/domain/calendar-duration";
import type { EventInput } from "@fullcalendar/core";
import type { Exam } from "../../lib/domain/models";
import type { Proposal } from "../../lib/domain/planning";
import {
  addCalendarDays,
  formatAllDayDate,
  formatEventClock,
  formatEventTime,
} from "../../lib/time/eastern";
import { listEventTimes } from "./calendar-events";
import {
  academicExamTitle,
  externalScopeLabel,
  verificationLabel,
} from "../../lib/domain/source-labels";

export function examTimeLabel(exam: Exam): string {
  return exam.timeKnown
    ? formatEventTime({ allDay: false, start: exam.start, end: exam.end })
    : `${formatAllDayDate(exam.date)} · Time unknown`;
}
export function toExamCalendarItem(exam: Exam): EventInput {
  return {
    id: `exam:${exam.id}`,
    title: academicExamTitle(exam.courseId),
    allDay: !exam.timeKnown,
    start: exam.timeKnown ? exam.start : exam.date,
    end: exam.timeKnown ? exam.end : addCalendarDays(exam.date, 1),
    classNames: [
      "planner-exam",
      exam.timeKnown ? "exam-timed" : "exam-date-only",
    ],
    extendedProps: {
      kind: "exam",
      exam,
      category: `Academic Exam${!exam.relevantMajorIds.length ? " · Audience unknown · No numerical preparation" : ""} · ${exam.timeKnown ? "Known time" : "Time unknown"} · ${verificationLabel(exam.source.verification)}`,
      timeLabel: examTimeLabel(exam),
      listTimes: exam.timeKnown
        ? listEventTimes({ allDay: false, start: exam.start, end: exam.end })
        : ["Time unknown"],
    },
  };
}
export function toProposalCalendarItem(proposal: Proposal): EventInput {
  return {
    id: "proposal:local",
    title: `Local proposal: ${proposal.title}`,
    allDay: false,
    start: proposal.start,
    end: proposal.end,
    classNames: ["planner-proposal"],
    extendedProps: {
      kind: "proposal",
      category: "Local scenario · Not saved or submitted",
      timeLabel: formatEventTime({ allDay: false, ...proposal }),
      listTimes: listEventTimes({ allDay: false, ...proposal }),
    },
  };
}

export function toExternalCalendarItem(
  event: import("../../lib/domain/external-events").ExternalEvent,
): EventInput {
  const interval = calendarInterval(event);
  const estimatedEnd = interval.minutes !== undefined;
  const timeLabel =
    interval.method !== "unknown"
      ? `${formatEventTime({ allDay: false, start: interval.start, end: interval.end })}${estimatedEnd ? " · Estimated end" : ""}`
      : `${formatAllDayDate(event.startDate)}${event.endDate === addCalendarDays(event.startDate, 1) ? "" : ` – ${formatAllDayDate(addCalendarDays(event.endDate, -1))}`} · ${externalTimingLabel(event)}`;
  return {
    id: `external:${event.id}`,
    title: event.title,
    allDay: !interval.start,
    start: interval.start ?? event.startDate,
    end: interval.end ?? event.endDate,
    classNames: ["planner-external", `external-${event.scope}`],
    extendedProps: {
      kind: "external",
      externalEvent: event,
      estimatedEnd,
      category:
        event.source.verification === "synthetic"
          ? `${externalScopeLabel(event.scope)} · ${event.analysis === "context-only" ? "Context only · " : ""}${verificationLabel(event.source.verification)}`
          : externalScopeLabel(event.scope),
      timeLabel,
      listTimes:
        interval.method !== "unknown"
          ? listEventTimes({
              allDay: false,
              start: interval.start,
              end: interval.end,
            })
          : [externalTimingLabel(event)],
      location:
        event.source.verification === "synthetic" ? undefined : event.geography,
    },
  };
}

/** Explicit display precision never promotes unknown hours into timed analysis. */
export function externalTimingLabel(
  event: import("../../lib/domain/external-events").ExternalEvent,
) {
  return event.timeKnown
    ? formatEventTime({ allDay: false, start: event.start, end: event.end })
    : event.reportedEnd && !event.reportedStart
      ? `Start time unlisted · Ends ${formatEventClock(event.reportedEnd, true)}`
      : event.reportedStart
        ? formatEventClock(event.reportedStart, true)
        : event.dateWide
          ? event.category === "academic-date" ||
            (event.category === "academic-break" &&
              event.source.verification !== "synthetic")
            ? "Date-wide context"
            : "Date-wide commitment"
          : "Time TBD";
}
