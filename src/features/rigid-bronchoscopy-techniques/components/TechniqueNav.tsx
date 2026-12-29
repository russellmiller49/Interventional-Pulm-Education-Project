import type { Route } from 'next'
import Link from 'next/link'

import { rigidCourse } from '@/features/rigid-bronchoscopy/course/course'

/** Links back to the rigid bronchoscopy course. */
export function TechniqueNav() {
  return (
    <nav aria-label={`${rigidCourse.name} sections`} className="container flex flex-wrap gap-1">
      {rigidCourse.tabs.map(({ href, label }) => (
        <Link
          key={href}
          href={href as Route}
          className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
