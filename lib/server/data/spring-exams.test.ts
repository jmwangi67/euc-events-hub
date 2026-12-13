import { expect, it, vi } from "vitest";
import schedule from "../../../data/public-calendar/spring-2027-exams.json";
import { groupSittings, springPublicExams } from "../../exams/spring-2027";
import { reportedDates } from "../../exams/staging";
import { stagedExamCalendarItems } from "../../../components/calendar/staged-exam-events";
import { displayBusynessDays } from "../../../components/calendar/display-busyness";
import { readCalendar, readPlanningContext } from "./queries";
vi.mock("server-only", () => ({}));
const window = { start: "2027-01-01", end: "2027-05-08" };
const spring = springPublicExams(schedule);
it("anchors inclusive two-week groups across DST without chaining", () => {
  expect(
    groupSittings(["2027-03-16", "2027-03-01", "2027-03-15", "2027-03-30"]),
  ).toEqual([
    ["2027-03-01", "2027-03-15"],
    ["2027-03-16", "2027-03-30"],
  ]);
  expect(() =>
    springPublicExams({ ...schedule, location: "excluded" }),
  ).toThrow();
});
it("preserves every approved sitting and only the six shared identities", async () => {
  const { publicExams, curriculum, exams } = await readCalendar({ window });
  expect(exams).toEqual([]);
  expect(publicExams!.exams).toEqual(spring.exams);
  expect(spring.exams).toHaveLength(63);
  const items = stagedExamCalendarItems(spring.exams, spring);
  expect(items).toHaveLength(71);
  expect(new Set(items.map((i) => i.id)).size).toBe(71);
  expect(new Set(items.map((i) => i.start)).size).toBe(34);
  const activity = displayBusynessDays(window, items, []);
  const counts = Object.fromEntries(
    Object.entries(schedule.courses).map(([course, dates]) => {
      const matches = items.filter((i) =>
        i.title?.startsWith(course + " Exam "),
      );
      expect(matches.map((i) => i.start)).toEqual(dates);
      for (const i of matches) {
        expect(i.extendedProps?.listTimes).toEqual([]);
        expect(i.extendedProps?.reviewLabel).not.toMatch(
          /all day|[0-9]:|estimated/i,
        );
        expect(activity.get(String(i.start))?.items.map((x) => x.id)).toContain(
          i.extendedProps?.canonicalExamId,
        );
      }
      return [course, matches.length];
    }),
  );
  expect(counts).toEqual({
    "CHEM 110": 3,
    "CHEM 112": 3,
    "CHEM 112B": 3,
    "CHEM 202.002": 4,
    "CHEM 227": 2,
    "PHYS 211": 3,
    "PHYS 212": 2,
    "PHYS 213": 1,
    "PHYS 214": 1,
    "PHYS 250": 2,
    "PHYS 251": 2,
    "MATH 21": 3,
    "MATH 22": 3,
    "MATH 26": 3,
    "MATH 41": 3,
    "MATH 110": 10,
    "MATH 140": 3,
    "MATH 140B": 2,
    "MATH 141": 3,
    "MATH 141B": 2,
    "MATH 220": 4,
    "MATH 230": 3,
    "MATH 231": 2,
    "MATH 250": 2,
    "MATH 251": 2,
  });
  expect(
    spring.exams.flatMap((e) => {
      const [c] = e.claims;
      expect(c.sections).toEqual(c.courseId === "CHEM 202" ? ["002"] : null);
      expect(c.timing.kind).toMatch(/^date-(only|options)$/);
      const dates = reportedDates(c.timing);
      return dates.length > 1
        ? [[e.title, ...dates.map((d) => d.slice(5))]]
        : [];
    }),
  ).toEqual([
    ["MATH 110 Exam 1", "02-04", "02-05"],
    ["MATH 110 Exam 2", "02-23", "02-24", "03-04", "03-05"],
    ["MATH 110 Exam 3", "03-22", "03-23"],
    ["MATH 110 Exam 4", "04-08", "04-09"],
    ["MATH 220 Exam 1", "02-15", "02-17"],
    ["MATH 220 Exam 2", "03-30", "04-01"],
  ]);
  expect(curriculum?.filter((c) => c.requirements.length)).toHaveLength(13);
  expect(curriculum?.find((c) => c.courseId === "CHEM 202")).toMatchObject({
    title: "Fundamentals of Organic Chemistry I",
    requirements: [],
  });
  expect(JSON.stringify(publicExams)).not.toMatch(
    /"(start|end|duration|location|basis)"|T[0-9]{2}:|[.]docx/i,
  );
});
it("counts a shared exam once per matching week and never as a timed conflict", async () => {
  for (const start of ["2027-02-23", "2027-03-04"]) {
    const selected = {
      start,
      end: start === "2027-02-23" ? "2027-02-25" : "2027-03-06",
    };
    const weekly = await readPlanningContext({
      kind: "weekly",
      window: selected,
    });
    expect(weekly.exams).toEqual([]);
    const hits = weekly.publicExams!.exams.filter(
      (e) => e.title === "MATH 110 Exam 2",
    );
    expect(hits).toMatchObject([{ id: "spring-2027-math-110-exam-2" }]);
    expect(
      (
        await readCalendar({
          window: selected,
          filters: { search: "MATH 110" },
        })
      ).publicExams!.exams,
    ).toEqual(hits);
  }
  const proposal = await readPlanningContext({
    kind: "proposal",
    range: {
      start: "2027-03-04T17:00:00-05:00",
      end: "2027-03-04T18:00:00-05:00",
    },
  });
  expect(proposal.exams).toEqual([]);
  expect(proposal.publicExams).toBeUndefined();
});
