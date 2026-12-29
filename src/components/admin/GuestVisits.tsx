import { Eye } from 'lucide-react'

import { supabaseAdmin } from '@/lib/supabase/admin'

const DAYS = 28

interface SummaryRow {
  active_seconds: number
  page: string | null
  source: string | null
  used_visits: number
  visits: number
}

export async function GuestVisits() {
  const result = await supabaseAdmin?.rpc('guest_visit_summary', { p_days: DAYS })
  const rows = result?.error ? null : (result?.data as SummaryRow[] | null | undefined)
  const total = rows?.find((row) => row.page === null && row.source === null)
  const byVisits = (a: SummaryRow, b: SummaryRow) => b.visits - a.visits
  const pages = (rows ?? []).filter((row) => row.page !== null).sort(byVisits)
  const sources = (rows ?? []).filter((row) => row.source !== null).sort(byVisits)

  return (
    <section id="guest-visits" className="space-y-4 rounded-lg border bg-card p-4">
      <header>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Eye className="h-5 w-5" aria-hidden /> Visitors without an account
        </h2>
        <p className="text-sm text-muted-foreground">
          Last {DAYS} days, separate from the signed-in figures on this page. A visit is one browser
          tab, so someone who comes back is counted again.
        </p>
      </header>
      {!rows ? (
        <p className="text-sm text-muted-foreground">Guest visit data is unavailable.</p>
      ) : !total?.visits ? (
        <p className="text-sm text-muted-foreground">No guest visits recorded yet.</p>
      ) : (
        <>
          <p className="text-sm">
            {total.visits} visits · {total.used_visits} used a page · {averageMinutes(total)} on
            screen per visit
          </p>
          <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <VisitTable caption="Guest visits by page" name="Page" rows={pages} label="page" />
            <VisitTable
              caption="Guest visits by source"
              name="Came from"
              rows={sources.slice(0, 10)}
              label="source"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Used means a click or key press on the page, or at least 30 seconds on screen. Automated
            traffic and browsers that ask not to be tracked are left out.
          </p>
        </>
      )}
    </section>
  )
}

function VisitTable({
  caption,
  label,
  name,
  rows,
}: {
  caption: string
  label: 'page' | 'source'
  name: string
  rows: SummaryRow[]
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b text-muted-foreground">
          <tr>
            {[name, 'Visits', 'Used', 'Average time'].map((heading) => (
              <th key={heading} scope="col" className="px-3 py-2 font-medium">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[label]} className="border-b last:border-b-0">
              <td className="px-3 py-2 font-medium">{row[label]}</td>
              <td className="px-3 py-2">{row.visits}</td>
              <td className="px-3 py-2">{row.used_visits}</td>
              <td className="px-3 py-2">{averageMinutes(row)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function averageMinutes(row: SummaryRow) {
  return `${(row.active_seconds / row.visits / 60).toFixed(1)} min`
}
