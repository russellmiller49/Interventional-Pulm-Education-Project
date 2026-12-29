import type { ReactNode } from 'react'
import { Eye } from 'lucide-react'

import { supabaseAdmin } from '@/lib/supabase/admin'

import {
  change,
  channelName,
  duration,
  guestName,
  parseGuestActivity,
  share,
  type GuestActivity,
} from './guestReport'
import { GuestTrend } from './GuestTrend'

const PERIODS = [7, 28] as const

interface FirstVersionRow {
  active_seconds: number
  page: string | null
  source: string | null
  used_visits: number
  visits: number
}

/** What people without an account do here. `docs/guest-metrics.md` defines every number. */
export async function GuestVisits() {
  const [reports, firstVersion] = await Promise.all([
    Promise.all(
      PERIODS.map(async (days) => {
        const result = await supabaseAdmin?.rpc('guest_activity_report', { p_days: days })
        return { days, activity: result?.error ? null : parseGuestActivity(result?.data) }
      }),
    ),
    supabaseAdmin?.rpc('guest_visit_summary', { p_days: 28 }),
  ])
  const rows = firstVersion?.error ? null : (firstVersion?.data as FirstVersionRow[] | null)
  const total = rows?.find((row) => row.page === null && row.source === null)

  return (
    <section id="guest-visits" className="space-y-5 rounded-lg border bg-card p-4">
      <header>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Eye className="h-5 w-5" aria-hidden /> Visitors without an account
        </h2>
        <p className="text-sm text-muted-foreground">
          Complete days, Pacific time, apart from the signed-in figures on this page. A visit is one
          browser tab, so someone who comes back is counted again.
        </p>
      </header>

      {reports.every(({ activity }) => !activity) ? (
        <p role="alert" className="text-sm">
          The detailed guest report is not available. Check that the migration
          20261229170000_guest_activity.sql has been applied, then the server log.
        </p>
      ) : (
        <>
          {reports.map(({ days, activity }) =>
            activity ? (
              <details key={days} open={days === 28} className="group border-t pt-4">
                <summary className="cursor-pointer text-base font-semibold">
                  Last {days} days
                </summary>
                <Period days={days} activity={activity} />
              </details>
            ) : null,
          )}
          <p className="text-xs text-muted-foreground">
            Started learning means the visit used a module, simulator or chapter, or opened a quick
            challenge. Used means a press on the page, other than a link, or 30 seconds on screen in
            all. It says nothing about what was learned. Rows with fewer than five visits are left
            out. Not known includes typed addresses and links whose site was not passed on.
            Automated traffic and browsers that ask not to be tracked are not counted.
          </p>
        </>
      )}

      {total?.visits ? (
        <details className="border-t pt-4 text-sm">
          <summary className="cursor-pointer text-muted-foreground">
            The count as it was before December 29, 2026
          </summary>
          <p className="mt-2">
            Last 28 days to now: {total.visits} visits, {total.used_visits} used a page,{' '}
            {duration(total.active_seconds / total.visits)} on screen on average. Kept so the two
            ways of counting can be compared. It holds only the longest look at each page.
          </p>
        </details>
      ) : null}
    </section>
  )
}

