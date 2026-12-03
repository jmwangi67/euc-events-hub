import academicYears from "../../../data/curriculum/2026-2027/academic-years.json";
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
const catalogEdition = "2026-2027";
const indexedCampus = "University Park";
const catalog = z.literal(catalogEdition);
const campus = z.literal(indexedCampus);
const year = z.number().int().min(1).max(5);
const semester = z.enum(["fall", "spring"]);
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
      university_park: z.literal(true),
      indexed_campus: campus,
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
      campus,
      catalog_edition: catalog,
      universally_required: z.literal(true),
      entrance_to_major: z.boolean(),
      academic_year_status: z.enum(["verified", "unknown"]),
      requirement_section: id,
    }),
  ),
  academicYears: z.array(
    z.strictObject({
      id,
      required_course_id: id,
      course_id: id,
      major_id: id,
      catalog_edition: catalog,
      campus,
      academic_year: year,
      suggested_semesters: z.array(semester).min(1),
      placement_ids: ids.min(1),
      source_ids: ids.min(1),
    }),
  ),
  placements: z.array(
    z.strictObject({
      ...evidence,
      required_course_id: id,
      academic_year: year,
      semester,
      suggested_semester: z.number().int().positive(),
      campus,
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
  const placementMap = unique(data.placements, (r) => r.id);
  unique(data.academicYears, (r) => r.id);
  unique(
    data.academicYears,
    (r) => `${r.required_course_id}|${r.academic_year}`,
  );
  for (const row of [
    ...data.majors,
    ...data.courses,
    ...data.requirements,
    ...data.placements,
    ...data.academicYears,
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
    if (
      (course.title_status === "verified") !==
      (course.official_title !== null)
    )
      throw Error("Inconsistent course title " + course.id);
    const source = requireRow(sourceMap, course.source_ids[0]);
    byCourse.set(course.id, {
      courseId: course.id,
      title: course.official_title,
      courseUrl: course.title_status === "verified" ? source.url : null,
      catalog: catalogEdition,
      campus: indexedCampus,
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
    const match: CourseCurriculum["requirements"][number] = {
      majorId: major.id,
      majorName: major.official_name,
      url: requireRow(sourceMap, row.source_ids[0]).url,
      typicalYears: [],
      entranceToMajor: row.entrance_to_major,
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
  const indexedPlacements = new Set<string>();
  for (const row of data.academicYears) {
    const req = requireRow(requirementMap, row.required_course_id);
    if (
      row.campus !== req.campus ||
      row.catalog_edition !== req.catalog_edition ||
      row.course_id !== req.course_id ||
      row.major_id !== req.major_id
    )
      throw Error("Mismatched academic year " + row.id);
    const semesters = new Set<string>();
    const sources = new Set<string>();
    for (const id of row.placement_ids) {
      const placement = requireRow(placementMap, id);
      if (
        indexedPlacements.has(id) ||
        placement.required_course_id !== req.id ||
        placement.academic_year !== row.academic_year
      )
        throw Error("Invalid academic-year placement " + id);
      indexedPlacements.add(id);
      semesters.add(placement.semester);
      for (const sourceId of placement.source_ids) sources.add(sourceId);
    }
    if (
      semesters.size !== row.suggested_semesters.length ||
      row.suggested_semesters.some((term) => !semesters.delete(term)) ||
      sources.size !== row.source_ids.length ||
      row.source_ids.some((id) => !sources.delete(id))
    )
      throw Error("Incomplete academic-year evidence " + row.id);
    requireRow(byRequirement, req.id).typicalYears.push(row.academic_year);
  }
  if (indexedPlacements.size !== placementMap.size)
    throw Error("Academic-year index does not cover all plan placements");
  for (const row of data.requirements) {
    const match = requireRow(byRequirement, row.id);
    match.typicalYears.sort((a, b) => a - b);
    if (
      (row.academic_year_status === "verified") !==
      match.typicalYears.length > 0
    )
      throw Error("Inconsistent academic year status " + row.id);
  }
  return { byCourse, byMajor, majors: data.majors };
}
export const curriculum = buildCurriculum({
  majors,
  courses,
  requirements,
  placements,
  academicYears,
  sources,
});

export function curriculumForCourse(courseId: string): CourseCurriculum {
  return (
    curriculum.byCourse.get(courseId) ?? {
      courseId,
      title: null,
      courseUrl: null,
      catalog: catalogEdition,
      campus: indexedCampus,
      requirements: [],
    }
  );
}
