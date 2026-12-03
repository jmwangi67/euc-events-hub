import {
  curriculumAudience,
  type CourseCurriculum,
} from "../../lib/domain/course-curriculum";
import type { PlanningAudience } from "../../lib/domain/planning-audience";
export function ExamCurriculum({
  course,
  audience,
}: {
  course: CourseCurriculum;
  audience?: PlanningAudience;
}) {
  const matches = course.requirements.filter((r) =>
    audience?.majorIds.includes(r.majorId),
  );
  return (
    <section>
      <h3>Required-course relevance</h3>
      <p>
        {course.courseId}
        {course.title && (
          <>
            {" "}
            · <a href={course.courseUrl ?? undefined}>{course.title}</a>
          </>
        )}
        <br />
        {course.campus} · {course.catalog} Bulletin
      </p>
      {course.requirements.length ? (
        <>
          {audience && (
            <p>
              {matches.length
                ? "Core requirement for the selected audience: " +
                  matches.map((r) => r.majorName).join(", ")
                : "Core curriculum relevance has not been established for the selected majors."}
            </p>
          )}
          <ul>
            {course.requirements.map((r) => (
              <li key={r.majorId}>
                <a href={r.url}>{r.majorName}</a>
                {r.entranceToMajor && " · Entrance-to-major requirement"}
                {" · "}
                {r.placements.length
                  ? r.placements.map((p, i) => (
                      <span key={p.year + p.semester}>
                        {i > 0 && " / "}
                        <a href={p.url}>
                          Year {p.year}, {p.semester}
                        </a>
                      </span>
                    ))
                  : "Typical placement unknown"}
                {curriculumAudience(r, audience) && (
                  <> · {curriculumAudience(r, audience)}</>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          Core curriculum relevance has not been established for the indexed
          engineering programs.
        </p>
      )}
      <details>
        <summary>About curriculum relevance</summary>
        <p>
          Curriculum relevance is based on official degree requirements and
          suggested academic plans. Individual enrollment and course sequencing
          may differ. Suggested semesters give sequencing context. Earlier
          entering cohorts may follow a different Bulletin.
        </p>
      </details>
    </section>
  );
}
