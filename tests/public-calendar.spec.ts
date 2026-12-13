import { test, expect } from "@playwright/test";
import { openPlannerChoices } from "./helpers/planner-controls";

test("public routes ignore the fixture flag and return curated calendar data", async ({
  request,
}) => {
  const window = { start: "2026-08-01", end: "2027-10-01" };
  for (const planning of [false, true]) {
    const response = await request.post("/api/data/calendar", {
      data: { window, planning },
    });
    expect(response.ok()).toBe(true);
    const data = await response.json();
    expect(data.publicExams.exams).toHaveLength(147);
    expect(data.events.length).toBeGreaterThan(25);
    expect(data.externalEvents.length).toBeGreaterThan(35);
    expect(JSON.stringify(data)).not.toMatch(
      /Example Engineering Council|private-staging|MASTER\.docx|example-welcome/,
    );
    expect(data.exams).toEqual([]);
  }
  const detail = await request.post("/api/data/event", {
    data: { id: "example-welcome" },
  });
  expect(await detail.json()).toEqual({ event: null });
});

test("regular student calendar shows possible dates and source uncertainty on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?date=2026-11-20&view=listMonth");
  await page.getByLabel("Search events", { exact: true }).fill("BIOL 224");
  const possible = page.getByRole("button", {
    name: /BIOL 224 Exam 3.*Possible additional date/,
  });
  await expect(possible).toBeVisible();
  await possible.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Alternative testing dates");
  await expect(dialog).toContainText("Possible additional date");
  await expect(dialog).toContainText("Time unknown");
  await expect(dialog).toContainText(
    "Source-reported, not independently verified",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(possible).toBeFocused();
});

