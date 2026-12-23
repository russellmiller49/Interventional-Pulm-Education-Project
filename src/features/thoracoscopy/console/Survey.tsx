'use client'

import { Check as CheckIcon } from 'lucide-react'

import { cn } from '@/lib/cn'

import type { Zone } from '../engine/anatomy'
import { ZONE_NAMES } from '../engine/naming'
import { SURVEY, surveyed, type Session } from '../engine/session'
import { useSnapshot } from './useSession'

/** What has been looked at, region by region. Press one to be guided to what is left in it. */
export function SurveyList({
  session,
  active,
  onPick,
}: {
  session: Session
  active?: Zone | null
  onPick?: (zone: Zone) => void
}) {
  const shot = useSnapshot(session)
  return (
    <ul className="grid gap-1.5 !pl-0 [&_li]:!pl-0" style={{ listStyle: 'none' }}>
      {SURVEY.map((zone) => {
        const share = surveyed(shot.seen, zone)
        const done = share >= 1
        const row = (
          <>
            <span className="flex items-center justify-between gap-2">
              <span>{ZONE_NAMES[zone]}</span>
              {done ? (
                <CheckIcon className="h-4 w-4 text-emerald-600" aria-label="Seen" />
              ) : (
                <span className="text-xs tabular-nums text-muted-foreground">
                  {Math.round(share * 100)}%
                </span>
              )}
            </span>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted-foreground/20">
              <span
                className={cn('block h-full rounded-full', done ? 'bg-emerald-500' : 'bg-primary')}
                style={{ width: `${share * 100}%` }}
              />
            </span>
          </>
        )
        const box = cn(
          'block w-full rounded-lg border px-3 py-1.5 text-left text-sm leading-5',
          active === zone ? 'border-primary bg-primary/10' : 'border-border',
        )
        return (
          <li key={zone}>
            {onPick ? (
              <button
                type="button"
                aria-pressed={active === zone}
                onClick={() => onPick(zone)}
                className={cn(
                  box,
                  'hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                )}
              >
                {row}
              </button>
            ) : (
              <div className={box}>{row}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
