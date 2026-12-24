'use client'

import { Check as CheckIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

/** A list to pick from in the text column: one open at a time, with a mark on the ones done. */
export function Choices<T extends string>({
  items,
  current,
  done = [],
  onPick,
}: {
  items: { id: T; title: string; body?: ReactNode }[]
  current: T | null
  done?: readonly string[]
  onPick: (id: T) => void
}) {
  return (
    <div className="space-y-1.5">
      {items.map(({ id, title, body }) => {
        const open = current === id
        return (
          <button
            key={id}
            type="button"
            aria-pressed={open}
            onClick={() => onPick(id)}
            className={cn(
              'block w-full rounded-lg border px-3 py-2 text-left text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              open ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/60',
            )}
          >
            <span className="flex items-center justify-between gap-2 font-semibold">
              {title}
              {done.includes(id) && (
                <CheckIcon className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Done" />
              )}
            </span>
            {open && body && <span className="block">{body}</span>}
          </button>
        )
      })}
    </div>
  )
}
