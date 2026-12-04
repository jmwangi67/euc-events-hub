# Calendar durations and required-course relevance

## Elapsed-time reference

The calendar adds minutes to a published start instant and formats both instants in America/New_York. A source interval takes precedence. Cards show the clock range. The accessible event label and event details disclose when the end is estimated. The game clock, door time and pre-show schedule do not establish an event’s elapsed duration.

| Competition | Observations and period | Arithmetic mean | Calendar block | Pilot events |
| --- | --- | ---: | ---: | ---: |
| College football | All 12 Rutgers regular-season games, Aug 28–Nov 29, 2025. Elapsed minutes in schedule order were 199, 214, 209, 206, 200, 201, 195, 186, 207, 203, 192, 204. [Rutgers Athletics](https://scarletknights.com/sports/football/stats/2025) | 201.3 min | 200 min | 7 |
| Men’s college basketball | Three Penn State box scores. [Minnesota, Feb 22, 2025, 130 min](https://storage.googleapis.com/gopsusports-prod/2025/02/22/pwCcXjAN5dUzBf4N4XlXGM7MBVrwTA0c048wF5g3.pdf), [Boston University, Nov 25, 2025, 130 min](https://storage.googleapis.com/gopsusports-prod/2025/11/26/6hS4giAa9wSt85R7c2ZUDICIFobKQPhdiDXauh8Z.pdf), [Michigan, Jan 6, 2026, 131 min](https://s3.us-east-2.amazonaws.com/sidearm.nextgen.sites/mgoblue.com/documents/2026/1/7/20260106-bkm-penn-state.pdf?timestamp=20260107023528) | 130.3 min | 130 min | 17 |
| Women’s college basketball | Four Penn State box scores. [Bucknell, Nov 4, 2024, 114 min](https://bucknellbison.com/documents/download/2025/3/4/WBBNotesAmericanII24-25.pdf#page=25), [Indiana, Dec 7, 2024, 100 min](https://s3.us-east-2.amazonaws.com/sidearm.nextgen.sites/iuhoosiers.com/documents/2025/3/18/3-21_NCAA_Tournament_First_Round.pdf?timestamp=20250318051907#page=35), [Michigan, Jan 8, 2026, 123 min](https://mgoblue.com/documents/download/2026/1/9/20260108-bkw-penn-state.pdf), [Purdue, Feb 4, 2026, 140 min](https://storage.googleapis.com/gopsusports-prod/2026/02/05/8BegIGV06vAMENIkPBNvLqcgLgLUyddh8lykunTV.pdf) | 119.25 min | 120 min | 5 |
| College wrestling dual | Published two-hour planning window for Penn State at Iowa, Jan 16, 2026. The club also schedules longer blocks for some duals. No measured elapsed sample. [Penn State Wrestling Club](https://pennstatewrestlingclub.org/event/dual-meet-iowa/), [club schedule](https://pennstatewrestlingclub.org/events/) | Typical duration | 120 min | 3 |
| Other scheduled events | Owner-specified calendar default, including touring exhibitions, concerts and two campus information sessions | Default | 60 min | 10 |

The historical methods use an unweighted mean rounded to the nearest five minutes. The football reference is a Big Ten team-season proxy. The basketball observations are small convenience samples of Penn State games with published elapsed times. Their means do not predict a particular opponent’s finish. The Army game uses women’s basketball metadata. The Harlem Globetrotters, Hot Wheels and tournaments have no NCAA dual or basketball classification. The pilot contains no hockey or volleyball matchup requiring an estimate. [Penn State women’s basketball schedule](https://gopsusports.com/sports/womens-basketball/schedule/season/2026-27)

The [42-row inventory](previews/calendar-durations/estimated-events.csv) lists the public ID, title, published start, derived end, method, minutes, classification and event source. The 41 regular event records already have published intervals. Among the 78 external records, 42 receive estimates and 36 retain source timing only. Academic milestones, deadlines, breaks, multi-day windows, unscheduled exams and door-only listings retain their source precision. For Movin’ On the doors and published finish are separate facts and the performance start remains unknown.

### Updating an event

Set the source start and separate doors on the existing occurrence. Use the structured sport identifier only for a verified competition and format. For a newly published interval, set the official start and end with the corresponding exclusive Eastern date bounds and `timeKnown: true`. Keep the same occurrence ID. The shared calendar interval resolver handles all views and the potential-overlap disclosure. Numerical analysis uses the original records. Day dots use canonical identities and the original date coverage, including at midnight.

## Verified curriculum and scheduling boundaries

[University Park curriculum registry](CURRICULUM_REGISTRY.md) documents the active version 2.0.0 dataset and replaces the earlier multi-campus version 1.0.0 description. Its six canonical files retain the reviewed exact course identities, requirement relationships, independent academic-year index and supporting semester placements. The index supplies details for 34 of the 84 public exam occurrences and leaves the remaining 50 available. The public exam export still governs date, time, publication and schedule verification independently of curriculum and enrollment.

The planner reports a display estimate intersecting a proposal under **Potential overlaps with estimated end times**. The estimated interval stays outside confirmed overlaps, activity counts and numerical scheduling analysis. Public pilot exams remain outside numerical preparation. The Indiana game starts at the published 6 p.m. Eastern and uses a 130-minute estimate ending at 8:10 p.m. Eastern. Its official end and door times remain unspecified. [Penn State Athletics](https://gopsusports.com/sports/mens-basketball/schedule)

## Production previews

- [Desktop Indiana timing details](previews/calendar-durations/indiana-desktop.png)
- [Mobile Indiana timing details](previews/calendar-durations/indiana-mobile.png)
- [Desktop matched exam details](previews/curriculum/matched-desktop.png)
- [Mobile matched exam details](previews/curriculum/matched-mobile.png)
