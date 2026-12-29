import type { Route } from 'next'

import { catalogTracks } from '@/features/lms/catalog'
import { areChallengesListed } from '@/features/module-beta/challenges/release'
import { Link } from '@/i18n/navigation'

import { BrandMark, BrandWordmark } from './BrandMark'

const learnLinks = [
  { label: 'All modules', href: '/catalog' },
  { label: 'Learning paths', href: '/paths' },
  ...(areChallengesListed ? [{ label: 'Quick challenges', href: '/challenges' }] : []),
  { label: 'My study plan', href: '/plan' },
  { label: 'My progress', href: '/progress' },
  { label: 'For programs', href: '/programs' },
]

const siteLinks = [
  { label: 'Privacy', href: '/privacy' },
  { label: 'Terms', href: '/terms' },
  { label: 'Code of conduct', href: '/community/code-of-conduct' },
]

const linkClass =
  'text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

/** The footer of the rebuilt interface. */
export function NextFooter() {
  return (
    <footer className="lms-surface border-t border-border/70 bg-muted/30" data-shell="next">
      <div className="mx-auto grid w-full max-w-[1440px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <BrandMark />
            <BrandWordmark />
          </div>
          <p className="max-w-sm text-sm leading-6 text-muted-foreground">
            Interactive education in interventional pulmonology and critical care, for clinicians in
            supervised training and practice. Educational use only: it does not replace supervision,
            local protocol or a device’s instructions for use.
          </p>
        </div>
        <nav aria-label="Subjects" className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
            Subjects
          </h2>
          <ul className="space-y-2">
            {catalogTracks.map((track) => (
              <li key={track.id}>
                <Link href={`/catalog?track=${track.id}` as Route} className={linkClass}>
                  {track.shortTitle}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Learning" className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
            Learning
          </h2>
          <ul className="space-y-2">
            {learnLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href as Route} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Site" className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-foreground">
            Site
          </h2>
          <ul className="space-y-2">
            {siteLinks.map((link) => (
              <li key={link.href}>
                <Link href={link.href as Route} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-border/70">
        <p className="mx-auto w-full max-w-[1440px] px-4 py-5 text-xs text-muted-foreground sm:px-6">
          © {new Date().getFullYear()} interventionalpulm.com
        </p>
      </div>
    </footer>
  )
}
