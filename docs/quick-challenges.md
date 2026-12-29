# Quick challenges pilot

A quick challenge drops a learner into one module's own simulator with one problem to work: a few
tasks, three to six minutes. The tasks are judged from the simulator's state, not from a chosen
answer. When every task is done, or the learner asks for **Show me the expert path**, a debrief
sets what they did beside what the expert path does and teaches why. **Try another case**
loads the next variant of the same problem. **Learn more** opens the course lesson the challenge
comes from, in the existing feedback frame. Challenge state lives in React for the current visit.
It does not mark course steps complete.

This page is about the pilot in the beta hub. The rebuilt interface shows the same challenges at
`/challenges`, with its own release list and its own ending, which leads to modules: see “Quick
challenges” in `docs/site-rebuild.md`. A new challenge needs an entry in `followUps.ts`; the type
check and `followUps.test.ts` say so if it is missing.

## How a challenge is built

Each challenge lives in `src/features/module-beta/challenges/library/<slug>/`:

- `meta.ts` says what the challenge is (title, question, minutes, screen, skills, lesson,
  variants). It imports nothing, because the catalog is read by the proxy and the auth forms.
- `index.tsx` hosts the module's simulator: the module's own engine or reducer and its own
  components, mounted through the module's public pieces. A challenge does not change a module to
  suit itself; a module defect found while building one is fixed in the module, for its own
  learners too, and listed in the pull request.
- `logic.ts` (where there is one) holds the patients, the task checks and the debrief rows as pure
  functions, and `logic.test.ts` drives the expert path through the same actions the controls
  dispatch.

The shared kit in `challenges/kit/` gives every challenge the same frame: the brief, the task list
with its timer, the expert-path reveal, the debrief and its buttons, the screen notice, and the
dark token palette that module stage widgets expect (`sim.module.css`).

`ChallengePanel` loads the challenge by slug, keeps the variant in `?case=` on the panel address
(absent for the first variant), and records four actions once per visit: `open`, `explanation`
(the debrief appeared), `another` and `lesson`.

### Screens

Several simulators need room: an echo console, a 3D airway, a fluoroscopy view. Each challenge
names the narrowest screen it was built for (`phone`, `tablet` or `desktop`). Below that width
the panel says so and offers **Continue on this screen**; the share links stay visible so the
link can be sent to a larger screen. This replaces the earlier rule that every challenge works on
a phone. Only `phone` challenges are checked at 320 px.

## Release controls

The pilot is off by default. The feedback guide waits for entry into a full course with a Learn
pathway, even while the pilot is off. Reviewers can still open the guide manually. Existing
browser dismissals carry over.

1. Review each challenge with Russell: its patients, tasks, debrief rows and teaching sentences.
   The PR body lists every new learner-facing clinical sentence. No approval or teaching-number
   signature is implied by this change.
2. Check the deployed event schema and the availability of the preceding 28 days of lesson and
   practice sessions. With separate authorization, apply
   [the activity table migration](../supabase/migrations/20261220231000_quick_challenge_activity.sql).
   It creates one isolated table. Its challenge column accepts any lowercase slug of up to 64
   characters, so adding a challenge needs no migration. It leaves the existing event-type
   constraint and course progress alone.
3. In an isolated environment, set the server variable `QUICK_CHALLENGES_START` to a valid UTC date
   in `YYYY-MM-DD` form. An absent, invalid or future date keeps the library and individual routes
   closed. Configure `QUICK_CHALLENGES_EXCLUDED_IDS` privately as comma-separated account UUIDs for
   additional exclusions. The admin report also uses the dashboard's administrator exclusions.
   Check the report and write logs with authorized accounts before launch.
4. Check a shared link through sign-in, signup, confirmation and registration, plus an existing
   account and an account with a previous guide dismissal. On a tablet and a laptop, time each
   challenge from opening to its debrief, and ask fellows to describe the takeaway. On a phone,
   check the screen notice and the `phone` challenges. The minute labels are estimates.
