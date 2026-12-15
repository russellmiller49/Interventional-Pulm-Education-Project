# Rebuilt interface and learning-management layer

Built on the owner's request of 2026-11-29: a new interface for the site, with the beta-hub modules
listed as full modules, better organization, learner progress, focus-based recommendations, study
plans, and training programs whose directors assign modules, follow their trainees' progress and
choose whether a trainee may skip a step. **It is not live.** Everyone gets the current site until
the release stage below is changed and deployed.

## Seeing it

| Stage     | Who gets the new interface                                                              |
| --------- | --------------------------------------------------------------------------------------- |
| `off`     | Nobody. Its pages answer 404.                                                           |
| `preview` | Nobody by default. A `site_admin` can switch it on for their own browser, and off again |
| `live`    | Everyone.                                                                               |

The stage is `config/site-interface.json` (`"preview"` today). It is source-controlled, like
`config/course-availability.json`: changing it takes a rebuild and a deployment.

- **On the live site, as the owner:** Admin → Modules in development → **Preview the rebuilt
  interface** (`/en/admin/interface`) → Switch. The switch is a cookie for that browser (30 days).
  The server checks the account, not the cookie: a visitor who sets the cookie by hand still gets
  the current site, and every new page still answers 404 for them.
- **On a development server:** anyone may switch it on. With no Supabase project configured (a lane
  server), the program pages run on **sample data** held in memory, labelled as such, so the
  director screens can be seen end to end: `LOCAL_DEV_AUTH_ENABLED=1 LOCAL_DEV_AUTH_TOKEN=x npx next
dev --port 3120 --webpack`, open `/api/local-dev-auth?token=x&next=/en/admin/interface`.

What the preview changes for the viewer who has it on: the header, navigation and footer; `/` and
`/dashboard` become the learner home; the new pages below exist; a module frame's "in development"
badge is hidden. Module addresses, access rules, noindex headers and the beta feedback tools are
unchanged in every stage.

## What was built

| Area                | Where                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------- |
| Release stage       | `src/features/site-interface/`, `config/site-interface.json`, `/api/site-interface`           |
| Shell               | `src/components/shell/` (header, catalog menu, ⌘K search, account menu, mobile menu, footer)  |
| Catalog             | `src/features/lms/catalog/` (27 modules, 6 tracks, 6 learning paths, 7 focus areas)           |
| Progress            | `src/features/lms/progress/` (one adapter per module, activity tracker, account merge)        |
| Study plans         | `src/features/lms/plan/` (scheduling engine, calendar export)                                 |
| Step policy         | `src/features/lms/step-policy/` (policy per module, unit outcomes)                            |
| Programs            | `src/features/lms/server/` (rules, storage), `src/features/lms/programs/`, `/api/lms/*`       |
| Pages               | `/`, `/catalog`, `/catalog/[module]`, `/paths`, `/plan`, `/progress`, `/programs`, `/account` |
| Admin               | `/admin/interface` (preview switch), `/admin/programs` (director requests)                    |
| Database (not live) | `supabase/migrations/20261129120000_lms_programs_and_progress.sql` — written, **not applied** |

### What may be listed

One rule, held by `src/features/lms/catalog/catalog.test.ts`:

- a module the current public site already lists (not a draft path, not an unlisted path), or
- a module on the beta-testing hub (`hubBetaModules`).

Nothing else. A module in development that is not on the hub is never rendered, and neither is a hub
module the owner has withheld (Live Bronchoscopy Anatomy, Dolphin Bronchoscopy, Device Atlas,
Literature Atlas). The catalog states no duration or lesson count for a hub module: those are read
from the hub's own estimate and each module's own outline, so a module lane never edits the catalog.

### Progress, and what is recorded

Each module keeps its own record in the browser. An adapter reads it through the module's own code
and reports three facts per section or lesson: **opened**, **done** (the module's record says
finished or reviewed), and **every step done**. Nothing is written into a module's record.

- Stored in the browser: the above, time on screen, the last page (for Continue), the study plan.
- Saved to the account when signed in (after the migration): per module, the counts, the state of
  each section touched, time and dates. A second device then shows the same progress.
- Never stored anywhere: an answer, a choice, a score, or anything about correctness. There are no
  streaks, ranks or percent-correct.

### Training programs

- A **director** creates a program and shares its code. Creating a program needs director access,
  which a user requests under Program and a site admin approves at `/admin/programs`.
- A **trainee** joins with the code and an explicit consent (`PROGRAM_CONSENT_TEXT`), sees the
  program and their own assignments, and can leave at any time, which ends the sharing at once.
- A director sees, for their own active trainees, the progress summary **only on modules the
  program assigned to that trainee**; never unassigned modules, never answers. A site admin gets no
  access to a program's trainees by being an admin.
- Every rule is in `src/features/lms/server/service.ts` and is tested against an in-memory
  repository (`service.test.ts`). The API routes authenticate, then call it; the tables have no
  browser-role access (the `module_beta_feedback` model).

### Skip a step, or complete every step

The ten guided modules (the nine of the self-paced contract, and EUS-B Guided) let a learner
continue past a question or task without doing it. That
stays the default for everyone. A director may assign a module with **every step required**:

- the module then offers no way past a step that has not been attempted, and no reveal that stands
  in for the learner's own attempt;
- "attempted" is never "correct": a wrong answer and the use of help still never block, and nothing
  is scored;
- moving between sections from the outline stays free; a section counts as complete for the
  director only when every step in it was done.

`useStepPolicy(moduleId)` gives a module its policy; `recordUnitFinished` records that a section was
finished and how many steps were left undone. The policy is cached per browser from the learner's
own assignments. It is a teaching setting, not a security control: what a director reads is the
recorded outcome, whatever the browser showed.

