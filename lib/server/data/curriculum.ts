import { z } from "zod";
import majors from "../../../data/curriculum/2026-2027/majors.json";
import courses from "../../../data/curriculum/2026-2027/courses.json";
import requirements from "../../../data/curriculum/2026-2027/required-courses.json";
import placements from "../../../data/curriculum/2026-2027/academic-placements.json";
import sources from "../../../data/curriculum/2026-2027/sources.json";
import type { CourseCurriculum } from "../../domain/course-curriculum";

const id = z.string().min(1);
const ids = z.array(id);
const evidence = { id, source_ids: ids.min(1), verified_on: z.iso.date() };
const catalog = z.literal("2026-2027");
const https = z.url({ protocol: /^https$/ });
const tables = z.strictObject({
  majors: z.array(
    z.strictObject({
      ...evidence,
      official_name: id,
      degree: z.enum(["B.S.", "B.A.E."]),
      abbreviation: id,
      plan_codes: ids.min(1),
      existing_euc_id: id.nullable(),
      id_status: z.enum(["proposed", "existing"]),
      begin_campuses: ids,
      completion_campuses: ids.min(1),
      university_park: z.boolean(),
      catalog_edition: catalog,
      source_url: https,
      plan_code_by_completion_campus: z.record(id, id),
      applicable_option_scope: id,
    }),
  ),
  courses: z.array(
    z.strictObject({
      ...evidence,
      official_title: id.nullable(),
      title_status: z.enum(["verified", "no_separate_bulletin_title"]),
      cross_listed_as: ids,
      identity_type: z.enum(["catalog_course", "exam_label", "source_label"]),
    }),
  ),
  requirements: z.array(
    z.strictObject({
      ...evidence,
      major_id: id,
      course_id: id,
      campus: id,
      catalog_edition: catalog,
      universally_required: z.literal(true),
      entrance_to_major: z.boolean(),
      requirement_section: id,
    }),
  ),
  placements: z.array(
    z.strictObject({
      ...evidence,
      required_course_id: id,
      academic_year: z.number().int().min(1).max(5),
      semester: z.enum(["fall", "spring"]),
      suggested_semester: z.number().int().positive(),
      campus: id,
      option_or_track: id.nullable(),
      plan: id,
      listed_course_id: id,
      catalog_edition: catalog,
    }),
  ),
  sources: z.array(
    z.strictObject({
      id,
      url: https,
      section: id,
      summary: id,
      major_id: id.nullable(),
      catalog_edition: id.nullable(),
      verified_on: z.iso.date(),
      confirmed_historical_requirements: ids.optional(),
    }),
  ),
});
function unique<T>(rows: readonly T[], key: (row: T) => string) {
  const map = new Map<string, T>();
  for (const row of rows) {
    const k = key(row);
    if (map.has(k)) throw Error("Duplicate curriculum key " + k);
    map.set(k, row);
  }
  return map;
}
function requireRow<T>(map: Map<string, T>, key: string) {
  const row = map.get(key);
  if (!row) throw Error("Unknown curriculum key " + key);
  return row;
}
export function buildCurriculum(raw: unknown) {
  const data = tables.parse(raw);
  const sourceMap = unique(data.sources, (r) => r.id);
  const majorMap = unique(data.majors, (r) => r.id);
  const courseMap = unique(data.courses, (r) => r.id);
  const requirementMap = unique(data.requirements, (r) => r.id);
  unique(data.requirements, (r) =>
    [r.catalog_edition, r.campus, r.major_id, r.course_id].join("|"),
  );
  unique(data.placements, (r) => r.id);
  for (const row of [
    ...data.majors,
    ...data.courses,
    ...data.requirements,
    ...data.placements,
  ])
    for (const key of row.source_ids) requireRow(sourceMap, key);
  for (const source of data.sources)
    if (source.major_id) requireRow(majorMap, source.major_id);
  for (const major of data.majors)
    if (
      major.university_park !==
        major.completion_campuses.includes("University Park") ||
      (major.existing_euc_id && major.existing_euc_id !== major.id)
    )
      throw Error("Inconsistent program " + major.id);
  const byCourse = new Map<string, CourseCurriculum>();
  for (const course of courseMap.values()) {
    const source = requireRow(sourceMap, course.source_ids[0]);
    byCourse.set(course.id, {
      courseId: course.id,
      title: course.official_title,
      courseUrl: course.title_status === "verified" ? source.url : null,
      catalog: "2026-2027",
      campus: "University Park",
      requirements: [],
    });
  }
  const byMajor = new Map<string, string[]>();
  const byRequirement = new Map<
    string,
    CourseCurriculum["requirements"][number]
  >();
  for (const row of data.requirements) {
    const major = requireRow(majorMap, row.major_id),
      course = requireRow(byCourse, row.course_id);
    if (!major.completion_campuses.includes(row.campus))
      throw Error("Mismatched campus " + row.id);
    if (row.campus !== "University Park") continue;
    const match = {
      majorId: major.id,
      majorName: major.official_name,
      url: requireRow(sourceMap, row.source_ids[0]).url,
      placements: [],
    };
    byRequirement.set(row.id, match);
    course.requirements.push(match);
    const ids = byMajor.get(major.id) ?? [];
    ids.push(row.course_id);
    byMajor.set(major.id, ids);
  }
  for (const row of data.placements) {
    const req = requireRow(requirementMap, row.required_course_id);
    if (
      req.campus !== row.campus ||
      row.suggested_semester !==
        2 * row.academic_year - (row.semester === "fall" ? 1 : 0)
    )
      throw Error("Mismatched placement " + row.id);
    const match = byRequirement.get(req.id);
    if (
      match &&
      !match.placements.some(
        (p) => p.year === row.academic_year && p.semester === row.semester,
      )
    ) {
      match.placements.push({
        year: row.academic_year,
        semester: row.semester,
        url: requireRow(sourceMap, row.source_ids[0]).url,
      });
    }
  }
  return {
    byCourse,
    byMajor,
    majors: data.majors.filter((m) => m.university_park),
  };
}
export const curriculum = buildCurriculum({
  majors,
  courses,
  requirements,
  placements,
  sources,
});
