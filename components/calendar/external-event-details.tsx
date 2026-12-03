import { calendarInterval } from "../../lib/domain/calendar-duration";
import type { ExternalEvent } from "../../lib/domain/external-events";
import { EXTERNAL_CATEGORIES } from "../../lib/domain/external-events";
import { DetailsDialog } from "./details-dialog";
import { EventTypeIcon } from "./event-type-icon";
import {
  externalScopeLabel,
  sourceLabel,
  verificationLabel,
} from "../../lib/domain/source-labels";
import {
  formatAllDayDate,
  formatEventClock,
  formatTimedInstant,
  addCalendarDays,
  formatEventTime,
} from "../../lib/time/eastern";
import { externalTimingLabel } from "./planner-events";
export function ExternalEventDetails({
  event,
  triggerId,
  onClose,
}: {
  event: ExternalEvent;
  triggerId: string;
  onClose: () => void;
}) {
  const interval = calendarInterval(event);
  const estimated = interval.minutes !== undefined;
  return (
    <DetailsDialog
      triggerId={triggerId}
      title={event.title}
      titleId="external-event-title"
      label="External event details"
      onClose={onClose}
    >
      {event.source.verification === "synthetic" && (
        <p className="example-note">
          Fictional demonstration scenario, not a real or independently verified
          schedule.
        </p>
      )}
      {event.scheduleNote && <p>{event.scheduleNote}</p>}
      {event.description && (
        <p className="detail-description">{event.description}</p>
      )}
      <p>
        <EventTypeIcon props={{ externalEvent: event }} large />
        {EXTERNAL_CATEGORIES[event.category]} ·{" "}
        {externalScopeLabel(event.scope)}
      </p>
      <dl className="event-facts">
        <div>
          <dt>Date and time</dt>
          <dd>
            {event.timeKnown
              ? formatEventTime({
                  allDay: false,
                  start: event.start,
                  end: event.end,
                })
              : event.endDate === addCalendarDays(event.startDate, 1)
                ? formatAllDayDate(event.startDate)
                : `${formatAllDayDate(event.startDate)} – ${formatAllDayDate(addCalendarDays(event.endDate, -1))}`}
          </dd>
        </div>
        <div>
          <dt>{estimated ? "Published start" : "Time precision"}</dt>
          <dd>
            {interval.method === "official" && !event.timeKnown
              ? formatEventTime({
                  allDay: false,
                  start: interval.start,
                  end: interval.end,
                })
              : externalTimingLabel(event)}
            {!event.timeKnown &&
              (event.dateWide
                ? " — Date-wide commitment; individual hours are not supplied. This does not establish continuous 24-hour attendance."
                : event.reportedStart || event.reportedEnd
                  ? ""
                  : " — Time unknown; no hours or all-day attendance are assumed.")}
          </dd>
        </div>
        {estimated && (
          <>
            <div>
              <dt>Estimated end</dt>
              <dd>{formatTimedInstant(interval.end)}</dd>
            </div>
            <div>
              <dt>Duration basis</dt>
              <dd>
                {interval.basis
                  ? `${interval.basis.label} · ${interval.method === "historical-average" ? `historical average of ${interval.basis.sampleSize} games` : "typical dual-meet schedule"} (${interval.minutes} minutes).`
                  : "Default one-hour calendar block."}{" "}
                The organizer has not specified an official end time. Actual
                duration may vary.
                {interval.basis?.sources.map((url, i) => (
                  <span className="field-help" key={url}>
                    <a href={url} target="_blank" rel="noreferrer">
                      Duration source {i + 1} (new tab)
                    </a>
                  </span>
                ))}
              </dd>
            </div>
          </>
        )}
        {event.doorsOpen && (
          <div>
            <dt>Doors open</dt>
            <dd>{formatEventClock(event.doorsOpen, true)}</dd>
          </div>
        )}
        <div>
          <dt>Applicability</dt>
          <dd>
            {event.audience}
            <br />
            {event.analysisReason}
          </dd>
        </div>
        <div>
          <dt>Location / geography</dt>
          <dd>{event.geography}</dd>
        </div>
        <div>
          <dt>Scheduling explanation</dt>
          <dd>
            {event.analysis === "context-only"
              ? "Context only; excluded from analytical scheduling density."
              : "Eligibility follows documented scope and audience; participation is not guaranteed."}{" "}
            {event.policyRationale}
          </dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd>
            {sourceLabel(event.source)} ·{" "}
            {verificationLabel(event.source.verification)}
            {event.source.url && (
              <>
                <br />
                <a href={event.source.url} target="_blank" rel="noreferrer">
                  Source (new tab)
                </a>
              </>
            )}
          </dd>
        </div>
      </dl>
    </DetailsDialog>
  );
}
