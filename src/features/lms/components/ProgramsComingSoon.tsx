import type { Route } from 'next'
import { ClipboardList, Eye, ListChecks, Lock, UsersRound } from 'lucide-react'

import { Link } from '@/i18n/navigation'

import { Chip, LmsPage, PageHeading, Panel, ProgressBar, linkButton } from './primitives'

const tools = [
  {
    icon: ClipboardList,
    title: 'Assign modules',
    detail: 'Give your fellows a module or a whole path, with a due date.',
  },
  {
    icon: UsersRound,
    title: 'See who has finished what',
    detail: 'One table of trainees and assignments, with the sections each has completed.',
  },
  {
    icon: ListChecks,
    title: 'Ask for every step',
    detail: 'Require that every activity in an assigned module is done before it counts.',
  },
  {
    icon: Eye,
    title: 'Clear limits on what is shared',
    detail:
      'Trainees choose to join and see what is shared. A director sees completion, never answers.',
  },
] as const

const exampleRows = [
  { name: 'Fellow A', module: 'EBUS: Guided Course', done: 18, total: 23, due: 'Due in 6 days' },
  { name: 'Fellow B', module: 'EBUS: Guided Course', done: 23, total: 23, due: 'Done' },
  { name: 'Fellow C', module: 'EBUS: Guided Course', done: 4, total: 23, due: 'Due in 6 days' },
] as const

/**
 * The program director view, before it opens. It says what is planned and that it will be a paid
 * subscription. It has no price and nothing to buy, request or sign up for, on purpose: see
 * "Program tools" in `docs/site-rebuild.md` before adding any of those.
 */
export function ProgramsComingSoon({ canOpenTools = false }: { canOpenTools?: boolean }) {
  return (
    <LmsPage>
      <PageHeading
        eyebrow={
          <span className="inline-flex items-center gap-2">
            For programs
            <Chip tone="warning">
              <Lock aria-hidden className="h-3 w-3" />
              Coming soon
            </Chip>
          </span>
        }
        title="A director’s view of your fellowship"
        lead="Tools for program directors to assign modules and follow their trainees’ progress. They will come with a paid program subscription, which is not available yet."
      />

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <ul className="space-y-5">
          {tools.map((tool) => {
            const Icon = tool.icon
            return (
              <li key={tool.title} className="flex gap-4">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon aria-hidden className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[15px] font-semibold text-foreground">
                    {tool.title}
                  </span>
                  <span className="mt-0.5 block text-sm leading-6 text-muted-foreground">
                    {tool.detail}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>

        <figure className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-6">
          <figcaption className="flex items-center justify-between gap-3 text-sm font-semibold">
            Assignment progress
            <Chip>Example</Chip>
          </figcaption>
          <ul className="mt-4 divide-y divide-border/70">
            {exampleRows.map((row) => (
              <li key={row.name} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 py-3.5">
                <span className="text-sm font-medium">{row.name}</span>
                <span className="lms-num text-xs text-muted-foreground">{row.due}</span>
                <span className="col-span-2">
                  <ProgressBar
                    done={row.done}
                    total={row.total}
                    label={`${row.name}: ${row.done} of ${row.total} lessons done`}
                    barClassName={row.done === row.total ? 'bg-emerald-500' : 'bg-primary'}
                  />
                </span>
                <span className="lms-num col-span-2 text-xs text-muted-foreground">
                  {row.module} · {row.done} of {row.total} lessons
                </span>
              </li>
            ))}
          </ul>
        </figure>
      </div>

      <Panel className="mt-10 max-w-3xl space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">Until then</h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Every module and quick challenge stays free, and each of your fellows can keep a study
          plan and their own progress with a free account. You can send them a learning path by its
          link today.
        </p>
        <Link href={'/paths' as Route} className={linkButton.secondary}>
          See the learning paths
        </Link>
      </Panel>

      {canOpenTools ? (
        <p className="mt-8 border-t border-border/70 pt-4 text-sm text-muted-foreground">
          You are a site administrator, so you can{' '}
          <Link href={'/programs?view=tools' as Route} className={linkButton.quiet}>
            open the program tools
          </Link>{' '}
          now. Nobody else can.
        </p>
      ) : null}
    </LmsPage>
  )
}
