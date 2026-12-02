import type { StagedExam } from "./staging";

function reportedNumber(designation: string | null) {
  return designation?.match(/^(?:eTesting\s+)?Exam\s+#?(\d+)$/i)?.[1];
}

/** Add public display labels before slicing by date. Source claims stay intact. */
export function addPublicExamTitles(exams: readonly StagedExam[]) {
  const byCourse = new Map<string, { id: string; time: number }[]>();
  for (const exam of exams) {
    const [claim] = exam.claims;
    if (
      exam.claims.length !== 1 ||
      claim.timing.kind !== "timed" ||
      claim.designation !== "Evening exam — designation not supplied"
    )
      continue;
    const occurrences = byCourse.get(claim.courseId) ?? [];
    occurrences.push({ id: exam.id, time: Date.parse(claim.timing.start) });
    byCourse.set(claim.courseId, occurrences);
  }

  const scheduleNumbers = new Map<string, number>();
  for (const occurrences of byCourse.values()) {
    occurrences.sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
    for (const [index, exam] of occurrences.entries())
      scheduleNumbers.set(exam.id, index + 1);
  }

  return exams.map((exam) => {
    const scheduleOrderNumber = scheduleNumbers.get(exam.id);
    const titles = exam.claims.map(({ courseId, designation }) => {
      const number = reportedNumber(designation) ?? scheduleOrderNumber;
      return number ? `${courseId} Exam ${number}` : `${courseId} Exam`;
    });
    return {
      ...exam,
      title: [...new Set(titles)].join(" / "),
      scheduleOrderNumber,
    };
  });
}
