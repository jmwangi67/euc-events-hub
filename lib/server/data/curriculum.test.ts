import { expect, it } from "vitest";
import { buildCurriculum, curriculum } from "./curriculum";
import { curriculumAudience } from "../../domain/course-curriculum";
import majors from "../../../data/curriculum/2026-2027/majors.json";
import courses from "../../../data/curriculum/2026-2027/courses.json";
import requirements from "../../../data/curriculum/2026-2027/required-courses.json";
import placements from "../../../data/curriculum/2026-2027/academic-placements.json";
import sources from "../../../data/curriculum/2026-2027/sources.json";
import exams from "../../../data/public-calendar/fall-2026-exams.json";
const raw = { majors, courses, requirements, placements, sources };
it("reconciles canonical examinations to exact current University Park relationships", () => {
  expect(curriculum.majors).toHaveLength(16);
  expect(curriculum.byCourse.size).toBe(81);
  expect([...curriculum.byMajor.values()].flat()).toHaveLength(101);
  const mapped = exams.exams.filter((e) =>
    e.claims.some(
      (c) => curriculum.byCourse.get(c.courseId)?.requirements.length,
    ),
  );
  expect(mapped).toHaveLength(34);
  expect(
    new Set(mapped.flatMap((e) => e.claims.map((c) => c.courseId))).size,
  ).toBe(14);
  expect(curriculum.byCourse.get("CHEM 110B")).toMatchObject({
    title: null,
    requirements: [],
  });
  expect(curriculum.byCourse.get("BIOL 141")?.requirements).toEqual([]);
  expect(curriculum.byMajor.get("bme")).not.toContain("MATH 251");
  expect(curriculum.byMajor.get("ge")).toBeUndefined();
  expect(
    curriculum.byCourse.get("CHEM 212")?.requirements.map((r) => r.majorId),
  ).toEqual(["che"]);
});
it("compares placements within each major and retains unknown or fifth-year placements", () => {
  const ae = curriculum.byCourse
    .get("MATH 220")!
    .requirements.find((r) => r.majorId === "ae")!;
  expect(ae.placements.map(({ year, semester }) => [year, semester])).toEqual(
    expect.arrayContaining([
      [2, "spring"],
      [3, "fall"],
    ]),
  );
  expect(ae.placements).not.toContainEqual(
    expect.objectContaining({ year: 2, semester: "fall" }),
  );
  expect(
    curriculumAudience(ae, {
      majorIds: ["ae", "che"],
      academicLevels: ["first"],
    }),
  ).toContain("different");
  expect(
    curriculumAudience(ae, { majorIds: ["ae"], academicLevels: ["third"] }),
  ).toContain("typical year");
  expect(curriculumAudience(ae, { majorIds: ["ce"] })).toBeUndefined();
  const env = [...curriculum.byCourse.values()]
    .flatMap((c) => c.requirements)
    .find((r) => r.majorId === "env-e")!;
  expect(curriculumAudience(env, { majorIds: ["env-e"] })).toBe(
    "Typical placement unknown",
  );
  expect(
    curriculumAudience(
      { ...ae, placements: [{ ...ae.placements[0], year: 5 }] },
      { majorIds: ["ae"], academicLevels: ["fifth-plus"] },
    ),
  ).toContain("and typical year");
});
it("rejects duplicate keys, unresolved evidence, invalid scope and incompatible placements", () => {
  for (const patch of [
    { requirements: [...requirements, requirements[0]] },
    { requirements: [{ ...requirements[0], major_id: "absent" }] },
    { sources: sources.slice(1) },
    { requirements: [{ ...requirements[0], universally_required: false }] },
    { placements: [{ ...placements[0], campus: "Elsewhere" }] },
    { placements: [{ ...placements[0], academic_year: 4 }] },
    { majors: [{ ...majors[0], catalog_edition: "2024-2025" }] },
  ]) {
    expect(() => buildCurriculum({ ...raw, ...patch })).toThrow();
  }
});
