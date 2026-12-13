import { z } from "zod";
import {
  dateOnlySchema,
  eventSchema,
  examSchema,
  majorSchema,
  organizationSchema,
  organizationClusterSchema,
  eventCategorySchema,
  instantSchema,
} from "../domain/models";
import { stagedExamDatasetSchema } from "../exams/staging";
import { externalEventSchema } from "../domain/external-events";
import { courseCurriculumSchema } from "../domain/course-curriculum";

const ids = z.array(z.string().min(1).max(200)).max(100);
export const dateWindowSchema = z
  .object({
    start: dateOnlySchema,
    end: dateOnlySchema,
  })
  .strict()
  .refine((v) => v.end > v.start, "Window end must follow start.");
export type DateWindow = z.infer<typeof dateWindowSchema>;
export const eventFiltersSchema = z
  .object({
    audience: z
      .discriminatedUnion("mode", [
        z.object({ mode: z.literal("all") }).strict(),
        z.object({ mode: z.literal("recommended"), majorIds: ids }).strict(),
      ])
      .optional(),
    organizationIds: ids.optional(),
    categories: z.array(eventCategorySchema).optional(),
    clusterIds: ids.optional(),
    universityOnly: z.boolean().optional(),
    search: z.string().max(200).optional(),
  })
  .strict();
// Readonly collections keep callers independent of transport/storage ownership.
export type EventFilters = {
  audience?: import("../domain/relevance").MajorSelection;
  organizationIds?: readonly string[];
  categories?: readonly z.infer<typeof eventCategorySchema>[];
  clusterIds?: readonly string[];
  universityOnly?: boolean;
  search?: string;
};
export const referenceDataSchema = z
  .object({
    majors: z.array(majorSchema),
    organizations: z.array(organizationSchema),
    clusters: z.array(organizationClusterSchema),
  })
  .strict();
export type ReferenceData = z.infer<typeof referenceDataSchema>;
export const calendarQuerySchema = z
  .object({
    window: dateWindowSchema,
    filters: eventFiltersSchema.optional(),
    planning: z.boolean().default(false),
  })
  .strict();
const publicExamSchema = stagedExamDatasetSchema.shape.exams.element.extend({
  title: z.string().min(1),
  scheduleOrderNumber: z.number().int().positive().optional(),
});
// Validate the combined public response without relaxing single-term staging.
const publicExamDatasetSchema = z
  .strictObject({
    ...stagedExamDatasetSchema.shape,
    termId: z.literal("multiple"),
    exams: publicExamSchema.array().max(10000),
  })
  .refine(({ sources, exams }) => {
    const ids = new Set(sources.map((source) => source.id));
    return (
      ids.size === sources.length &&
      sources.every((s) => s.permissions.public) &&
      new Set(exams.map((e) => e.id)).size === exams.length &&
      exams.every((exam) =>
        exam.claims.every(
          (c) =>
            c.publicationStatus === "approved-for-public" &&
            ids.has(c.sourceId) &&
            c.sourceId.startsWith(c.termId + "-") &&
            c.termId === exam.claims[0].termId &&
            (c.termId === "fall-2026" ||
              (c.termId === "spring-2027" &&
                (c.timing.kind === "date-only" ||
                  c.timing.kind === "date-options"))),
        ),
      )
    );
  }, "Invalid public exam sources, identities or timing");
export type PublicExam = z.infer<typeof publicExamSchema>;

export const calendarDataSchema = z
  .object({
    events: z.array(eventSchema),
    exams: z.array(examSchema),
    externalEvents: z.array(externalEventSchema),
    publicExams: publicExamDatasetSchema.optional(),
    curriculum: z.array(courseCurriculumSchema).optional(),
    organizations: z.array(organizationSchema),
  })
  .strict();
export type CalendarData = z.infer<typeof calendarDataSchema>;
export const eventQuerySchema = z
  .object({ id: z.string().min(1).max(200) })
  .strict();
export const eventResponseSchema = z
  .object({ event: eventSchema.nullable() })
  .strict();
export const proposalRangeSchema = z
  .object({ start: instantSchema, end: instantSchema })
  .strict()
  .refine(
    (v) => Date.parse(v.end) > Date.parse(v.start),
    "End must follow start.",
  );
export const planningQuerySchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("weekly"),
      // Calendar views need at most six weeks. Bound public summary expansion,
      // rejecting oversized queries rather than returning incomplete intelligence.
      window: dateWindowSchema.refine(
        (window) =>
          Date.parse(window.end) - Date.parse(window.start) <= 366 * 86400000,
        "Weekly queries must span at most 366 calendar dates.",
      ),
    })
    .strict(),
  z
    .object({ kind: z.literal("proposal"), range: proposalRangeSchema })
    .strict(),
]);
export const planningContextSchema = calendarDataSchema;
