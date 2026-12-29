import { dayMs } from './pilot'
import type { participation } from './report'

export type ChallengeReport = {
  start: number
  complete: boolean
  counts: ReturnType<typeof participation> | null
}
export function ParticipationReport({ report }: { report: ChallengeReport | null }) {
  if (!report) return null
  const { counts, start, complete } = report
  const date = (day: number) => new Date(start + day * dayMs).toISOString().slice(0, 10)
  const compare = complete && process.env.QUICK_CHALLENGES_COVERAGE_CONFIRMED === date(0)
  return (
    <section className="space-y-4 rounded-lg border bg-card p-4">
      <h2 className="text-lg font-semibold">Quick challenge pilot</h2>
      <p className="text-sm text-muted-foreground">
        {date(0)} through {date(27)} UTC · {complete ? 'Finished' : 'In progress'} · All eligible
        learners, independent of dashboard filters
      </p>
      {!counts ? (
        <p role="alert">
          Activity data unavailable. Check the migration, account exclusions and server logs.
        </p>
      ) : (
        <>
          <p>
            <strong className="text-2xl">{counts.reach}</strong> distinct learners across the
            challenge library’s courses and its debriefs
          </p>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {Object.entries({
              'Lesson or practice': counts.courses,
              'Challenge debrief': counts.explained,
              'Both formats': counts.overlap,
              'Opened a challenge': counts.opened,
              'Tried another example': counts.another,
              'Followed Learn more': counts.lesson,
            }).map(([title, count]) => (
              <div key={title}>
                <dt className="text-sm text-muted-foreground">{title}</dt>
                <dd className="text-lg font-semibold">{count}</dd>
              </div>
            ))}
          </dl>
          <p>
            {counts.returned} of {counts.eligible} learners who reached an explanation in weeks 1–3
            reached a different challenge’s explanation in a later week.
          </p>
          {compare ? (
            <p>
              Previous 28 days ({date(-28)} through {date(-1)} UTC) · {counts.previous} learners.
              Change in reach · {counts.reach - counts.previous}. {counts.newReach} challenge
              learners had no recorded course visit in that period.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Comparison pending completion and confirmation of coverage for both periods. Counts
              reflect recorded participation only.
            </p>
          )}
        </>
      )}
    </section>
  )
}
