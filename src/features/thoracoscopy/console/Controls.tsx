'use client'

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  type LucideIcon,
  RotateCcw,
  RotateCw,
} from 'lucide-react'
import { type ReactNode, useRef } from 'react'

import { Segmented } from '@/features/tracheostomy/lessons/controls'
import { cn } from '@/lib/cn'

import { SCOPES, type ScopeKind } from '../engine/scope'
import { type Session, TALC, type TalcNote, type Tool } from '../engine/session'
import { useSnapshot } from './useSession'

type Drive = keyof Session['drive']

/** Drives one movement for as long as it is held; a key press or a quick tap gives a single nudge. */
function Hold({
  session,
  drive,
  rate,
  label,
  icon: Icon,
  className,
  children,
}: {
  session: Session
  drive: Drive
  rate: number
  label: string
  icon: LucideIcon
  className?: string
  children?: ReactNode
}) {
  const set = (value: number) => {
    // eslint-disable-next-line react-hooks/immutability -- the session is a mutable simulation
    session.drive[drive] = value
  }
  const pressed = useRef(0)
  const nudge = () => {
    const by = rate * 0.16
    if (drive === 'right') session.aim(by, 0)
    if (drive === 'up') session.aim(0, by)
    if (drive === 'push') session.push(by)
    if (drive === 'turn') session.turn(by)
    if (drive === 'bend') session.bend(by)
    if (drive === 'sleeve') session.slide(by)
  }
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        pressed.current = event.timeStamp
        set(rate)
      }}
      onPointerUp={(event) => {
        set(0)
        // Too short a press to have moved anything yet.
        if (event.timeStamp - pressed.current < 100) nudge()
      }}
      onPointerCancel={() => set(0)}
      onLostPointerCapture={() => set(0)}
      onClick={(event) => {
        if (event.detail === 0) nudge()
      }}
      className={cn(
        'inline-flex h-9 touch-none select-none items-center justify-center gap-1.5 rounded-lg border border-white/20 px-2.5 text-xs font-medium text-slate-100 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 active:border-cyan-300 active:bg-cyan-300/25',
        className,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden />
      {children}
    </button>
  )
}