5. Only after owner authorization, set the approved production start date and confirm the first
   invitation. Sender chooses the channel. No messages go out automatically.

## Rotation and sharing

The localized library is at `/{locale}/development-beta/challenges`. Append the slug from the
table to share a challenge. All are available on day one. Each feature lasts seven days from
midnight UTC, in catalog order. After the last week the hub links to the library and invitations
continue to work.

| Slug                           | Course                          | What the learner does                                                                                                                      | Screen  | Patients (`?case=`)                                       |
| ------------------------------ | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------- | --------------------------------------------------------- |
| `float-and-wedge`              | ICU Hemodynamics                | Floats a PA catheter on an unlabelled monitor, names each chamber from its tracing, stores an end-expiratory wedge                         | tablet  | `ventilated`, `spontaneous`, `morning-round`              |
| `stage-the-mediastinum`        | EBUS Guided                     | Picks the stations and their order on the map, reads each aspirate, chooses the route and gives the N category                             | phone   | `right-upper-lobe`, `left-upper-lobe`, `right-lower-lobe` |
| `peak-pressure-alarm`          | Mechanical Ventilation          | Runs an inspiratory hold before treating, reads peak against plateau, finds and treats the cause, repeats the hold                         | tablet  | `case-1`, `case-2`, `case-3`                              |
| `drive-without-labels`         | Bronchoscopy Foundations        | Drives the scope with labels off into three named segments and names each one                                                              | desktop | `right-lower`, `right-upper`, `left`                      |
| `read-the-circuit`             | Cardiohelp ECMO                 | Places the fault on the circuit map from the pressures, makes the first move at the console, fixes the cause and restores support          | tablet  | `case-1`, `case-2`, `case-3`                              |
| `nodule-from-the-tip`          | Peripheral Bronchoscopy Imaging | Turns the C-arm at three catheter positions to place the nodule from the tip, then says where to withdraw                                  | desktop | `set-a`, `set-b`, `set-c`                                 |
| `breath-out-of-step`           | Mechanical Ventilation          | Freezes a breath, puts the cursor where patient and ventilator part, names it, changes the one setting and watches five breaths            | tablet  | `weaning`, `after-surgery`, `pneumonia`                   |
| `left-paratracheal`            | EBUS Guided                     | Turns the EBUS scope onto the vascular landmarks, finds the left paratracheal node beside them, sweeps it and answers on the held image    | desktop | `case-1`, `case-2`, `case-3`                              |
| `time-the-balloon`             | Mechanical Circulatory Support  | Sets 1:2, names the IABP timing error from the trace, moves inflation and deflation, returns to 1:1                                        | tablet  | `case-1`, `case-2`, `case-3`                              |
| `crrt-pressure-alarm`          | CRRT                            | Reads four circuit pressures against their baselines, says which moved, puts the problem on the circuit, treats it and re-charts           | tablet  | `case-1`, `case-2`, `case-3`                              |
| `write-the-prescription`       | CRRT                            | Sets blood flow, pre- and post-filter replacement, dialysate and net removal against a patient’s goals, and rewrites after the first hours | tablet  | `case-1`, `case-2`, `case-3`                              |
| `trace-the-route`              | Branch Tracing                  | Follows an airway from a nodule to its segment on thin-slice CT, draws each division as a map, then drives the scope from that map         | desktop | `case-1`, `case-2`, `case-3`                              |
| `landmarks-from-the-esophagus` | EUS-B Guided                    | Finds and holds the vessel or organ that places each view, then says which station is in the picture and what can be reached               | desktop | `case-1`, `case-2`, `case-3`                              |
| `match-the-ct`                 | Airway Anatomy                  | Marks the scope tip on the CT, drives to a crosshair with names hidden, marks it again above the last fork and names the segment           | desktop | `case-1`, `case-2`, `case-3`                              |
| `where-am-i`                   | Bronchoscopy Foundations        | Starts lost in a rolled view, withdraws to a landmark, sets the standard view, marks the starting airway on the tree and drives back       | desktop | `case-1`, `case-2`, `case-3`                              |
| `two-arterial-lines`           | Cardiohelp ECMO                 | Draws gases at three sites on VA ECMO, says where the two circulations meet or which gas failed, and corrects it at the right control      | tablet  | `case-1`, `case-2`, `case-3`                              |
| `low-flow-alarm`               | Mechanical Circulatory Support  | Works a low-flow alarm on an Impella from wedge, echo and right-sided pressures, treats the cause and only then the P-level                | tablet  | `case-1`, `case-2`, `case-3`                              |
| `set-the-peep`                 | Mechanical Ventilation          | Measures plateau and total PEEP with holds, builds a table across settings and leaves the patient on settings that hold up                 | tablet  | `case-1`, `case-2`, `case-3`                              |
| `tool-in-lesion`               | Peripheral Bronchoscopy Imaging | Checks a needle against a nodule on fluoroscopy, tomosynthesis or cone-beam CT, calls it, and redirects when it is not inside              | desktop | `case-1`, `case-2`, `case-3`                              |