function Period({ days, activity }: { days: number; activity: GuestActivity }) {
  const { current, previous } = activity.periods
  const { actions, collection, home } = activity
  // The days before counting began are not a quiet period to compare with.
  const comparable =
    collection.first_day !== null &&
    collection.first_day <= shiftDay(activity.from, -days) &&
    previous
      ? previous
      : undefined

  if (!current) {
    return (
      <div className="mt-3 space-y-3">
        <p className="text-sm text-muted-foreground">No guest visits in these days yet.</p>
        <Collection activity={activity} />
      </div>
    )
  }

  const landings = activity.landings.slice(0, 10)
  const signups = activity.subjects.filter((row) => row.event === 'signup_select')
  return (
    <div className="mt-4 space-y-6">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Figure label="Visits" note={change(current.visits, comparable?.visits)}>
          {current.visits}
        </Figure>
        <Figure
          label="Started learning"
          note={change(current.learning, comparable?.learning)}
          detail={share(current.learning, current.visits)}
        >
          {current.learning}
        </Figure>
        <Figure label="Median time on screen">{duration(current.median_seconds)}</Figure>
        <Figure label="Pressed “Create a free account”">{actions.signup_select ?? 0}</Figure>
      </dl>

      <GuestTrend days={activity.daily} />

      <div className="grid gap-6 lg:grid-cols-2">
        <CountTable
          caption="Where visits came from"
          columns={['Source', 'Visits', 'Started learning', 'Share']}
          rows={activity.channels.map((row) => [
            channelName(row.name),
            row.visits,
            row.learning,
            share(row.learning, row.visits),
          ])}
        />
        <CountTable
          caption="First page of the visit"
          columns={['Page', 'Visits', 'Started learning', 'Share']}
          rows={landings.map((row) => [
            guestName(row.name),
            row.visits,
            row.learning,
            share(row.learning, row.visits),
          ])}
        />
        <CountTable
          caption="Campaigns"
          columns={['Campaign', 'Visits', 'Started learning', 'Share']}
          rows={activity.campaigns.map((row) => [
            row.name,
            row.visits,
            row.learning,
            share(row.learning, row.visits),
          ])}
        />
        <CountTable
          caption="From the home page"
          columns={['Step', 'Visits', 'Of those who landed']}
          rows={
            home.landed < 5
              ? []
              : [
                  ['Landed on the home page', home.landed, null],
                  ['Chose a module or challenge', home.chose, share(home.chose, home.landed)],
                  ['Opened a learning page', home.opened, share(home.opened, home.landed)],
                  ['Started learning', home.learning, share(home.learning, home.landed)],
                ]
          }
        />
      </div>

      <CountTable
        caption="What was used"
        columns={['Module', 'Visits', 'Used', 'Finished a lesson', 'Median time']}
        rows={activity.modules.map((row) => [
          `${guestName(row.name)}${row.group === 'preview' ? ' · by direct link' : ''}`,
          row.visits,
          row.used,
          row.finished,
          duration(row.median_seconds),
        ])}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <CountTable
          caption="Quick challenges"
          columns={['Step', 'Visits']}
          rows={
            (actions.challenge_open ?? 0) < 5
              ? []
              : [
                  ['Opened a challenge', actions.challenge_open],
                  ['Reached the explanation', actions.challenge_finish ?? 0],
                  ['Went on to another', actions.challenge_another ?? 0],
                  ['Followed a suggested module', actions.challenge_followup ?? 0],
                ]
          }
        />
        <CountTable
          caption="Where “Create a free account” was pressed"
          columns={['Place', 'Visits']}
          rows={signups.map((row) => [guestName(row.name), row.visits])}
        />
      </div>

      <Collection activity={activity} />
    </div>
  )
}

function shiftDay(day: string, by: number) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + by)
  return date.toISOString().slice(0, 10)
}

function Collection({ activity }: { activity: GuestActivity }) {
  const { stored, malformed, over_limit, last_stored_at, first_day } = activity.collection
  const refused = malformed + over_limit
  return (
    <p className="text-sm text-muted-foreground">
      {last_stored_at
        ? `Last report received ${new Date(last_stored_at).toLocaleString('en-US', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'America/Los_Angeles',
          })} Pacific.`
        : 'No report has been received yet.'}{' '}
      {stored} stored in these days
      {refused > 0 ? `, ${refused} refused (${over_limit} for too many at once)` : ''}.
      {first_day && first_day > activity.from ? ` Counting this way began ${first_day}.` : ''}
    </p>
  )
}

function Figure({
  label,
  detail,
  note,
  children,
}: {
  label: string
  detail?: string | null
  note?: string | null
  children: ReactNode
}) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd>
        <span className="text-2xl font-semibold">{children}</span>
        {detail ? <span className="ms-2 text-sm text-muted-foreground">{detail}</span> : null}
        {note ? <span className="block text-xs text-muted-foreground">{note}</span> : null}
      </dd>
    </div>
  )
}

function CountTable({
  caption,
  columns,
  rows,
}: {
  caption: string
  columns: readonly string[]
  rows: readonly (readonly (string | number | null)[])[]
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="pb-2 text-left font-medium">{caption}</caption>
        <thead className="border-b text-muted-foreground">
          <tr>
            {columns.map((heading) => (
              <th key={heading} scope="col" className="px-2 py-1.5 font-medium">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-2 py-2 text-muted-foreground">
                Fewer than five visits so far.
              </td>
            </tr>
          ) : (
            rows.map(([name, ...values]) => (
              <tr key={name} className="border-b last:border-b-0">
                <th scope="row" className="px-2 py-1.5 font-medium">
                  {name}
                </th>
                {values.map((value, index) => (
                  <td key={columns[index + 1]} className="px-2 py-1.5 tabular-nums">
                    {value ?? '–'}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
