# Calendar durations and required-course relevance

## Elapsed-time reference

The calendar adds minutes to a published start instant and formats both instants in America/New_York. A source interval takes precedence. The ≈ on a card applies to its end. The game clock, door time and pre-show schedule do not establish an event’s elapsed duration.

| Competition | Observations and period | Arithmetic mean | Calendar block | Pilot events |
| --- | --- | ---: | ---: | ---: |
| College football | All 12 Rutgers regular-season games, Aug 28–Nov 29, 2025. Elapsed minutes in schedule order were 199, 214, 209, 206, 200, 201, 195, 186, 207, 203, 192, 204. [Rutgers Athletics](https://scarletknights.com/sports/football/stats/2025) | 201.3 min | 200 min | 7 |
| Men’s college basketball | Three Penn State box scores. [Minnesota, Feb 22, 2025, 130 min](https://storage.googleapis.com/gopsusports-prod/2025/02/22/pwCcXjAN5dUzBf4N4XlXGM7MBVrwTA0c048wF5g3.pdf), [Boston University, Nov 25, 2025, 130 min](https://storage.googleapis.com/gopsusports-prod/2025/11/26/6hS4giAa9wSt85R7c2ZUDICIFobKQPhdiDXauh8Z.pdf), [Michigan, Jan 6, 2026, 131 min](https://s3.us-east-2.amazonaws.com/sidearm.nextgen.sites/mgoblue.com/documents/2026/1/7/20260106-bkm-penn-state.pdf?timestamp=20260107023528) | 130.3 min | 130 min | 17 |
| Women’s college basketball | Four Penn State box scores. [Bucknell, Nov 4, 2024, 114 min](https://bucknellbison.com/documents/download/2025/3/4/WBBNotesAmericanII24-25.pdf#page=25), [Indiana, Dec 7, 2024, 100 min](https://s3.us-east-2.amazonaws.com/sidearm.nextgen.sites/iuhoosiers.com/documents/2025/3/18/3-21_NCAA_Tournament_First_Round.pdf?timestamp=20250318051907#page=35), [Michigan, Jan 8, 2026, 123 min](https://mgoblue.com/documents/download/2026/1/9/20260108-bkw-penn-state.pdf), [Purdue, Feb 4, 2026, 140 min](https://storage.googleapis.com/gopsusports-prod/2026/02/05/8BegIGV06vAMENIkPBNvLqcgLgLUyddh8lykunTV.pdf) | 119.25 min | 120 min | 5 |
| College wrestling dual | Published two-hour planning window for Penn State at Iowa, Jan 16, 2026. The club also schedules longer blocks for some duals. No measured elapsed sample. [Penn State Wrestling Club](https://pennstatewrestlingclub.org/event/dual-meet-iowa/), [club schedule](https://pennstatewrestlingclub.org/events/) | Typical duration | 120 min | 3 |
| Other scheduled events | Owner-specified calendar default, including touring exhibitions, concerts and two campus information sessions | Default | 60 min | 10 |

The historical methods use an unweighted mean rounded to the nearest five minutes. The football reference is a Big Ten team-season proxy. The basketball observations are small convenience samples of Penn State games with published elapsed times. Their means do not predict a particular opponent’s finish. The Army game uses women’s basketball metadata. The Harlem Globetrotters, Hot Wheels and tournaments have no NCAA dual or basketball classification. The pilot contains no hockey or volleyball matchup requiring an estimate. [Penn State women’s basketball schedule](https://gopsusports.com/sports/womens-basketball/schedule/season/2026-27)

The [42-row inventory](previews/calendar-durations/estimated-events.csv) lists the public ID, title, published start, derived end, method, minutes, classification and event source. The 39 regular event records already have published intervals. Among the 77 external records, 42 receive estimates and 35 retain source timing only. Academic milestones, deadlines, breaks, multi-day windows, unscheduled exams and door-only listings retain their source precision. For Movin’ On the doors and published finish are separate facts and the performance start remains unknown.

### Updating an event

Set the source start and separate doors on the existing occurrence. Use the structured sport identifier only for a verified competition and format. For a newly published interval, set the official start and end with the corresponding exclusive Eastern date bounds and `timeKnown: true`. Keep the same occurrence ID. The shared calendar interval resolver handles all views and the potential-overlap disclosure. Numerical analysis uses the original records. Day dots use canonical identities and the original date coverage, including at midnight.

## Required-course registry

The five approved machine-readable tables in `data/curriculum/2026-2027` are from dataset 1.0.0, verified December 1, 2026. All nine non-manifest file hashes matched the research manifest. The ZIP CRC check covered the self-excluded manifest. The workbook, audit and reconciliation materials remain in the original handoff. They do not enter the application bundle.

| Coverage | All reviewed campuses | University Park |
| --- | ---: | ---: |
| Engineering programs | 20 | 16 active in audience controls |
| Campus-specific required-course relationships | 172 | 101 |
| Suggested-plan placements | 252 | 181 |

The register contains 81 exact course identities, 21 courses with requirements, 122 distinct major/course pairs and 236 evidence records. The review audited 247 exclusion rows. Each source records its URL, section and verification date. The four existing production major IDs retain their organization and event relationships. Adding a program to the audience selector supplies no implicit organization membership. [Penn State College of Engineering Bulletin](https://bulletins.psu.edu/undergraduate/colleges/engineering/)

The server validates the normalized tables, joins by exact course ID, campus and catalog, and builds both indexes from the same requirement rows. Academic placements refer to requirement IDs and retain their year/semester pairs per major. The calendar response carries one curriculum summary per course in its exam window. The exam claims and their canonical IDs remain the schedule authority. Neither the private staging dataset nor an individual’s academic records enter the curriculum index.

The 32 exam courses reconcile exactly to the supplied per-course occurrence IDs and University Park major lists. Fourteen courses covering 34 of 84 occurrences have a verified core requirement. Eighteen courses covering 50 remain available without an established core match. All 84 remain outside numerical preparation. The selected planner or student major supplies context in the details dialog. A different typical year retains the major match. Environmental Engineering’s seven requirements have unknown typical placements. Earlier entering cohorts may follow different Bulletins. [Bulletin archive](https://bulletins.psu.edu/undergraduate/archive/)

For example, CHEM 212 is prescribed for Chemical Engineering. CHEM 110B has no separately verified Bulletin title and receives no CHEM 110 matches. Biology menus, alternative calculus pathways and courses required only by particular options cannot establish an exact universal requirement. Historical screening and excluded or disputed relationships stay outside the active index. [Chemical Engineering Bulletin](https://bulletins.psu.edu/undergraduate/colleges/engineering/chemical-engineering-bs/)

### Updating the index

For a new catalog, add an edition-specific directory and retain the previous tables. Review the College program, degree requirements, entrance requirements and applicable completion-campus plans. Record dated evidence before adding a course identity or requirement. Keep electives, alternatives, unresolved equivalences and individually approved substitutions in the research audit. Link each supported placement to its specific requirement, semester, year and source. Reconcile updated exam IDs and titles independently. Run the registry, calendar and public-provider tests before selecting a new edition in the provider. Stable IDs and normalized relationships can support a future database implementation.

## Visual comparison

| Surface | Before | After |
| --- | --- | --- |
| Army game in Day view | [All-day header](previews/calendar-durations/before-army-day.png) | [6 PM hourly slot](previews/calendar-durations/after-army-day.png) |
| CHEM 212 desktop list | [Former card](previews/calendar-durations/before-exam-list.png) | [Simplified card](previews/calendar-durations/after-exam-list.png) |
| CHEM 212 mobile list | [Former card](previews/calendar-durations/before-exam-mobile.png) | [Simplified card](previews/calendar-durations/after-exam-mobile.png) |

Details examples show the [women’s basketball estimate](previews/calendar-durations/after-army-details.png), [default campus-event block](previews/calendar-durations/after-workshop-details.png) and [exam curriculum and verification](previews/calendar-durations/after-exam-details.png).

## Validation notes

The locally installed and locked Next.js 16.4.1 falls in the affected range for the November security release. Production build attempts completed compilation and prerendering, then returned exit code 1 at the dependency advisory. The production browser suite ran against the emitted application and passed eight tests. Keep the production merge blocked until a separately reviewed patched dependency passes a fresh production build. [Next.js security release](https://nextjs.org/blog/november-2026-security-release)

The legacy build audit treats every private staging ID as restricted, including the 84 canonical IDs deliberately retained by the owner-approved public projection. It flagged four files containing those IDs. A local comparison against the approved export scanned 384 build files and found zero files containing restricted archive markers and zero private file trace entries. The production browser suite also verifies private preview routes return 404.
