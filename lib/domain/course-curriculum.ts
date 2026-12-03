import { z } from "zod";
import type { PlanningAudience } from "./planning-audience";
import { ALL_LEVELS } from "./planning-audience";

export const courseCurriculumSchema = z.strictObject({
  courseId: z.string(),
  title: z.string().nullable(),
  courseUrl: z.url().nullable(),
  catalog: z.string(),
  campus: z.string(),
  requirements: z.array(
    z.strictObject({
      majorId: z.string(),
      majorName: z.string(),
      url: z.url(),
      entranceToMajor: z.boolean(),
      typicalYears: z.array(z.number().int().min(1).max(5)),
      placements: z.array(
        z.strictObject({
          year: z.number().int().positive(),
          semester: z.enum(["fall", "spring"]),
          url: z.url(),
        }),
      ),
    }),
  ),
});
export type CourseCurriculum = z.infer<typeof courseCurriculumSchema>;

export function curriculumAudience(
  requirement: CourseCurriculum["requirements"][number],
  audience?: PlanningAudience,
) {
  if (!audience || !audience.majorIds.includes(requirement.majorId))
    return undefined;
  if (!requirement.typicalYears.length) return "Typical placement unknown";
  const selectedLevels = audience.academicLevels;
  if (!selectedLevels) return "Selected major";
  return requirement.typicalYears.some((year) =>
    selectedLevels.includes(ALL_LEVELS[year - 1]),
  )
    ? "Selected major and typical year"
    : "Selected major, different typical year";
}
