'use client'

import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@/lib/cn'

import type { ScopeKind } from '../engine/scope'
import type { Session, Tool } from '../engine/session'
import type { Vec3 } from '../engine/vec'
import { ChestView } from './ChestView'
import { KindControl, ScopeControls, ToolControls } from './Controls'
import { ScopePicture } from './ScopePicture'

export function ConsoleLoading({ failed }: { failed?: boolean }) {
  return (
    <p
      className="flex h-full min-h-[24rem] items-center justify-center p-8 text-center text-sm text-slate-200"
      role="status"
    >
      {failed
        ? 'The chest did not load. Check the connection and reload the page.'
        : 'Loading the chest…'}
    </p>
  )
}

interface ConsoleProps {
  session: Session
  kinds?: ScopeKind[]
  tools?: Tool[]
  names?: boolean
  target?: Vec3 | null
  chest?: Omit<ComponentProps<typeof ChestView>, 'session' | 'className'>
  /** Extra controls above the scope controls. */
  extra?: ReactNode
  onBite?: () => void
  compass?: boolean
}

/** Scope picture, chest and controls on one screen. */
export function Console({
  session,
  kinds = [],
  tools = [],
  names,
  target,
  chest,
  extra,
  onBite,
  compass,
}: ConsoleProps) {
  const action = () => {
    if (session.tool === 'forceps') {
      if (onBite) onBite()
      else session.bite()
    }
  }
  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3 lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(19rem,1fr)] lg:gap-4 lg:p-4 [container-type:size]">
      <div className="flex min-h-0 items-center justify-center">
        <ScopePicture
          session={session}
          names={names}
          target={target}
          compass={compass}
          onAction={action}
          className={cn('w-[min(100%,52cqh)] lg:w-[min(100%,calc(100cqh-2rem))]')}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3">
        <ChestView
          session={session}
          {...chest}
          className="hidden flex-1 overflow-hidden rounded-2xl bg-slate-950/40 ring-1 ring-white/10 sm:block"
        />
        <div className="space-y-3 rounded-2xl bg-slate-950/60 p-3 ring-1 ring-white/10">
          {kinds.length > 1 && <KindControl session={session} kinds={kinds} />}
          {extra}
          <ScopeControls session={session} />
          {tools.length > 0 && <ToolControls session={session} tools={tools} onBite={onBite} />}
          <p className="hidden text-xs leading-5 text-slate-400 lg:block">
            On the picture: drag toward what you want to see, scroll to go in and out. Keys: arrows,
            W S, Q E.
          </p>
        </div>
      </div>
    </div>
  )
}
