import { externalEventSchema } from "../../domain/external-events";
import { externalEligibility } from "../../domain/scheduling-eligibility";
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  loadReferenceData,
  readCalendar,
  readEvent,
  readPlanningContext,
} from "./queries";
import { possibleDates, reportedDates } from "../../exams/staging";
import {
  calendarInterval,
  potentialCalendarOverlaps,
} from "../../domain/calendar-duration";

const window = { start: "2026-08-01", end: "2027-10-01" };

it("publishes one occurrence per reviewed exam and no private source metadata", async () => {
  const { curriculum, publicExams, events, externalEvents } =
    await readCalendar({
      window: { ...window, end: "2027-01-01" },
    });
  const claims = publicExams!.exams.flatMap((item) => item.claims);
  expect(new Set(publicExams!.exams.map((item) => item.id)).size).toBe(84);
  expect(new Set(claims.map((claim) => claim.courseId)).size).toBe(32);
  expect(curriculum).toHaveLength(32);
  expect(
    curriculum?.filter((course) => course.requirements.length),
  ).toHaveLength(14);
  expect(
    curriculum?.find((course) => course.courseId === "CHEM 110B"),
  ).toMatchObject({ title: null, requirements: [] });
  expect(claims.flatMap((claim) => reportedDates(claim.timing))).toHaveLength(
    98,
  );
  expect(claims.flatMap((claim) => possibleDates(claim.timing))).toHaveLength(
    1,
  );
  expect(
    claims.filter((claim) => claim.sourceStatus === "requested-unapproved"),
  ).toHaveLength(4);
  expect(
    claims.every(
      (claim) =>
        claim.sections === null &&
        !claim.audience.reviewed &&
        claim.publicationStatus === "approved-for-public",
    ),
  ).toBe(true);
  expect(
    publicExams!.sources.every(
      (source) =>
        !source.checksum &&
        !source.independentlyVerified &&
        !source.notes.length,
    ),
  ).toBe(true);
  expect(publicExams!.sourceNotes).toEqual([]);
  expect(
    [...events, ...externalEvents].every(
      (item) => item.source.verification !== "synthetic",
    ),
  ).toBe(true);
  expect(new Set([...events, ...externalEvents].map(({ id }) => id)).size).toBe(
    events.length + externalEvents.length,
  );
  const refs = await loadReferenceData();
  expect(refs.majors).toHaveLength(16);
  expect(refs.majors.map((major) => major.id)).toEqual(
    expect.arrayContaining(["bme", "ce", "che", "me"]),
  );
  expect(
    refs.organizations.every((org) => !org.id.startsWith("example-")),
  ).toBe(true);
  expect(await readEvent({ id: "example-welcome" })).toEqual({ event: null });
});

it("keeps eligible preparation and non-exam calculations independent from provisional display", async () => {
  const selected = { start: "2026-11-18", end: "2026-11-21" };
  const weekly = await readPlanningContext({
    kind: "weekly",
    window: selected,
  });
  expect(weekly.exams).toEqual([]);
  expect(
    weekly.publicExams!.exams.some((item) =>
      item.claims.some((claim) => claim.courseId === "BIOL 224"),
    ),
  ).toBe(true);
  const proposal = await readPlanningContext({
    kind: "proposal",
    range: {
      start: "2026-11-20T18:00:00-05:00",
      end: "2026-11-20T19:00:00-05:00",
    },
  });
  expect(proposal.exams).toEqual([]);
  expect(proposal.publicExams).toBeUndefined();
  expect(proposal.curriculum).toBeUndefined();
});

it("honors search, host and major filters while keeping unknown end times", async () => {
  const filtered = await readCalendar({
    window,
    filters: {
      organizationIds: ["psu-asce"],
      audience: { mode: "recommended", majorIds: ["ce"] },
    },
  });
  expect(filtered.events.map((event) => event.id)).toEqual([
    "asce-job-reception-2027",
  ]);
  expect(filtered.externalEvents).toEqual([]);
  const arena = await readCalendar({
    window,
    filters: { search: "Winter Jam" },
  });
  expect(arena.externalEvents).toMatchObject([
    {
      timeKnown: false,
      reportedStart: "2027-03-20T22:00:00.000Z",
      doorsOpen: "2027-03-20T21:00:00.000Z",
    },
  ]);
  expect(arena.externalEvents[0]).not.toHaveProperty("end");
  expect(arena.publicExams!.exams).toEqual([]);
  expect(arena.curriculum).toEqual([]);
});

it("keeps schedule-order exam numbers stable across range, search, and planner reads", async () => {
  const selected = { start: "2026-12-02", end: "2026-12-03" };
  const title = "CHEM 212 Exam 3";
  const result = await readCalendar({
    window: selected,
    filters: { search: title },
  });
  expect(result.publicExams!.exams).toMatchObject([
    {
      title,
      scheduleOrderNumber: 3,
      claims: [{ designation: "Evening exam — designation not supplied" }],
    },
  ]);
  const weekly = await readPlanningContext({
    kind: "weekly",
    window: selected,
  });
  expect(weekly.publicExams!.exams).toContainEqual(
    result.publicExams!.exams[0],
  );

  const eTesting = await readCalendar({
    window,
    filters: { search: "BIOL 224 Exam 3" },
  });
  expect(eTesting.publicExams!.exams).toMatchObject([
    {
      title: "BIOL 224 Exam 3",
      claims: [{ designation: "eTesting Exam 3" }],
    },
  ]);
  expect(eTesting.publicExams!.exams[0].scheduleOrderNumber).toBeUndefined();
});