## Decisions this changes

The self-paced contract of 2026-09-14 (`docs/gap-remediation/self-paced/README.md`) stays in force
except where the 2026-11-29 request says otherwise:

| Contract line (2026-09-14)                                    | Now                                                                                                                                       |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| "Do not create a cross-module progress service … or backend." | The LMS layer is one. It reads modules' records and stores summaries; it adds no grading and changes no module's storage.                 |
| A learner may always continue without doing a step.           | Still the default. A program director may require every step for their own trainees, on modules they assign.                              |
| "Do not implement a global bypass."                           | Unchanged. There is no global switch: each module reads its own policy.                                                                   |
| No scores, pass/fail, mastery, streaks, ranks.                | Unchanged, and applied to the new pages too.                                                                                              |
| A wrong answer or use of help never blocks.                   | Unchanged, including under "every step required".                                                                                         |
| Current sessions write no graded attempts.                    | Unchanged. The unit outcome is a finish and a count of undone steps, written only where the new interface is showing (see launch step 4). |

## Before launch

1. **Apply the migration** from the primary checkout, after rechecking the live objects
   (`AGENTS.md`). Until then `/api/lms/*` answers "storage unavailable": the learner pages work from
   the browser, and Program says programs are not set up.
2. **Decide each hub module's release stage.** All twelve open today by direct link, without an
   account, so a learner who follows a catalog link reaches them (checked 2026-11-29 against
   `isPublicUnlistedPath`). But each still carries its own stage constant (`unlisted-preview`,
   `draft`, `tester-preview`), a noindex header, an "in development" badge that the new interface
   only hides, and a place in `src/lib/draft-modules.ts`. Launch listing is this catalog; whether
   each module is _published_ is still the per-module decision it was, and a module whose layout
   calls `assertDraftModulesEnabled` unconditionally would answer 404 to learners if listed.
3. **Sitemap, search and robots** still describe the current site (`src/app/sitemap.ts`,
   `src/lib/site-search.ts`). The new pages are all `noindex` and sign-in only.
4. **Module copy about storage and skipping.** Hubs and finish cards say things like "your progress
   stays on this device", "only your location and topics visited are saved", "answers and skipped
   steps are not recorded" and "you can skip any question". Those stay true on the current site,
   because a learning record is written only where the new interface is showing
   (`isLearningRecordOn`). At launch they are no longer the whole truth: each module needs one
   accurate sentence (what is saved, that it is saved to the account, that a program may ask for
   every step). Each is learner-facing copy under `docs/teaching-first-rules.md` and is the
   owner's to sign off. Until then the new module page and the progress page say what is kept.
5. **Privacy and agreement text.** Saving progress to the account and sharing it with a program
   director are new uses. `PROGRAM_CONSENT_TEXT` covers the sharing at the moment of joining; the
   site privacy page and user agreement should say the same, and whether trainees are research
   subjects is a question for institutional review, not for this code.
6. **Localization.** The new shell and pages are English in every locale. The current shell is
   localized in `es` and `zh-CN`; launching as it is would be a regression for those readers.
7. **Old pages.** `/coming-soon`, the current home page, `Footer`, `Navigation`, `DesktopNav` and
   `MobileNav` are still what the current site uses. They can be removed after launch, not before.
8. **Browser suites.** The module Playwright suites run against the current interface. Run the
   systemic-UX suite once with the preview on: the new header is one 57 px row where the current one
   is 65–81 px, and every shell sized to `--site-header-height` grows by the difference.
9. **Owner walk-through** of each module with "every step required" switched on (see the limits
   below), and of the six learning paths, whose order is an editor's proposal.

## Known limits

- **Steps are held in the browser.** A trainee who clears site data, or uses a browser where the
  policy has not loaded yet, gets the default. The director's table is what records the outcome.
- **Leaving mid-section.** Bronchoscopy Foundations keeps which steps were done across visits, so
  a section left part-way and returned to can still be recorded complete. Under "every step
  required", Mechanical Ventilation and Mechanical Circulatory Support open a section at its first
  task instead of the saved place. Branch Tracing does neither yet: a lesson left between trips and
  resumed is recorded as finished with steps undone, and counts as complete when done in one visit.
- **What "attempted" means differs by module**, because each module decides it for its own step
  kinds: an answer checked, a comparison run, a goal met on the simulator, a case run to its end.
  The per-module rules are in each module's `__tests__/step-policy.test.tsx`. Two are looser than
  they sound: a Bronchoscopy Foundations case can be left after one decision, and the EUS-B lab's
  own "Show me the view" (inside the embedded lab) completes a scope task without a try.
- **Cases, practice and closing sets** outside the Learn sections are held to the policy while a
  trainee is in them, but record no outcome: a director's table is about the Learn sections.
- **The policy arriving mid-section.** A trainee who is part-way through a section when the
  assignment reaches their browser keeps the steps already passed; the finish then reports them as
  undone rather than sending the trainee back.
- **A task that cannot be done** (a lab that needs a desktop on a phone, an image that fails to
  load) holds a trainee under "every step required", because there is deliberately no way past.
- **Modules with no outline to read** (simulators, references, audio) record only that they were
  opened, and offer the learner a "Mark as done". A director sees that as the trainee's own mark.
- **Time on screen** is counted per browser while a module is visible, capped per interval. It is a
  rough figure and is labelled so.
- **Rate limiting** of join attempts is per server process.
- **Board review** progress counts chapters the learner marked complete; its chapter list is too
  large to ship to the browser, so only marked chapters are listed.
