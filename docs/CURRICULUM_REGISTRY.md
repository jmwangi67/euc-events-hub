# University Park curriculum registry

The student calendar and organization planner use the University Park edition of the supplied 2026–2027 undergraduate curriculum index. The owner supplied dataset version 2.0.0 in `euc-up-curriculum-index-2026-2027.zip`. Its research was verified December 1, 2026, with the campus scope and academic-year lookup revised December 2. The ZIP passed its CRC checks, the ten manifest digests matched, and the review workbook contained all eleven declared sheets. The six canonical JSON tables are preserved byte for byte. The supporting workbook, reconciliation, exclusions and research report remain in the supplied archive.

## Coverage

| Item | Count |
| --- | ---: |
| University Park programs | 16 |
| Canonical course identities | 69 |
| Courses with a verified universal requirement | 21 |
| Major/course requirements | 101 |
| Academic-year rows | 95 |
| Supporting semester placements | 181 |
| Requirements with no verified year | 7 |
| Research source records | 189 |
| Exclusion audit rows | 161 |
| Pilot exam courses and occurrences | 32 courses, 84 occurrences |
| Pilot exams with a core requirement match | 14 courses, 34 occurrences |
| Pilot exams without an established match | 18 courses, 50 occurrences |

The 21 required courses comprise ten MATH, seven CHEM and four PHYS identities. Exact course IDs preserve suffixes. The registry keeps electives, alternatives and option-specific requirements out of active relevance. CHEM 110B remains distinct from CHEM 110 and has no separately verified Bulletin title. CHEM 212 is prescribed for Chemical Engineering. [Chemical Engineering Bulletin](https://bulletins.psu.edu/undergraduate/colleges/engineering/chemical-engineering-bs/chemical-engineering-bs_programrequirementstext.pdf#page=1)

The seven Environmental Engineering requirements have no verified year placement in the supplied edition. Architectural Engineering’s MATH 220 has verified placements in Year 2 spring and Year 3 fall. Both years qualify as typical, and each term stays paired with its year. The reviewed unresolved calculus alternatives remain excluded, including the Computer Engineering and Computer Science base versus honors pathways. [Environmental Engineering Bulletin](https://bulletins.psu.edu/undergraduate/colleges/engineering/environmental-engineering-bs/), [Architectural Engineering Bulletin](https://bulletins.psu.edu/undergraduate/colleges/engineering/architectural-engineering-bae/#suggestedacademicplantext)

## How the lookup works

- `majors.json` contains stable EUC IDs, degree designations and Bulletin completion-campus plan codes. The four existing production IDs remain `bme`, `ce`, `che` and `me`. The 12 new records supply planning and student filter options. Existing organization affiliations and event targeting retain their recorded IDs.
- `courses.json` defines exact course identities and approved title evidence. `required-courses.json` supplies universally required major/course/campus/catalog relationships and identifies published entrance-to-major requirements.
- `academic-years.json` is the primary match for year relevance. `academic-placements.json` supports each year with the verified terms and plan records. The registry validates full coverage, year/status agreement, references and matching campus, catalog, requirement and year. A match outside a suggested semester still qualifies as typical for that year. A different year or unknown placement retains the core-major relationship.
- `sources.json` preserves dated Bulletin citations and the research scope. It includes historical context whose catalog never substitutes for the active edition.
- `lib/server/data/curriculum.ts` validates the six tables and builds both lookup directions from the same requirement records. The existing calendar query returns one projected curriculum summary per exact course in its exam window. The UI joins those summaries to the existing canonical exam claims. Audience year and major selections supply context in the details dialog.

The source reconciliation matched all 32 course rows to the canonical IDs on the calendar branch. Date options, source verification, requested dates, source-default times, public exam titles and publication status remain attached to the schedule claims. The curriculum provides academic context independently of enrollment and numerical exam preparation. Suggested timing supplies sequencing context for entrance-to-major requirements. Advising for earlier cohorts uses the applicable archived edition. [Penn State Bulletin archive](https://bulletins.psu.edu/undergraduate/archive/)

## Updating the registry

Keep editions in separate directories. Preserve stable major IDs and exact course suffixes, record the applicable completion campus, and cite the relevant requirement and published plan before adding a row. Supply the paired year and term evidence for each verified typical placement. Use unknown status where no plan evidence supports a year. Preserve alternative and disputed decisions in the research audit. Reconcile new schedule exports with the exact lookup and run the provider and registry tests. The normalized stable identifiers can support a future PostgreSQL import.

## Screenshots

- [Desktop matched exam](previews/curriculum/matched-desktop.png)
- [Mobile matched exam](previews/curriculum/matched-mobile.png)
- [Mobile unmapped exam](previews/curriculum/unmapped-mobile.png)

The same calendar also shows reviewed duration estimates. The estimate resolver uses the original event timing data independently of the curriculum registry and preparation eligibility. See [Calendar durations and required-course relevance](CALENDAR_DURATION_AND_CURRICULUM.md).
