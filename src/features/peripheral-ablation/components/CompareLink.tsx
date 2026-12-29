import { ArrowRight } from 'lucide-react'
import type { Route } from 'next'
import Link from 'next/link'

/** The way from a lesson to the table of all energies. */
export function CompareLink() {
  return (
    <Link
      href={'/peripheral-ablation/compare' as Route}
      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary/40 px-4 text-sm font-semibold text-primary no-underline hover:bg-primary/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      Compare energies in one table
      <ArrowRight aria-hidden className="size-4" />
    </Link>
  )
}
