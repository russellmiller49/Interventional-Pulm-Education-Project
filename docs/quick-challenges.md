# Quick challenges pilot

One decision and its explanation complete a challenge. **Show explanation** counts the same as choosing an answer. **Try another** opens one optional example. **Learn more** opens the matching course lesson in the existing feedback frame. Challenge choices live in React state for the current visit. They do not mark course steps complete.

## Release controls

The pilot is off by default. The feedback guide now waits for entry into a full course with a Learn pathway, even while the pilot is off. Reviewers can still open the guide manually. Existing browser dismissals carry over.

1. Review the four pairs, their teaching language, keyed answers, annotations and simulated values with Russell. Verify the airway outlines in both orientations and the EBUS references at phone size. No approval or teaching-number signature is implied by this change.
2. Check the deployed event schema and the availability of the preceding 28 days of lesson and practice sessions. With separate authorization, apply [the activity table migration](../supabase/migrations/20261220231000_quick_challenge_activity.sql). It creates one isolated table. It leaves the existing event-type constraint and course progress alone.
3. In an isolated environment, set the server variable `QUICK_CHALLENGES_START` to a valid UTC date in `YYYY-MM-DD` form. An absent, invalid or future date keeps the library and individual routes closed. Configure `QUICK_CHALLENGES_EXCLUDED_IDS` privately as comma-separated account UUIDs for additional exclusions. The admin report also uses the dashboard’s administrator exclusions. Check the report and write logs with authorized accounts before launch.
4. Check a shared link through sign-in, signup, confirmation and registration, plus an existing account and an account with a previous guide dismissal. On iOS Safari and Android Chrome, time sign-in separately from opening a case through its explanation. Ask fellows to describe the takeaway. Verify text enlargement, rotation, keyboard focus, image retry and the course link. The 2–3 minute label is an estimate.
5. Only after owner authorization, set the approved production start date and confirm the first invitation. Sender chooses the channel. No messages go out automatically.

## Rotation and sharing

The localized library is at `/{locale}/development-beta/challenges`. Append the slug from the table to share a case. All four are available on day one. Each feature lasts seven days from midnight UTC. After day 28 the hub links to the library and invitations continue to work.

| Week | Slug                 | Primary and optional example                                 | Related lesson              |
| ---- | -------------------- | ------------------------------------------------------------ | --------------------------- |
| 1    | `find-the-opening`   | Right main bronchus, upright then turned                     | Right-sided survey          |
| 2    | `name-the-tracing`   | RV and PA recognition examples                               | Waveform interpretation     |
| 3    | `locate-the-station` | Station 7 and station 4R teaching references                 | Station-specific anatomy    |
| 4    | `read-the-breath`    | Predict flow, then compare time to exhale in a different run | Expiration and air trapping |

Use **Copy link** or **Copy message**. The link uses the current site and locale. Confirm it points to the intended deployment before sharing. The private panel address belongs inside the feedback frame. Feedback on the optional example records `?case=second`. A draft keeps the page where it began.

To withdraw a case, add its slug to the comma-separated server variable `QUICK_CHALLENGES_WITHDRAWN`. The same exclusion applies to a source module withheld from the hub. A withdrawn link offers the library and its week has no substitute. Keep the catalog mapping for historical feedback. Removing the start date closes all pilot paths, so leave it configured for continuing library access.

## Reading the results

The site admin dashboard shows a fixed cohort across the four courses, independent of dashboard filters. Each learner counts once in the union of lesson or practice sessions and first challenge explanations. Course home pages, assessment pages and challenge opens alone do not qualify. Look at both format counts and their overlap to distinguish switching from broader participation.

The activity endpoint accepts only a known challenge and one of four actions. The server attaches the registered user and UTC date. Duplicate daily signals collapse to one row per user, challenge and action. Collection stops after the first 28 days. Monitor server logs for `Quick challenge activity unavailable`. Failed analytics never hold up the interaction. Never infer zero activity from a failed write or incomplete collection.

Check the two consecutive 28-day windows for missing session coverage, challenge write failures and exclusions. Only after this check, set `QUICK_CHALLENGES_COVERAGE_CONFIRMED` to the matching start date. After the pilot ends this enables the baseline, change in distinct learners and count of challenge learners without a prior recorded course visit. Otherwise leave the comparison unresolved. Returning learners reached an explanation in weeks 1–3 and a different challenge’s explanation in a later week. Counts measure participation. Invitations and rotation can influence the result.

## Teaching sources and local checks

The cases reuse the Bronchoscopy Foundations image bank and its survey outlines, ICU hemodynamics recognition examples, EBUS practice cases and station lesson text, and the ventilation story and timing experiment. The ventilation view uses the timing experiment’s alarm settings and the two course rate goals. The graph and readings come from the same fresh simulator run. The flow interpretation was checked against the [full-text discussion of auto-PEEP](https://pmc.ncbi.nlm.nih.gov/articles/PMC9678134/). No new signed values were added.

Build the embedded EBUS assets before browser checks. The module beta Playwright configuration supplies a local start date. Follow the worktree and slot rules in AGENTS.md, using the same date and local auth token in the server and test override. Run the challenge and feedback guide Jest tests, the module beta suite and the affected course suites. Keep real account details and any private materials outside Git.
