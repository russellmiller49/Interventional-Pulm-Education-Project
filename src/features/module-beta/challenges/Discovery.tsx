import { ArrowRight, Clock3, CalendarDays, Monitor, Smartphone } from 'lucide-react'
import type { Route } from 'next'
import Link from 'next/link'
import { challengePath, libraryPath, type Challenge } from './catalog'
import { ShareChallenge } from './ShareChallenge'
import { pilot } from './pilot'
import { screenWords } from './kit/screen'

export function Browse({ locale }: { locale: string }) {
  return (
    <Link
      className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4"
      href={('/' + locale + libraryPath) as Route}
    >
      Browse quick challenges <ArrowRight size={18} aria-hidden />
    </Link>
  )
}
export function ChallengeCard({
  item,
  locale,
  featured = false,
}: {
  item: Challenge
  locale: string
  featured?: boolean
}) {
  return (
    <section
      className={
        featured
          ? 'rounded-2xl bg-gradient-to-br from-slate-950 via-blue-950 to-teal-800 p-5 text-white shadow-sm sm:p-8'
          : 'flex flex-col rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-6'
      }
    >
      {featured && (
        <div className="mb-5 flex items-center gap-2 font-semibold text-teal-200">
          <CalendarDays size={19} aria-hidden />
          Challenge of the Week
        </div>
      )}
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
        {item.topic}
        <span className="inline-flex items-center gap-1">
          <Clock3 size={15} aria-hidden />
          {item.minutes}
        </span>
        <span className="inline-flex items-center gap-1">
          {item.screen === 'phone' ? (
            <Smartphone size={15} aria-hidden />
          ) : (
            <Monitor size={15} aria-hidden />
          )}
          {screenWords[item.screen]}
        </span>
      </p>
      <h3 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{item.title}</h3>
      <p className="mt-2 max-w-xl text-base leading-6">{item.question}</p>
      <ul
        className="mb-4 mt-3 flex flex-1 flex-wrap content-start gap-1.5"
        aria-label="What you do"
      >
        {item.skills.map((skill) => (
          <li
            key={skill}
            className={
              'rounded-full px-2.5 py-0.5 text-xs font-medium ' +
              (featured ? 'bg-white/15 text-teal-50' : 'bg-muted text-muted-foreground')
            }
          >
            {skill}
          </li>
        ))}
      </ul>
      <div className="mb-2 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link
          prefetch={false}
          className={
            'inline-flex min-h-11 items-center gap-2 rounded-lg px-4 font-semibold ' +
            (featured
              ? 'bg-teal-200 text-slate-950 hover:bg-teal-100'
              : 'bg-primary text-primary-foreground hover:bg-primary/90')
          }
          href={('/' + locale + challengePath(item)) as Route}
        >
          Start challenge <ArrowRight size={18} aria-hidden />
        </Link>
        {featured && <Browse locale={locale} />}
      </div>
      <ShareChallenge item={item} locale={locale} />
    </section>
  )
}
export function FeaturedChallenge({ locale }: { locale: string }) {
  const current = pilot()
  if (!current?.available.length) return null
  return current.featured ? (
    <ChallengeCard locale={locale} item={current.featured} featured />
  ) : (
    <div className="rounded-xl border bg-muted/30 p-5">
      <p>Have a few minutes? Work one problem in a module’s own console and see how it went.</p>
      <Browse locale={locale} />
    </div>
  )
}