The neutral ids (`case-1`, `set-a`) are the ones whose names would give the answer away. Each
challenge's **Learn more** opens `lesson` from its `meta.ts`; a patient whose lesson differs names
it in `variantLessons`, as the left-lung patient of `drive-without-labels` does.

Use **Copy link** or **Copy message**. The link uses the current site and locale. Confirm it points
to the intended deployment before sharing. The private panel address belongs inside the feedback
frame. Feedback sent from another case records its `?case=` value. A draft keeps the page where
it began.

To withdraw a challenge, add its slug to the comma-separated server variable
`QUICK_CHALLENGES_WITHDRAWN`. The same exclusion applies to a source module withheld from the hub.
A withdrawn link offers the library and its week has no substitute. Keep the catalog mapping for
historical feedback. Removing the start date closes all pilot paths, so leave it configured for
continuing library access.

## Reading the results

The site admin dashboard shows a fixed cohort across the courses the challenges come from,
independent of dashboard filters. Each learner counts once in the union of lesson or practice
sessions and first challenge debriefs. Course home pages, assessment pages and challenge opens
alone do not qualify. Look at both format counts and their overlap to distinguish switching from
broader participation.

The activity endpoint accepts only a known challenge and one of four actions. The server attaches
the registered user and UTC date. Duplicate daily signals collapse to one row per user, challenge
and action. Collection stops after the first 28 days. Monitor server logs for
`Quick challenge activity unavailable`. Failed analytics never hold up the interaction. Never infer
zero activity from a failed write or incomplete collection.

Check the two consecutive 28-day windows for missing session coverage, challenge write failures and
exclusions. Only after this check, set `QUICK_CHALLENGES_COVERAGE_CONFIRMED` to the matching start
date. After the pilot ends this enables the baseline, change in distinct learners and count of
challenge learners without a prior recorded course visit. Otherwise leave the comparison
unresolved. Counts measure participation. Invitations and rotation can influence the result.

## Local checks

`left-paratracheal` and `landmarks-from-the-esophagus` host the EBUS course's workbench embeds,
which are not in Git: run `npm ci` in `EBUS-course/apps/web` once, then
`npm run build:socal-ebus-course`, before a browser check of them. `match-the-ct` downloads a CT preview of
about 28 MB. The full-detail CT blocks are not in Git, so a local server shows the preview alone.
The module beta Playwright configuration supplies a local start date. Follow the worktree and slot
rules in AGENTS.md, using the same date and local auth token in the server and test override. Run
each challenge's Jest tests, the module beta suite and the affected course suites. Keep real account
details and any private materials outside Git.