it("identifies the sport for venue matchups and football listings", async () => {
  const result = await readCalendar({ window });
  const titles = new Map(
    result.externalEvents.map(({ id, title }) => [id, title]),
  );
  expect(titles.get("bjc-army")).toBe("PSU Women’s Basketball vs Army");
  expect(titles.get("bjc-oregon")).toBe("PSU Men’s Basketball vs Oregon");
  expect(titles.get("bjc-west-virginia-wrestling")).toBe(
    "PSU Wrestling vs West Virginia",
  );
  expect(titles.get("psu-football-2026-11-21")).toBe("PSU Football vs Rutgers");
});

it("publishes the Indiana tipoff at 6 PM Eastern with an unknown door time and end", async () => {
  const { externalEvents } = await readCalendar({
    window: { start: "2027-02-02", end: "2027-02-03" },
  });
  const game = externalEvents.find((event) => event.id === "bjc-indiana");
  expect(game).toMatchObject({
    title: "PSU Men’s Basketball vs Indiana",
    startDate: "2027-02-02",
    reportedStart: "2027-02-02T23:00:00.000Z",
    category: "athletic-event",
    geography: "Bryce Jordan Center, University Park",
    timeKnown: false,
    source: {
      url: "https://gopsusports.com/sports/mens-basketball/schedule",
      verification: "verified",
    },
  });
  expect(game?.doorsOpen).toBeUndefined();
  expect(game?.reportedEnd).toBeUndefined();
  expect(game).not.toHaveProperty("end");
  expect(game && calendarInterval(game)).toMatchObject({
    method: "historical-average",
    start: "2027-02-02T23:00:00.000Z",
    end: "2027-02-03T01:10:00.000Z",
    minutes: 130,
  });
});

it("keeps a matched exam and an estimated proposal overlap independent on the same evening", async () => {
  const date = "2026-12-02";
  const calendar = await readCalendar({
    window: { start: date, end: "2026-12-03" },
    planning: true,
  });
  expect(
    calendar.publicExams?.exams.filter(
      (exam) => exam.title === "CHEM 212 Exam 3",
    ),
  ).toHaveLength(1);
  expect(
    calendar.curriculum
      ?.find((course) => course.courseId === "CHEM 212")
      ?.requirements.map((requirement) => requirement.majorId),
  ).toEqual(["che"]);
  const range = {
    start: "2026-12-02T19:00:00-05:00",
    end: "2026-12-02T19:30:00-05:00",
  };
  const proposal = await readPlanningContext({ kind: "proposal", range });
  expect(potentialCalendarOverlaps(proposal.externalEvents, range)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: "bjc-james-madison" }),
    ]),
  );
  expect(proposal.exams).toEqual([]);
});

it("omits only the spring filing window and publishes distinct contextual fair occurrences", async () => {
  const { externalEvents } = await readCalendar({ window });
  const ids = externalEvents.map(({ id }) => id);
  expect(ids).not.toContain("psu-academic-spring-conflict-filing");
  expect(ids).toEqual(
    expect.arrayContaining([
      "psu-academic-fall-conflict-filing",
      "psu-academic-spring-break",
      "psu-academic-spring-finals",
    ]),
  );
  const fair = externalEvents.filter(
    ({ seriesId }) => seriesId === "psu-spring-involvement-fair-2027",
  );
  expect(fair).toHaveLength(2);
  for (const [index, date] of ["2027-01-12", "2027-01-13"].entries()) {
    const occurrence = fair[index];
    expect(occurrence).toMatchObject({
      id: `psu-spring-involvement-fair-${date}`,
      startDate: date,
      scope: "psu-wide",
      category: "campus-event",
      analysis: "context-only",
      source: { verification: "unverified" },
    });
    expect(calendarInterval(occurrence)).toEqual({
      method: "official",
      start: `${date}T16:00:00.000Z`,
      end: `${date}T22:00:00.000Z`,
    });
    expect(
      externalEligibility(occurrence, {
        majorIds: ["ce"],
        academicLevels: ["first"],
      }).eligible,
    ).toBe(false);
    expect(
      externalEventSchema.safeParse({
        ...occurrence,
        analysis: "broad-context",
      }).success,
    ).toBe(false);
  }
});

it.each([
  ["2026-12-04", "euc-ask-an-alum-2026-12-04", "18:00", "20:00", "ECoRE Lobby"],
  [
    "2027-02-01",
    "euc-williams-lunch-and-learn-2027-02-01",
    "17:00",
    "18:30",
    "ECoRE, 2nd floor",
  ],
])(
  "returns the %s EUC event for major, host, and category filters",
  async (date, id, start, end, location) => {
    for (const major of ["ce", "me"]) {
      const result = await readCalendar({
        window,
        filters: {
          organizationIds: ["psu-euc"],
          categories: ["career-networking"],
          audience: { mode: "recommended", majorIds: [major] },
        },
      });
      expect(result.events.find((event) => event.id === id)).toMatchObject({
        allDay: false,
        hostOrganizationIds: ["psu-euc"],
        collegeWide: true,
        category: "career-networking",
        start: `${date}T${start}:00.000Z`,
        end: `${date}T${end}:00.000Z`,
        location,
        source: { verification: "unverified" },
      });
    }
  },
);
