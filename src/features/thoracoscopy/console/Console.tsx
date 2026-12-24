'use client'

import type { ComponentProps, ReactNode } from 'react'

import { cn } from '@/lib/cn'

import { SCOPES, type ScopeKind } from '../engine/scope'
import type { Session, Tool } from '../engine/session'
import type { Vec3 } from '../engine/vec'
import { VIEWS } from '../scene/ChestScene'
import { ChestView } from './ChestView'
import { KindControl, ScopeControls, ToolControls } from './Controls'
import { ScopePicture } from './ScopePicture'
import { useSnapshot } from './useSession'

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
  const shot = useSnapshot(session)
  const dusting = shot.tool === 'talc'
  const action = (down: boolean) => {
    if (session.tool === 'suction' || session.tool === 'talc') session.trigger(down)
    else if (session.tool === 'forceps' && down) {
      if (session.canTear) session.tear()
      else if (onBite) onBite()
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
        <div className="relative hidden min-h-0 flex-1 flex-col overflow-hidden rounded-2xl bg-slate-950/40 ring-1 ring-white/10 sm:flex">
          <ChestView
            session={session}
            {...chest}
            {...(dusting && { coverage: 'talc', view: VIEWS.cut, shell: 'open' })}
            className="flex-1"
          />
          {dusting && (
            <p className="pointer-events-none absolute left-2 top-2 flex gap-3 rounded-full bg-slate-950/70 px-2.5 py-1 text-xs text-slate-200">
              {(
                [
                  ['bg-white', 'Dusted'],
                  ['bg-[#f2b84b]', 'Caked'],
                  ['bg-[#6b7f92] ring-1 ring-white/50', 'Bare'],
                ] as const
              ).map(([dot, name]) => (
                <span key={name} className="flex items-center gap-1.5">
                  <span className={cn('h-2.5 w-2.5 rounded-full', dot)} aria-hidden />
                  {name}
                </span>
              ))}
            </p>
          )}
        </div>
        <div className="space-y-3 rounded-2xl bg-slate-950/60 p-3 ring-1 ring-white/10">
          {kinds.length > 1 && <KindControl session={session} kinds={kinds} />}
          {extra}
          <ScopeControls session={session} />
          {tools.length > 0 && <ToolControls session={session} tools={tools} onBite={onBite} />}
          <p className="hidden text-xs leading-5 text-slate-400 lg:block">
            Drag the picture to look around, scroll to go in and out. Keys: arrows, W S, Q E
            {SCOPES[shot.kind].bends > 0 && ', R F to bend'}, T G for the trocar
            {shot.tool !== 'none' && ', space to use the instrument'}.
          </p>
        </div>
      </div>
    </div>
  )
}
