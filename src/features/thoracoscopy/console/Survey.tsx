'use client'

import { Check as CheckIcon } from 'lucide-react'

import { cn } from '@/lib/cn'

import type { Zone } from '../engine/anatomy'
import { ZONE_NAMES } from '../engine/naming'
import {
  coated,
  type Session,
  SURVEY,
  surveyed,
  TALC_ZONES,
  type TalcZone,
} from '../engine/session'
import { useSnapshot } from './useSession'

export const TALC_NAMES: Record<TalcZone, string> = {
  ...ZONE_NAMES,
  posterior: 'Posterior wall',
  lateral: 'Lateral wall',
  anterior: 'Anterior wall',
  recess: 'Costophrenic recess',

  lung: 'Lung surface',
}

/** Regions with a bar each. Press one to be guided to what is left in it. */
function Regions<Z extends string>({
  zones,
  names,
  share,
  finished,
  active,
  onPick,
  columns,
}: {
  zones: readonly Z[]
  columns?: boolean
  names: Record<Z, string>
  share: (zone: Z) => number
  finished: string
  active?: Z | null
  onPick?: (zone: Z) => void
}) {
  return (
    <ul
      className={cn('grid gap-1.5 !pl-0 [&_li]:!m-0 [&_li]:!pl-0', columns && 'grid-cols-2')}
      style={{ listStyle: 'none' }}
    >
      {zones.map((zone) => {
        const part = share(zone)
        const done = part >= 1
        const row = (
          <>
            <span className="flex items-center justify-between gap-2">
              <span>{names[zone]}</span>
              {done ? (
                <CheckIcon className="h-4 w-4 text-emerald-600" aria-label={finished} />
              ) : (
                <span className="text-xs tabular-nums text-muted-foreground">
                  {Math.round(part * 100)}%
                </span>
              )}
            </span>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted-foreground/20">
              <span
                className={cn('block h-full rounded-full', done ? 'bg-emerald-500' : 'bg-primary')}
                style={{ width: `${part * 100}%` }}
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

/** What has been looked at, region by region. */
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
    <Regions
      zones={SURVEY}
      names={ZONE_NAMES}
      share={(zone) => surveyed(shot.seen, zone)}
      finished="Seen"
      active={active}
      onPick={onPick}
    />
  )
}

/** Where the talc has landed, region by region. */
export function TalcList({
  session,
  active,
  onPick,
}: {
  session: Session
  active?: TalcZone | null
  onPick?: (zone: TalcZone) => void
}) {
  const shot = useSnapshot(session)
  return (
    <Regions
      zones={TALC_ZONES}
      columns
      names={TALC_NAMES}
      share={(zone) => coated(shot.dust, zone)}
      finished="Dusted"
      active={active}
      onPick={onPick}
    />
  )
}
