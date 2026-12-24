'use client'

import { Canvas } from '@react-three/fiber'
import {
  type KeyboardEvent,
  type PointerEvent,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'

import { CanvasErrorBoundary } from '@/components/airway-anatomy-lesson/CanvasErrorBoundary'
import { cn } from '@/lib/cn'

import { SCOPES } from '../engine/scope'
import type { Session } from '../engine/session'
import { dot, FRONT, HEAD, sub, type Vec3 } from '../engine/vec'
import { ScopeScene } from '../scene/ScopeScene'
import { useSnapshot } from './useSession'

const AXES: { name: string; v: Vec3 }[] = [
  { name: 'Head', v: HEAD },
  { name: 'Feet', v: [0, -1, 0] },
  { name: 'Front', v: FRONT },
  { name: 'Back', v: [0, 0, -1] },
  { name: 'Ceiling', v: [-1, 0, 0] },
  { name: 'Floor', v: [1, 0, 0] },
]

/** Marks round the rim that say which way is which, and the guide to a target. */
function Rim({ session, target }: { session: Session; target?: Vec3 | null }) {
  const marks = useRef<(HTMLSpanElement | null)[]>([])
  const guide = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    let frame = 0
    const draw = () => {
      const o = session.optics()
      AXES.forEach(({ v }, i) => {
        const mark = marks.current[i]
        if (!mark) return
        const x = dot(v, o.right)
        const y = dot(v, o.up)
        const flat = Math.hypot(x, y)
        mark.style.opacity = flat > 0.62 ? String(Math.min(1, (flat - 0.62) * 6)) : '0'
        mark.style.left = `${50 + (x / Math.max(flat, 0.01)) * 45.5}%`
        mark.style.top = `${50 - (y / Math.max(flat, 0.01)) * 45.5}%`
      })
      if (guide.current) {
        guide.current.style.display = target ? '' : 'none'
        if (target) {
          const v = sub(target, o.p)
          const ahead = dot(v, o.forward)
          const x = dot(v, o.right)
          const y = dot(v, o.up)
          const edge = Math.tan((SCOPES[session.kind].field * Math.PI) / 360)
          const r = Math.hypot(x, y) / Math.max(ahead, 0.01) / edge
          const inside = ahead > 0 && r < 0.86
          const n = Math.max(Math.hypot(x, y), 0.01)
          const k = inside ? r : 0.8
          guide.current.dataset.inside = String(inside)
          guide.current.style.left = `${50 + (x / n) * k * 50}%`
          guide.current.style.top = `${50 - (y / n) * k * 50}%`
          guide.current.style.setProperty('--turn', `${Math.atan2(x, y)}rad`)
        }
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [session, target])
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {AXES.map(({ name }, i) => (
        <span
          key={name}
          ref={(node) => {
            marks.current[i] = node
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-semibold text-slate-100 ring-1 ring-white/20"
          style={{ opacity: 0 }}
        >
          {name}
        </span>
      ))}
      <span
        ref={guide}
        className="group absolute h-11 w-11 -translate-x-1/2 -translate-y-1/2"
        style={{ display: 'none' }}
      >
        <span className="absolute inset-0 hidden rounded-full border-2 border-cyan-300 shadow-[0_0_14px_rgba(103,232,249,.6)] group-data-[inside=true]:block" />
        <svg
          viewBox="0 0 24 24"
          className="absolute inset-0 hidden group-data-[inside=false]:block"
          style={{ transform: 'rotate(var(--turn))' }}
        >
          <path d="M12 2 20 14 12 11 4 14Z" fill="#67e8f9" stroke="#083344" strokeWidth={1} />
        </svg>
      </span>
    </div>
  )
}

const KEYS: Record<string, [keyof Session['drive'], number]> = {
  ArrowRight: ['right', 26],
  ArrowLeft: ['right', -26],
  ArrowUp: ['up', 26],
  ArrowDown: ['up', -26],
  w: ['push', 42],
  s: ['push', -42],
  e: ['turn', 70],
  q: ['turn', -70],
  r: ['bend', 60],
  f: ['bend', -60],
  t: ['sleeve', 20],
  g: ['sleeve', -20],
}

const CONTACT = {
  lung: 'On the lung: draw back',
  wall: 'On the wall: draw back',
  rib: 'Levering on the rib: no further',
  end: 'Fully in',
  septum: 'A septum is in the way: open it first',
  trocar: 'No further back: the trocar would come out of the pleural space',
}

interface ScopePictureProps {
  session: Session
  /** Name what the middle of the picture points at. */
  names?: boolean
  /** A place to guide the learner to. */
  target?: Vec3 | null
  /** Marks for head, feet, front and back round the rim. */
  compass?: boolean
  /** The space bar: `true` when it goes down, `false` when it comes up. */
  onAction?: (down: boolean) => void
  className?: string
}

/** The scope picture. Drag to swing, scroll to go in and out, or use the keyboard. */
export function ScopePicture({
  session,
  names = true,
  target,
  compass = true,
  onAction,
  className,
}: ScopePictureProps) {
  const root = useRef<HTMLDivElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)
  const [lost, setLost] = useState(false)
  const shot = useSnapshot(session)

  useEffect(() => {
    const node = root.current
    if (!node) return
    const wheel = (event: WheelEvent) => {
      event.preventDefault()
      session.push(Math.max(-9, Math.min(9, -event.deltaY * 0.09)))
    }
    node.addEventListener('wheel', wheel, { passive: false })
    return () => node.removeEventListener('wheel', wheel)
  }, [session])

  const stop = useCallback(() => {
    Object.assign(session.drive, { right: 0, up: 0, push: 0, turn: 0, bend: 0, sleeve: 0 })
  }, [session])
  useEffect(() => {
    window.addEventListener('blur', stop)
    return () => {
      window.removeEventListener('blur', stop)
      stop()
    }
  }, [stop])

  const key = (event: KeyboardEvent, down: boolean) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key === ' ' && onAction) {
      event.preventDefault()
      if (!event.repeat) onAction(down)
      return
    }
    const move = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key]
    if (!move) return
    event.preventDefault()
    // eslint-disable-next-line react-hooks/immutability -- the session is a mutable simulation
    session.drive[move[0]] = down ? move[1] : 0
  }
  const drag = (event: PointerEvent) => {
    if (!last.current || !root.current) return
    const scale = SCOPES[session.kind].field / root.current.clientWidth
    session.aim((event.clientX - last.current.x) * scale, (last.current.y - event.clientY) * scale)
    last.current = { x: event.clientX, y: event.clientY }
  }
  const failed = (
    <p className="flex h-full items-center justify-center p-10 text-center text-sm text-slate-300">
      The scope picture needs WebGL 2, which this browser does not offer. The text beside it
      describes what each step shows.
    </p>
  )
  const note = shot.catheter
    ? null
    : shot.contact !== 'none'
      ? CONTACT[shot.contact]
      : shot.capped
        ? 'Lens inside the trocar: advance the scope or pull the trocar back'
        : null
  return (
    <div className={cn('relative aspect-square', className)}>
      <div
        ref={root}
        tabIndex={0}
        role="application"
        aria-label="Scope picture. Arrow keys swing the scope, W and S move it in and out, Q and E turn it, R and F bend a tip that bends, T and G move the trocar in and back, and the space bar uses the instrument."
        onKeyDown={(event) => key(event, true)}
        onKeyUp={(event) => key(event, false)}
        onBlur={stop}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          last.current = { x: event.clientX, y: event.clientY }
        }}
        onPointerMove={drag}
        onPointerUp={() => {
          last.current = null
        }}
        onPointerCancel={() => {
          last.current = null
        }}
        className="absolute inset-0 cursor-grab touch-none overflow-hidden rounded-full bg-black ring-1 ring-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 active:cursor-grabbing"
      >
        {lost || typeof WebGL2RenderingContext === 'undefined' ? (
          failed
        ) : (
          <CanvasErrorBoundary fallback={failed}>
            <Canvas
              dpr={[1, 1.75]}
              gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
              onCreated={({ gl }) =>
                gl.domElement.addEventListener('webglcontextlost', () => setLost(true), {
                  once: true,
                })
              }
            >
              <Suspense fallback={null}>
                <ScopeScene session={session} />
              </Suspense>
            </Canvas>
          </CanvasErrorBoundary>
        )}
      </div>
      {shot.catheter && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-black p-12 text-center ring-1 ring-white/15">
          <p className="max-w-[17rem] text-sm leading-6 text-slate-200">
            The scope is out. A suction catheter runs down the posterior wall to the gutter. Keep
            the trocar open around it so air can enter. Watch the level in the chest view.
          </p>
        </div>
      )}
      {compass && !shot.catheter && <Rim session={session} target={target} />}
      {names && !shot.submerged && !shot.catheter && (
        <span
          className="pointer-events-none absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/70 mix-blend-difference"
          aria-hidden
        />
      )}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-[7%] flex flex-col items-center gap-1.5"
        aria-live="polite"
      >
        {note && (
          <span className="rounded-full bg-amber-300 px-3 py-1 text-xs font-semibold text-amber-950">
            {note}
          </span>
        )}
        {names && !shot.catheter && (
          <span className="rounded-full bg-black/75 px-3 py-1 text-sm font-medium text-white ring-1 ring-white/20">
            {shot.submerged
              ? 'Under the fluid'
              : shot.fog > 0.4
                ? 'Lens soiled'
                : (shot.looking?.name ?? (shot.capped ? 'Trocar' : 'Open space'))}
          </span>
        )}
      </div>
    </div>
  )
}
