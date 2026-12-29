# Counting visitors without an account

What the site counts about people who have not signed in, how each number is defined, and how to
switch the new version on. Signed-in activity is a separate system (`/api/analytics`) and the two
are never added together or joined.

**Current state (2026-12-29).** The code is on `claude/january-interface`. The migration
`supabase/migrations/20261229170000_guest_activity.sql` is written and rehearsed, and **not
applied**. Until it is, a deployed copy of this code keeps filling the first table
(`guest_page_visits`), and the admin card says the detailed report is not available.

## What is counted

A **visit** is one browser tab. Its id is random, kept in session storage, and gone when the tab
closes. Someone who comes back is a new visit; there is no way to tell, by design.

| Kept                         | Values                                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------------------------- |
| Pages opened, in order       | Names from a closed list (`src/lib/guest-metrics/pages.ts`), and the lesson where there is one |
| Time on screen, for each     | Whole seconds the page was visible, up to four hours                                           |
| Whether it was used          | A press or key on the page itself. Following a link or moving the focus is not use             |
| Where the visit came from    | Words from closed lists (`src/lib/guest-metrics/origin.ts`); anything else becomes `other`     |
| First page, language, layout | A page name, `en`/`es`/`zh-CN`, and whether the current or the rebuilt interface was showing   |
| Actions                      | The list in `src/lib/guest-metrics/events.ts`, each once in a visit                            |

Never sent or stored: a page address, a search term, an answer, a network address, a referring
site's name, or a `utm_` value that is not on the lists. The browser reduces everything to the lists
before it stores or sends it, and the server checks each name again against what the site has.

Not counted at all: anyone with a session, browsers that send Do Not Track or Global Privacy
Control (asked again before every report), known crawlers, and every page not on the list. That
leaves out SOCRATES, preference cards (their links carry a token), the manufacturer preview, the
beta hub, CRRT, `/critical-care` and the ICU simulator. The last three follow the rule already used
for signed-in learners in `SiteUsageTracker`.

Reports go out at 5, 30 and 60 seconds, then each minute, then every five minutes after ten, and
when the page is hidden or left. Each carries the page's totals so far, so a lost report is made
good by the next and a repeated one changes nothing.

## What the admin numbers mean

Admin → **Visitors without an account**. Complete days only, Pacific time, last 7 and last 28.

| Number                   | Definition                                                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Used                     | Pressed something on the page, or 30 visible seconds adding up every look at it. For a module, its lessons are added up too |
| Started learning         | The visit used at least one module, simulator, chapter or challenge, or opened a challenge                                  |
| Median time on screen    | The middle visit's visible time. A mean would mostly describe a few tabs left open                                          |
| Where visits came from   | The tagged source if there is one, otherwise the kind of site that linked here, otherwise **Not known**                     |
| From the home page       | Visits that began there → chose a module or challenge → opened a learning page → started learning                           |
| Finished a lesson        | Reached the end of at least one lesson or section in the module                                                             |
| Pressed “Create a free…” | The press, not a completed registration. Those are in the account figures and cannot be matched to a visit                  |
| Refused                  | Reports the server turned away as malformed or too many at once                                                             |

Rows under five visits are left out, and a share is shown only from 20 visits up. None of these
numbers shows that anybody learned anything. “Not known” is not “typed the address”: many apps and
hospital networks strip where a link was. Choosing from the home page is counted only in the rebuilt
interface, so that step reads low while the current site is showing.

## Links to share

Tag a link when it is posted, and use the same words each time:

- LinkedIn: `https://interventionalpulm.com/en?utm_source=linkedin&utm_medium=social&utm_campaign=january-2027`
- Newsletter: `https://interventionalpulm.com/en?utm_source=newsletter&utm_medium=email&utm_campaign=january-2027`
- A slide or poster QR code: `https://interventionalpulm.com/en/challenges?utm_source=qr&utm_medium=talk&utm_campaign=january-2027`
- A course handout: `https://interventionalpulm.com/en/paths?utm_source=course&utm_medium=print&utm_campaign=january-2027`

A new source, medium or campaign is one word added to `origin.ts` and a deployment. Never put a
person's or an institution's name in a tag.

## Switching it on

1. Apply `20261229170000_guest_activity.sql` (the owner, or with their go-ahead for this step). It
   only adds; the first table and its functions are untouched and keep being filled.
2. Deploy. Either order is safe.
3. Check that the admin card shows “Last report received”, open a page in a private window, and see
   it move. The figures themselves appear after midnight Pacific.
4. The privacy page changes in the same deployment. Read “Browsing without an account” first: it
   describes the lessons, order and actions now counted.

**Deletion after 13 months** runs with every stored report. For a stretch in which nobody visits, it
can also run on a schedule. This needs `pg_cron`, which was not enabled on 2026-12-28, so it is a
separate decision:

```sql
select cron.schedule('purge-guest-activity', '17 9 * * *', 'select public.purge_guest_activity()');
```

**To stop**: remove `GuestVisitTracker` from `src/app/[locale]/layout.tsx`. To go back to the first
version, revert the code; its table is up to date. In that table, visits recorded after this change
have a listed source or none (the referring host is no longer known), and a link press no longer
counts as use, so its “used” and “direct” figures shift on the day of the deployment.

## Rehearsing the migration

On an empty, disposable Postgres, never a real one:

```bash
docker run -d --rm --name ip-guest-rehearsal -e POSTGRES_HOST_AUTH_METHOD=trust -v "$PWD/supabase/migrations:/migrations:ro" -v "$PWD/scripts/guest-metrics:/rehearsal:ro" postgres:17-alpine
```

```bash
docker exec ip-guest-rehearsal psql -h 127.0.0.1 -U postgres -q -f /rehearsal/rehearsal.sql
```

```bash
docker stop ip-guest-rehearsal
```

It checks repeated and out-of-order reports, two 20-second lessons adding up to use, the small-row
rule, the home funnel, the period before, deletion at 13 months, and that no browser role can read
or write anything. Passed on 2026-12-29 (Postgres 17).

## Decisions left open

- **Recognizing a returning guest** is not built. It would need an identifier that outlives the tab,
  a consent control and new privacy text.
- **CRRT** is still left out of guest and general counts, though it is in the rebuilt catalog.
- **Audio** needs an account, so there is no guest listening to count.
