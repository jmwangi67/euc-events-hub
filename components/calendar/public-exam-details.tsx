import { ExamCurriculum } from "./exam-curriculum";
import type { CourseCurriculum } from "../../lib/domain/course-curriculum";
import type { PlanningAudience } from "../../lib/domain/planning-audience";
import type { PublicExam } from "../../lib/data/contracts";
import type { StagedExamDataset } from "../../lib/exams/staging";
import {
  examHasConflict,
  possibleDates,
  reportedDates,
} from "../../lib/exams/staging";
import { formatAllDayDate, formatEventTime } from "../../lib/time/eastern";
import { DetailsDialog } from "./details-dialog";

const statuses = {
  confirmed: "Confirmed by source",
  "reported-unverified": "Source-reported, not independently verified",
  "requested-unapproved": "Tentative · Requested, not approved",
  conflicting: "Conflicting source information",
} as const;

export function PublicExamDetails({
  exam,
  dataset,
  triggerId,
  curriculum,
  audience,
  onClose,
}: {
  exam: PublicExam;
  curriculum: CourseCurriculum[];
  audience?: PlanningAudience;
  dataset: StagedExamDataset;
  triggerId: string;
  onClose: () => void;
}) {
  const spring = exam.claims[0].termId === "spring-2027";
  return (
    <DetailsDialog
      triggerId={triggerId}
      titleId="public-exam-title"
      label="Exam details"
      title={exam.title}
      onClose={onClose}
    >
      <p>
        {spring
          ? "Spring 2027. Confirm your section’s date, time and location with your instructor or syllabus."
          : "Fall 2026 schedule pilot. Date options belong to one exam occurrence."}
      </p>
      {curriculum.map((course) => (
        <ExamCurriculum
          key={course.courseId}
          course={course}
          audience={audience}
        />
      ))}
      {exam.scheduleOrderNumber && (
        <p>
          Exam number follows the order of dates in the supplied schedule. The
          source did not provide an official exam number.
        </p>
      )}
      {examHasConflict(exam) && <p>Conflicting source information.</p>}
      {exam.claims.map((claim, index) => {
        const source = dataset.sources.find(
          (item) => item.id === claim.sourceId,
        );
        const possible = possibleDates(claim.timing);
        return (
          <section key={index} className="exam-review-claim">
            <dl className="event-facts">
              <div>
                <dt>Status</dt>
                <dd>{statuses[claim.sourceStatus]}</dd>
              </div>
              <div>
                <dt>Publication</dt>
                <dd>{claim.publicationStatus.replaceAll("-", " ")}</dd>
              </div>
              {claim.designation && (
                <div>
                  <dt>Exam designation</dt>
                  <dd>{claim.designation}</dd>
                </div>
              )}
              <div>
                <dt>
                  {spring && claim.timing.kind === "date-options"
                    ? "Different section sittings of one exam"
                    : claim.timing.kind === "date-options" ||
                        claim.timing.kind === "date-window"
                      ? "Alternative testing dates"
                      : "Reported date"}
                </dt>
                <dd>
                  {reportedDates(claim.timing).map(formatAllDayDate).join(", ")}
                </dd>
              </div>
              {possible.length > 0 && (
                <div>
                  <dt>Possible additional date</dt>
                  <dd>
                    {possible.map(formatAllDayDate).join(", ")} · Unscheduled
                  </dd>
                </div>
              )}
              {!spring && (
                <div>
                  <dt>Time</dt>
                  <dd>
                    {claim.timing.kind === "timed" ? (
                      <>
                        {formatEventTime({
                          allDay: false,
                          start: claim.timing.start,
                          end: claim.timing.end,
                        })}
                        {claim.timing.basis === "explicit" &&
                          " · Explicitly reported hours"}
                        {claim.timing.basis === "source-default" &&
                          " · Source-wide default, course-specific time unverified"}
                      </>
                    ) : (
                      "Time unknown. No individual appointment date or hour supplied."
                    )}
                  </dd>
                </div>
              )}
              <div>
                <dt>Sections and audience</dt>
                <dd>
                  {spring
                    ? (claim.sections
                        ? "Section " + claim.sections.join(", ")
                        : "Section unspecified") +
                      ". Enrollment and actual academic year unknown."
                    : "Sections, enrollment and actual academic year unknown."}
                </dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>
                  {source?.label} · {claim.sourceReference}
                </dd>
              </div>
            </dl>
          </section>
        );
      })}
      <p>These source claims are excluded from numerical exam preparation.</p>
    </DetailsDialog>
  );
}
