import { z } from "zod";
import { addCalendarDays } from "../time/eastern";
import { stagedExamDatasetSchema } from "./staging";

const schedule = z.strictObject({
  schemaVersion: z.literal(1),
  termId: z.literal("spring-2027"),
  timeZone: z.literal("America/New_York"),
  courses: z.record(
    z.string().regex(/^(CHEM|MATH|PHYS) [0-9]{2,3}B?(?:[.][0-9]{3})?$/),
    z
      .array(z.iso.date().regex(/^2027-0[1-5]-/))
      .min(1)
      .refine((dates) => new Set(dates).size === dates.length),
  ),
});

export function groupSittings(dates: readonly string[]) {
  const groups: string[][] = [];
  for (const date of [...dates].sort()) {
    const last = groups.at(-1);
    if (!last || date > addCalendarDays(last[0], 14)) groups.push([date]);
    else last.push(date);
  }
  return groups;
}

export function springPublicExams(input: unknown) {
  const { courses, ...metadata } = schedule.parse(input);
  const sourceId = "spring-2027-evening-schedule";
  const datasetId = "spring-2027-public";
  const exams = Object.entries(courses).flatMap(([identifier, dates]) => {
    const [courseId, section] = identifier.split(".");
    return groupSittings(dates).map((reportedDates, index) => ({
      id: `spring-2027-${identifier.toLowerCase().replace(/[ .]/g, "-")}-exam-${index + 1}`,
      title: `${identifier} Exam ${index + 1}`,
      scheduleOrderNumber: index + 1,
      claims: [
        {
          courseId,
          sections: section ? [section] : null,
          termId: metadata.termId,
          timing:
            reportedDates.length === 1
              ? {
                  kind: "date-only",
                  date: reportedDates[0],
                  timeZone: metadata.timeZone,
                }
              : {
                  kind: "date-options",
                  reportedDates,
                  timeZone: metadata.timeZone,
                },
          sourceId,
          importBatchId: datasetId,
          sourceReference: "Course schedule",
          sourceStatus: "reported-unverified",
          publicationStatus: "approved-for-public",
          audience: { reviewed: false, majorIds: [], academicLevels: [] },
        },
      ],
    }));
  });
  const dataset = stagedExamDatasetSchema.parse({
    ...metadata,
    datasetId,
    sources: [
      {
        id: sourceId,
        label: "Spring 2027 evening exam planning calendar",
        independentlyVerified: false,
        permissions: { public: true, planner: false },
      },
    ],
    exams: exams.map(({ id, claims }) => ({ id, claims })),
  });
  return {
    ...dataset,
    exams: dataset.exams.map((exam, i) => ({
      ...exam,
      title: exams[i].title,
      scheduleOrderNumber: exams[i].scheduleOrderNumber,
    })),
  };
}