test("public planner shows provisional exams and restores weekly focus across compact resizing", async ({
  page,
}) => {
  await page.goto("/planner?date=2026-11-18");
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /^PSU Men’s Basketball vs IU Indy/ }),
  ).not.toContainText("≈");
  await expect(
    page.getByRole("button", {
      name: /BIOL 224 Exam 3.*Possible additional date/,
    }),
  ).toBeVisible();
  const summary = page.getByRole("button", {
    name: /^Weekly summary: Nov 15, 2026/,
  });
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toContainText(
    "Reported exam occurrences",
  );
  await page.setViewportSize({ width: 390, height: 1000 });
  await expect(page.locator(".fc-listMonth-view")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(summary).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("Indiana shows the corrected tipoff and labels the derived end", async ({
  page,
}) => {
  await page.goto("/?date=2027-02-02&view=listMonth&q=Indiana");
  const game = page.getByRole("button", {
    name: /^PSU Men’s Basketball vs Indiana/,
  });
  await expect(game).toHaveCount(1);
  await expect(game).toContainText("6–8:10 PM");
  await game.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Estimated end");
  await expect(dialog).toContainText("8:10 PM");
  await expect(dialog).toContainText(
    "The organizer has not specified an official end time.",
  );
  await expect(dialog.getByText("Doors open", { exact: true })).toHaveCount(0);
  await expect(
    dialog.getByRole("link", { name: /Source \(new tab\)/ }),
  ).toHaveAttribute(
    "href",
    "https://gopsusports.com/sports/mens-basketball/schedule",
  );
});

test("career and arena occurrences display accurate times and provenance", async ({
  page,
}) => {
  await page.goto("/?date=2027-02-10&view=listMonth");
  await expect(
    page.getByRole("button", { name: /Engineering Career Fair.*1:00–6:00 PM/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: /Chemical Engineering Networking Reception/,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Breaking Benjamin/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(
    "The organizer has not specified an official end time.",
  );
  await expect(dialog).toContainText("Estimated end");
  await expect(dialog).toContainText("Default one-hour calendar block");
  await expect(dialog).toContainText("7:30 PM");
  await expect(dialog).toContainText("Doors open");
  await expect(dialog.getByRole("link", { name: /Source/ })).toHaveAttribute(
    "href",
    /bjc\.psu\.edu/,
  );
});

test("public titles identify the sport and the exam number", async ({
  page,
}) => {
  await page.goto("/?date=2026-12-02&view=listMonth");
  const exam = page.getByRole("button", { name: /^CHEM 212 Exam 3\./ });
  await expect(exam).toBeVisible();
  await exam.click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("heading", { name: "CHEM 212 Exam 3", exact: true }),
  ).toBeVisible();
  await expect(dialog).toContainText("Exam number follows the order of dates");
  await page.keyboard.press("Escape");

  const army = page.getByRole("button", {
    name: /^PSU Women’s Basketball vs Army\./,
  });
  await expect(army).toBeVisible();
  await army.click();
  await expect(
    dialog.getByRole("heading", {
      name: "PSU Women’s Basketball vs Army",
      exact: true,
    }),
  ).toBeVisible();
});

test("curriculum evidence accompanies a public exam without changing its schedule", async ({
  page,
}) => {
  await page.goto("/?date=2026-12-02&view=listMonth&majors=che&q=CHEM%20212");
  await page.getByRole("button", { name: /^CHEM 212 Exam 3/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("link", { name: "Organic Chemistry II", exact: true }),
  ).toHaveAttribute("href", /bulletins\.psu\.edu/);
  await expect(dialog).toContainText(
    "Core requirement for the selected audience",
  );
  await expect(dialog).toContainText("2026-2027 Bulletin");
  await expect(dialog).toContainText(
    "Source-reported, not independently verified",
  );
  await expect(dialog).toContainText("6:15–7:30 PM");

  await page.setViewportSize({ width: 375, height: 844 });
  await page.goto("/?date=2026-11-10&view=listMonth&q=CHEM%20110B");
  await page.getByRole("button", { name: /^CHEM 110B Exam 3/ }).click();
  await expect(dialog).toContainText(
    "Core curriculum relevance has not been established for the indexed engineering programs.",
  );
  await expect(dialog).toContainText(
    "excluded from numerical exam preparation",
  );
  await expect(
    dialog.getByRole("link", { name: /Chemical Engineering/ }),
  ).toHaveCount(0);
});

test("planner uses the selected year even when the exam occurs outside the suggested semester", async ({
  page,
}) => {
  await page.goto("/planner?date=2026-11-05");
  await openPlannerChoices(page);
  await page
    .getByLabel("Architectural Engineering (AE)", { exact: true })
    .check();
  await page
    .getByRole("button", { name: "Underclassmen", exact: true })
    .click();
  await page.getByLabel("First year", { exact: true }).uncheck();
  await page.getByRole("button", { name: "List", exact: true }).click();
  const exam = page.getByRole("button", { name: /^MATH 220 Exam 2/ });
  await exam.click();
  const dialog = page.getByRole("dialog");
  const ae = dialog
    .getByRole("listitem")
    .filter({ hasText: "Architectural Engineering" });
  await expect(ae).toContainText("Year 2, spring");
  await expect(ae).toContainText("Year 3, fall");
  await expect(ae).toContainText("Selected major and typical year");
  await page.keyboard.press("Escape");
  await page.getByLabel("Second year", { exact: true }).uncheck();
  await page.getByLabel("Fourth year", { exact: true }).check();
  await exam.click();
  await expect(ae).toContainText("Selected major, different typical year");
  await expect(dialog).toContainText(
    "Core requirement for the selected audience",
  );
});

test("public cards stay compact and disclose estimates and academic context in details", async ({
  page,
}) => {
  for (const view of ["timeGridWeek", "timeGridDay"]) {
    await page.goto("/?date=2026-12-10&view=" + view);
    const army = page
      .locator(".fc-timegrid-event")
      .filter({ hasText: "PSU Women’s Basketball vs Army" });
    await expect(army).toHaveCount(1);
    await expect(army.locator(".hourly-card")).toContainText("6–8 PM");
    await expect(army).not.toContainText("≈");
    await expect(army).toHaveAccessibleName(/Estimated end/);
    await expect(army).not.toContainText(/end time unlisted|verified/i);
  }
  await page.goto("/?date=2026-12-02&view=timeGridDay&majors=che&q=CHEM%20212");
  const exam = page
    .locator(".hourly-card")
    .filter({ hasText: "CHEM 212 Exam 3" });
  await expect(exam).toContainText("6:15–7:30 PM");
  await expect(exam).not.toContainText(
    /source|verification|schedule order|approved/i,
  );
  await page.getByRole("button", { name: /^CHEM 212 Exam 3/ }).press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Organic Chemistry II");
  await expect(dialog).toContainText(
    "Core requirement for the selected audience",
  );
  await expect(dialog).toContainText("Source-wide default");
  await expect(dialog).toContainText("approved for public");
  await expect(dialog).toContainText(
    "Source-reported, not independently verified",
  );
  await page.setViewportSize({ width: 375, height: 844 });
  await page.keyboard.press("Escape");
  await page.goto("/?date=2026-12-02&view=listMonth");
  const provisional = page
    .getByRole("button", { name: /BIOL 114 Exam 4.*Requested, not approved/ })
    .first();
  await expect(provisional).toContainText("Time unknown");
  await expect(provisional).toContainText("Requested, not approved");
  await expect(provisional).not.toContainText(/approved for public/);
});

test("planner shows the Army estimate in 2 Weeks and flags an estimated overlap separately", async ({
  page,
}) => {
  await page.goto("/planner?date=2026-12-10");
  await page.getByRole("button", { name: "2 Weeks", exact: true }).click();
  const army = page.getByRole("button", {
    name: /^PSU Women’s Basketball vs Army/,
  });
  await expect(army).toHaveCount(1);
  await expect(army).toContainText("6–8 PM");
  await expect(army).not.toContainText("≈");

  await page.getByLabel("Proposed event title").fill("Evening planning check");
  await page.getByLabel("Start date", { exact: true }).fill("2026-12-10");
  await page.getByLabel("End date", { exact: true }).fill("2026-12-10");
  await page.getByLabel("Start time", { exact: true }).fill("19:00");
  await page.getByLabel("End time", { exact: true }).fill("19:30");
  await page
    .getByRole("button", { name: "Analyze proposal", exact: true })
    .click();
  const panel = page.locator(".conflict-panel");
  await expect(panel).toContainText(
    "Potential overlaps with estimated end times",
  );
  await expect(panel).toContainText("PSU Women’s Basketball vs Army");
  await expect(panel).toContainText("0 interval overlaps");
});

test("the Spring Involvement Fair has two timed PSU-wide occurrences in both calendars", async ({
  page,
}) => {
  for (const path of ["/", "/planner"]) {
    await page.goto(`${path}?date=2027-01-12&view=listMonth`);
    if (path === "/planner") {
      await page.getByRole("button", { name: "List", exact: true }).click();
    }
    const cards = page.getByRole("button", {
      name: /^Spring 2027 Involvement Fair/,
    });
    await expect(cards).toHaveCount(2);
    for (const [index, date] of ["Jan 12, 2027", "Jan 13, 2027"].entries()) {
      await expect(cards.nth(index)).toContainText("11 AM–5 PM");
      await expect(cards.nth(index)).toContainText("PSU-wide");
      await cards.nth(index).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toContainText(date);
      await expect(dialog).toContainText("All Penn State students");
      await expect(dialog).toContainText(
        "Alumni and Heritage Halls, HUB-Robeson Center",
      );
      await expect(dialog).toContainText("Owner-supplied schedule");
      await expect(dialog).not.toContainText("Estimated end");
      await page.keyboard.press("Escape");
    }
  }
});

test("the EUC and career filters surface both owner-supplied events across majors", async ({
  page,
}) => {
  for (const event of [
    {
      date: "2026-12-04",
      major: "me",
      search: "Ask an Alum",
      title: "Ask an Alum: How to Finish the Semester Strong",
      venue: "ECoRE Lobby",
      clock: "1:00–3:00 PM",
      description: [
        "Dale Hoffman (Electrical Engineering ’72)",
        "Zach Van Horn (Nuclear Engineering ’11, Engineering Law & Policy ’24)",
        "Mike Edwards (Industrial Engineering ’80)",
      ],
    },
    {
      date: "2027-02-01",
      major: "ce",
      search: "Williams",
      title: "EUC x Williams Lunch and Learn",
      venue: "ECoRE, 2nd floor",
      clock: "12:00–1:30 PM",
      description: [
        "Join EUC and Williams for a Lunch and Learn.",
        "Free Chick-fil-A will be provided.",
      ],
    },
  ]) {
    await page.goto(
      `/?date=${event.date}&view=listMonth&organizations=psu-euc&categories=career-networking&majors=${event.major}&q=${encodeURIComponent(event.search)}`,
    );
    await page
      .getByRole("button", { name: new RegExp(`^${event.title}`) })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(event.venue);
    await expect(dialog).toContainText(event.clock);
    await expect(dialog).toContainText("Career & Networking");
    await expect(dialog).toContainText("Engineering Undergraduate Council");
    await expect(dialog).toContainText("Owner-supplied schedule");
    for (const text of event.description)
      await expect(dialog).toContainText(text);
    await expect(dialog).not.toContainText("Estimated end");
  }
});

for (const width of [1440, 390]) {
  test.describe("Spring dates at " + width, () => {
    test.use({
      viewport: { width, height: 950 },
      timezoneId: width === 390 ? "Asia/Tokyo" : "America/Los_Angeles",
    });
    test("shows distinct sittings, course and section details without clock rows", async ({
      page,
    }) => {
      await page.goto("/?date=2027-03-02&view=listMonth");
      const dialog = page.getByRole("dialog");
      const section = page.getByRole("button", {
        name: /^CHEM 202[.]002 Exam 2/,
      });
      await expect(section).toHaveAccessibleName(/Mar 2, 2027.*Time unknown/);
      await expect(
        section.locator(".list-event-times,.event-location"),
      ).toHaveCount(0);
      await section.click();
      await expect(dialog).toContainText("Section 002");
      await expect(dialog).toContainText("Fundamentals of Organic Chemistry I");
      await expect(dialog).toContainText("instructor or syllabus");
      await expect(dialog).not.toContainText(/All day|[0-9]:[0-9]|estimated/i);
      await page.keyboard.press("Escape");
      const math = page.getByRole("button", { name: /^MATH 110 Exam 2/ });
      await expect(math).toHaveCount(2);
      await math.first().click();
      await expect(dialog).toContainText("Different section sittings");
      for (const date of ["Feb 23", "Feb 24", "Mar 4", "Mar 5"])
        await expect(dialog).toContainText(date + ", 2027");
      await page.keyboard.press("Escape");
      await page.goto("/?date=2027-03-17&view=dayGridMonth&q=PHYS%20214");
      const physics = page.getByRole("button", { name: /^PHYS 214 Exam 1/ });
      await expect(physics).toHaveAccessibleName(/Mar 17, 2027/);
      if (width === 1440)
        await page.getByRole("button", { name: "Week", exact: true }).click();
      else await expect(page.locator(".fc-listMonth-view")).toBeVisible();
      await expect(physics).toBeVisible();
      await page.getByRole("button", { name: "Day", exact: true }).click();
      await expect(physics.locator(".all-day-card")).toBeVisible();
      await expect(physics.locator(".card-first-line")).toHaveCount(0);
    });
    test("planner keeps section dates visible and year relevance independent", async ({
      page,
    }) => {
      await page.goto("/planner?date=2027-02-15");
      const math = page.getByRole("button", { name: /^MATH 220 Exam 1/ });
      await expect(math.first()).toBeVisible();
      if (width === 1440) {
        await page.getByRole("button", { name: "1 Week", exact: true }).click();
        await expect(math).toHaveCount(2);
      }
      await page.getByRole("button", { name: "Day", exact: true }).click();
      await expect(math).toHaveCount(1);
      await page.getByRole("button", { name: "List", exact: true }).click();
      await expect(math).toHaveCount(2);
      await openPlannerChoices(page);
      await page
        .getByLabel("Architectural Engineering (AE)", { exact: true })
        .check();
      await page
        .getByRole("button", { name: "Underclassmen", exact: true })
        .click();
      await math.first().click();
      await expect(page.getByRole("dialog")).toContainText(
        "Selected major and typical year",
      );
    });
  });
}
