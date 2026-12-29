import Link from 'next/link'
import type { Route } from 'next'
import { notFound } from 'next/navigation'
import { pilot } from '@/features/module-beta/challenges/pilot'
import { ChallengeCard } from '@/features/module-beta/challenges/Discovery'

export default async function Library({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  const current = pilot()
  if (!current) notFound()
  return (
    <div className="container max-w-5xl space-y-8 py-8">
      <Link className="text-sm underline" href={('/' + locale + '/development-beta') as Route}>
        ← All beta modules
      </Link>
      <div className="space-y-3">
        <h1 className="text-4xl font-bold tracking-tight">Quick challenges</h1>
        <p>
          Each one puts you in front of a module’s own console, scope or monitor with a single
          problem to work. When you finish, or ask for the expert path, you see your moves beside
          the expert’s and why they differ. Then try another case, or open the lesson it comes from.
        </p>
      </div>
      {['Bronchoscopy', 'Critical care'].map((group) => {
        const items = current.available.filter((item) => item.group === group)
        return (
          items.length > 0 && (
            <section key={group}>
              <h2 className="mb-4 text-xl font-bold">{group}</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {items.map((item) => (
                  <ChallengeCard key={item.slug} item={item} locale={locale} />
                ))}
              </div>
            </section>
          )
        )
      })}
      {!current.available.length && <p>No challenges are available right now.</p>}
    </div>
  )
}