/** Swing, depth, turn and bend. */
export function ScopeControls({ session }: { session: Session }) {
  const shot = useSnapshot(session)
  const bends = SCOPES[shot.kind].bends > 0
  return (
    <div className="space-y-2">
      <div className="flex items-stretch gap-4">
        <div>
          <p className="mb-1 text-xs text-slate-300">Swing</p>
          <div className="grid grid-cols-[repeat(3,2.25rem)] gap-1">
            <Hold
              session={session}
              drive="up"
              rate={26}
              label="Look up"
              icon={ArrowUp}
              className="col-start-2 px-0"
            />
            <Hold
              session={session}
              drive="right"
              rate={-26}
              label="Look left"
              icon={ArrowLeft}
              className="col-start-1 px-0"
            />
            <Hold
              session={session}
              drive="up"
              rate={-26}
              label="Look down"
              icon={ArrowDown}
              className="px-0"
            />
            <Hold
              session={session}
              drive="right"
              rate={26}
              label="Look right"
              icon={ArrowRight}
              className="px-0"
            />
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="mb-1 flex justify-between text-xs text-slate-300">
            <span>Depth</span>
            <span className="tabular-nums text-cyan-200">
              {Math.round(shot.pose.depth / 10)} cm
            </span>
          </p>
          <div className="grid grid-cols-2 gap-1">
            <Hold
              session={session}
              drive="push"
              rate={42}
              label="Advance the scope"
              icon={ChevronsUp}
            >
              In
            </Hold>
            <Hold
              session={session}
              drive="push"
              rate={-42}
              label="Withdraw the scope"
              icon={ChevronsDown}
            >
              Out
            </Hold>
            <Hold
              session={session}
              drive="turn"
              rate={-70}
              label="Turn the scope left"
              icon={RotateCcw}
            >
              Turn
            </Hold>
            <Hold
              session={session}
              drive="turn"
              rate={70}
              label="Turn the scope right"
              icon={RotateCw}
            >
              Turn
            </Hold>
          </div>
        </div>
        {bends && (
          <div className="w-24">
            <p className="mb-1 flex justify-between text-xs text-slate-300">
              <span>Tip</span>
              <span className="tabular-nums text-cyan-200">{Math.round(shot.pose.flex)}°</span>
            </p>
            <div className="grid gap-1">
              <Hold session={session} drive="bend" rate={60} label="Bend the tip up" icon={ArrowUp}>
                Bend up
              </Hold>
              <Hold
                session={session}
                drive="bend"
                rate={-60}
                label="Bend the tip down"
                icon={ArrowDown}
              >
                Down
              </Hold>
            </div>
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 text-xs text-slate-300">
        <span className="flex-1">
          Trocar{' '}
          <span className="tabular-nums text-cyan-200">
            {(shot.pose.sleeve / 10).toFixed(1)} cm in
          </span>
        </span>
        <Hold
          session={session}
          drive="sleeve"
          rate={-20}
          label="Pull back the trocar"
          icon={ChevronsDown}
          className="h-8"
        >
          Pull back
        </Hold>
        <Hold
          session={session}
          drive="sleeve"
          rate={20}
          label="Advance the trocar"
          icon={ChevronsUp}
          className="h-8"
        >
          Advance
        </Hold>
      </div>
    </div>
  )
}

const TALC_NOTES: Record<NonNullable<TalcNote>, string> = {
  pain: 'The patient is in pain and moving. Give analgesia before you go on.',
  empty: 'All 4 g given.',
  fluid: 'Suction the last of the fluid first. Talc does not reach pleura under it.',
  lung: 'The lung is up against the wall. Let it fall, so talc can pass.',
  cloud: 'White-out. Stop, let it settle, then look at what you covered.',
}

const ACTION =
  'h-9 flex-1 touch-none select-none whitespace-nowrap rounded-lg bg-cyan-300 px-3 text-sm font-semibold text-slate-950 hover:bg-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white aria-disabled:bg-slate-600 aria-disabled:text-slate-300'

/** Bottle, trigger and analgesia. */
function TalcControls({ session }: { session: Session }) {
  const shot = useSnapshot(session)
  const left = TALC.grams - shot.talcUsed
  const spraying = session.active
  const stop = left <= 0
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-disabled={stop}
          onClick={() => {
            if (!stop) session.trigger(!spraying)
          }}
          className={cn(ACTION, spraying && 'bg-white hover:bg-slate-100')}
        >
          {spraying ? 'Stop' : 'Spray talc'}
        </button>
        {!shot.analgesia && (
          <button
            type="button"
            onClick={() => session.giveAnalgesia()}
            className="h-9 whitespace-nowrap rounded-lg border border-white/25 px-3 text-sm font-semibold text-slate-100 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            {' '}
            Give more analgesia{' '}
          </button>
        )}
        <span className="flex items-center gap-1.5 text-sm tabular-nums text-slate-200">
          <span
            className="relative h-7 w-3 overflow-hidden rounded-sm ring-1 ring-white/40"
            aria-hidden
          >
            <span
              className="absolute inset-x-0 bottom-0 bg-white"
              style={{ height: `${(left / TALC.grams) * 100}%` }}
            />
          </span>
          {left.toFixed(1)} g left
        </span>
      </div>
      <p className="min-h-5 text-sm leading-5 text-amber-200" aria-live="polite">
        {shot.talcNote && TALC_NOTES[shot.talcNote]}
      </p>
    </div>
  )
}

const TOOL_NAMES: Record<Tool, string> = {
  none: 'Look',
  suction: 'Suction',
  forceps: 'Forceps',
  talc: 'Talc',
}

/** The working channel: what is in it, and the button that uses it. */
export function ToolControls({
  session,
  tools,
  onBite,
}: {
  session: Session
  tools: Tool[]
  onBite?: () => void
}) {
  const shot = useSnapshot(session)
  const press = (active: boolean) => {
    // eslint-disable-next-line react-hooks/immutability -- the session is a mutable simulation
    session.active = active
  }
  const action = ACTION
  const held = shot.tool === 'suction'
  return (
    <div className="space-y-2">
      {tools.length > 1 && (
        <Segmented
          label="In the channel"
          value={shot.tool}
          options={tools.map((id) => ({ id, label: TOOL_NAMES[id] }))}
          onChange={(tool) => session.setTool(tool)}
        />
      )}
      {held && (
        <Segmented
          label="Suction with"
          value={shot.catheter ? 'catheter' : 'scope'}
          options={[
            { id: 'scope', label: 'The scope' },
            { id: 'catheter', label: 'A catheter, scope out' },
          ]}
          onChange={(way) => session.setCatheter(way === 'catheter')}
        />
      )}
      <div className="flex items-center gap-2">
        {held && (
          <button
            type="button"
            className={action}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId)
              press(true)
            }}
            onPointerUp={() => press(false)}
            onPointerCancel={() => press(false)}
            onLostPointerCapture={() => press(false)}
            onKeyDown={(event) => {
              if (event.key === ' ' || event.key === 'Enter') press(true)
            }}
            onKeyUp={() => press(false)}
            onBlur={() => press(false)}
          >
            Hold to suction
          </button>
        )}
        {shot.tool === 'forceps' && (
          <button
            type="button"
            className={action}
            aria-disabled={!session.canBite && !session.canTear}
            onClick={() => {
              if (session.canTear) session.tear()
              else if (onBite) onBite()
              else session.bite()
            }}
          >
            {session.canTear
              ? 'Open the septum'
              : session.canBite
                ? 'Take the biopsy'
                : session.barred
                  ? 'Go around the adhesion'
                  : 'Move closer'}
          </button>
        )}
        {shot.fog > 0.12 && (
          <button
            type="button"
            onClick={() => session.wipe()}
            className="h-9 whitespace-nowrap rounded-lg border border-white/25 px-3 text-sm font-semibold text-slate-100 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Wipe the lens
          </button>
        )}
        {session.canTear && shot.opening !== null && (
          <span className="whitespace-nowrap text-sm tabular-nums text-slate-200">
            {Math.round(shot.opening * 100)}% of the way through
          </span>
        )}
        {shot.tool === 'suction' && (
          <span className="text-sm tabular-nums text-slate-200">
            {(shot.drained / 1000).toFixed(1)} L out
          </span>
        )}
      </div>
      {shot.tool === 'talc' && <TalcControls session={session} />}
    </div>
  )
}

export function KindControl({ session, kinds }: { session: Session; kinds: ScopeKind[] }) {
  const shot = useSnapshot(session)
  return (
    <Segmented
      label="Scope"
      value={shot.kind}
      options={kinds.map((id) => ({ id, label: SCOPES[id].name }))}
      onChange={(kind) => session.setKind(kind)}
    />
  )
}
