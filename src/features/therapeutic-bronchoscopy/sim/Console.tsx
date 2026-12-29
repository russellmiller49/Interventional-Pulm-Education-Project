'use client'

import type { Route } from 'next'
import Link from 'next/link'
import {
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'

import { Segmented, Slider, StageButton } from '@/features/procedure-course/lesson/controls'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { cn } from '@/lib/cn'

import type { SceneSpec } from '../airway/scene'
import { CutawayScene, ScopeFrame, tumorOf } from '../airway/Stage'
import { createStore } from '../airway/store'
import { OXYGEN_LIMIT } from '../content/fire'
import { sceneFor, type SimPatient, simPatients, type SimTool } from './patients'
import { Driver, Field, type Hand } from './scene'
import { type Ending, Session } from './session'

const toolNames: Record<SimTool, string> = {
  barrel: 'Rigid barrel',
  forceps: 'Forceps',
  cryo: 'Cryoprobe',
  apc: 'Argon plasma',
  suction: 'Suction',
}
const toolHelp: Record<SimTool, string> = {
  barrel: 'Hold to core. Let go to draw the barrel back.',
  forceps: 'Point at tumor and press once for each bite.',
  cryo: 'Point at tumor and hold to freeze. Let go to pull the piece out.',
  apc: 'Point and hold. Both oxygen readings must be 40% or lower.',
  suction: 'Hold to clear blood.',
}
const endings: Record<Ending, { title: string; text?: string }> = {
  done: { title: 'How it went' },
  fire: {
    title: 'The airway caught fire',
    text: 'Oxygen was still above 40% when the probe fired. Foot off. Then, at the same moment, gas off and out with what burns: a tracheal tube too, but never the metal barrel. Then saline. Next time, wait until both the inspired and the expired reading are down.',
  },
  hole: {
    title: 'There is a hole in the wall',
    text: 'You see yellow fat. Stop, keep the airway pressure low, look for a pneumothorax and call a thoracic surgeon.',
  },
  hypoxia: {
    title: 'The patient is too hypoxic to go on',
    text: 'Stop, clear the blood, ventilate with 100% oxygen, and start again only when the saturation holds.',
  },
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

function read(session: Session) {
  const { spo2, oxygen, open, cleared, pool, ending, message, salines, t } = session
  return { spo2, ...oxygen, open, cleared, pool, ending, message, salines, t }
}

function Reading({
  label,
  value,
  tone = 'text-slate-50',
}: {
  label: string
  value: string
  tone?: string
}) {
  return (
    <div>
      <dt className="text-xs text-slate-300">{label}</dt>
      <dd className={cn('text-lg font-semibold tabular-nums leading-6', tone)}>{value}</dd>
    </div>
  )
}

function List({ title, items, mark }: { title: string; items: string[]; mark: string }) {
  if (items.length === 0) return null
  return (
    <div>
      <h3 className="font-semibold text-slate-50">{title}</h3>
      <ul className="mt-1 space-y-1">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span aria-hidden>{mark}</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Bedside({
  patient,
  onAgain,
  onNext,
}: {
  patient: SimPatient
  onAgain: () => void
  onNext?: () => void
}) {
  const still = useReducedMotion()
  const [session] = useState(() => new Session(patient, tumorOf(patient.tumor)))
  const [store] = useState(() => createStore(session.pose))
  const [tool, setTool] = useState<SimTool>(patient.tools[0])
  const [dial, setDial] = useState(patient.dial)
  const [now, setNow] = useState(() => read(session))
  const hand = useRef<Hand>({ tool, x: 0, y: 0, down: false, dial })
  const ring = useRef<HTMLSpanElement>(null)
  const onNews = useCallback(() => setNow(read(session)), [session])
  const spec = useMemo<SceneSpec>(
    () => ({
      ...sceneFor(patient, tool),
      ahead: (from, along) => session.ahead(from, along),
    }),
    [patient, session, tool],
  )

  const point = (x: number, y: number) => {
    const far = Math.max(1, Math.hypot(x, y) / 0.92)
    hand.current.x = x / far
    hand.current.y = y / far
    if (!ring.current) return
    ring.current.style.left = `${50 + 50 * hand.current.x}%`
    ring.current.style.top = `${50 - 50 * hand.current.y}%`
  }
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    point(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      1 - ((event.clientY - box.top) / box.height) * 2,
    )
  }
  const press = (down: boolean) => {
    hand.current.down = down
    ring.current?.toggleAttribute('data-down', down)
  }
  const drive = (mm: number) => {
    session.drive(mm)
    onNews()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const { x, y } = hand.current
    const step = 0.05
    const keys: Record<string, () => void> = {
      ArrowLeft: () => point(x - step, y),
      ArrowRight: () => point(x + step, y),
      ArrowUp: () => point(x, y + step),
      ArrowDown: () => point(x, y - step),
      ' ': () => press(true),
      w: () => drive(2),
      s: () => drive(-2),
    }
    const act = keys[event.key.length === 1 ? event.key.toLowerCase() : event.key]
    if (!act || event.metaKey || event.ctrlKey) return
    event.preventDefault()
    act()
  }
  const choose = (next: SimTool) => {
    hand.current.tool = next
    press(false)
    setTool(next)
  }
  const finish = (stent: boolean) => {
    session.finish(stent)
    store.set(session.pose)
    onNews()
  }

  const hot = Math.max(now.inspired, now.expired) > OXYGEN_LIMIT + 0.5
  const report = now.ending ? session.report() : null
  return (
    <div className="grid min-h-0 flex-1 gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-4">
      <div className="flex min-h-0 items-center justify-center [container-type:inline-size] lg:[container-type:size]">
        <div
          role="application"
          aria-label="Bronchoscope view. Arrow keys aim, space uses the tool, W and S move the bronchoscope."
          tabIndex={0}
          onPointerMove={follow}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            follow(event)
            press(true)
          }}
          onPointerUp={() => press(false)}
          onPointerCancel={() => press(false)}
          onKeyDown={onKeyDown}
          onKeyUp={(event) => event.key === ' ' && press(false)}
          onBlur={() => press(false)}
          className="relative w-[100cqw] max-w-[38rem] cursor-none touch-none select-none rounded-full outline-none focus-visible:ring-4 focus-visible:ring-cyan-300 lg:w-[min(100cqw,100cqh)]"
        >
          <ScopeFrame store={store} spec={spec}>
            {(uniforms) => (
              <>
                <Driver session={session} store={store} hand={hand} onNews={onNews} />
                <Field
                  session={session}
                  store={store}
                  uniforms={uniforms}
                  cut={false}
                  still={still}
                />
              </>
            )}
          </ScopeFrame>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_45%_35%,#a3141a_0%,#6d0509_45%,#2a0103_100%)] transition-opacity duration-300"
            style={{ opacity: Math.min(0.96, Math.max(0, (now.pool - 0.24) / 0.08)) }}
          />
          <span
            ref={ring}
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/80 shadow-[0_0_0_1px_rgba(0,0,0,.5)] transition-[width,height] data-[down]:h-5 data-[down]:w-5 data-[down]:border-cyan-300"
          />
        </div>
      </div>

      <div className="relative flex min-h-0 min-w-0 flex-col gap-3">
        <dl className="flex flex-wrap justify-between gap-x-4 gap-y-2 rounded-xl bg-slate-950/70 px-4 py-2">
          <Reading
            label="Saturation"
            value={`${Math.round(now.spo2)}%`}
            tone={
              now.spo2 < 85 ? 'text-rose-300' : now.spo2 < 90 ? 'text-amber-200' : 'text-cyan-200'
            }
          />
          <Reading
            label="Oxygen in"
            value={`${Math.round(now.inspired)}%`}
            tone={now.inspired > OXYGEN_LIMIT + 0.5 ? 'text-amber-200' : undefined}
          />
          <Reading
            label="Oxygen out"
            value={`${Math.round(now.expired)}%`}
            tone={now.expired > OXYGEN_LIMIT + 0.5 ? 'text-amber-200' : undefined}
          />
          <Reading label="Lumen open" value={`${Math.round(now.open * 100)}%`} />
          <Reading label="Tumor cleared" value={`${Math.round(now.cleared * 100)}%`} />
          <Reading
            label="Blood"
            value={now.pool < 0.04 ? 'Dry' : now.pool < 0.3 ? 'Some' : 'Too much'}
            tone={now.pool < 0.3 ? undefined : 'text-rose-300'}
          />
          <Reading label="Time" value={clock(now.t)} />
        </dl>

        <div className="relative order-last h-64 min-h-0 overflow-hidden rounded-xl ring-1 ring-white/10 lg:order-none lg:h-auto lg:flex-1">
          <CutawayScene store={store} spec={spec} framing={patient.framing} still={still}>
            {(uniforms) => (
              <Field session={session} store={store} uniforms={uniforms} cut still={still} />
            )}
          </CutawayScene>
          <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
            ← Patient’s right · Patient’s left →
          </p>
          <p
            role="status"
            className={cn(
              'pointer-events-none absolute inset-x-3 top-3 rounded-lg bg-slate-950/85 px-3 py-2 text-sm text-slate-50',
              !now.message && 'sr-only',
            )}
          >
            {now.message}
          </p>
        </div>

        <div className="space-y-3 rounded-xl bg-slate-950/70 p-3">
          <div className="space-y-1.5">
            <Segmented
              label="Tool"
              value={tool}
              options={patient.tools.map((id) => ({ id, label: toolNames[id] }))}
              onChange={choose}
            />
            <p className="text-sm text-slate-300">
              {toolHelp[tool]}
              {tool === 'apc' && hot && (
                <strong className="font-semibold text-amber-200"> They are not down yet.</strong>
              )}
            </p>
          </div>
          <div className="grid items-end gap-x-5 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Slider
              label="Oxygen dial"
              value={dial}
              min={21}
              max={100}
              text={`${dial}%`}
              onChange={(value) => {
                hand.current.dial = value
                setDial(value)
              }}
            />
            <div className="flex flex-wrap gap-1.5">
              <StageButton onClick={() => drive(4)}>Scope in</StageButton>
              <StageButton onClick={() => drive(-4)}>Scope out</StageButton>
              {now.salines < 3 && (
                <StageButton
                  onClick={() => {
                    session.coldSaline()
                    onNews()
                  }}
                >
                  Cold saline
                </StageButton>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/10 pt-3 text-sm">
            <span className="text-slate-300">When you are done:</span>
            <StageButton onClick={() => finish(false)}>Finish without a stent</StageButton>
            <StageButton onClick={() => finish(true)}>Place a stent and finish</StageButton>
          </div>
        </div>

        {now.ending && report && (
          <div
            role="dialog"
            aria-label={endings[now.ending].title}
            className="absolute inset-0 z-30 overflow-y-auto rounded-xl bg-slate-950 p-5 text-sm leading-6 text-slate-200 ring-1 ring-white/15"
          >
            <h2 className="text-xl font-bold text-white">{endings[now.ending].title}</h2>
            <div className="mt-3 space-y-4">
              {endings[now.ending].text && <p>{endings[now.ending].text}</p>}
              {now.ending === 'done' && (
                <>
                  <List title="Went well" items={report.good} mark="✓" />
                  <List title="Next time" items={report.better} mark="→" />
                </>
              )}
              {now.ending !== 'fire' && (
                <p className="rounded-lg border-l-4 border-cyan-300 bg-white/5 px-3 py-2 text-slate-50">
                  {patient.point}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {onNext && (
                  <StageButton strong onClick={onNext}>
                    Next patient
                  </StageButton>
                )}
                <StageButton strong={!onNext} onClick={onAgain}>
                  Try again
                </StageButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function Console() {
  const [place, setPlace] = useState({ index: 0, round: 0 })
  const patient = simPatients[place.index]
  const go = (index: number) => setPlace(({ round }) => ({ index, round: round + 1 }))
  if (typeof WebGL2RenderingContext === 'undefined')
    return (
      <p className="container py-16 text-center">
        The simulator needs 3D graphics, which this browser cannot draw. The{' '}
        <Link
          href={'/therapeutic-bronchoscopy/practice' as Route}
          className="text-primary underline"
        >
          practice patients
        </Link>{' '}
        cover the same decisions.
      </p>
    )
  return (
    <section
      aria-label="Debulking simulator"
      className="mt-4 flex flex-col bg-[radial-gradient(ellipse_at_50%_38%,#1d3a52_0%,#0d2034_55%,#071322_100%)] text-slate-100 lg:h-[max(36rem,calc(100svh-11rem))]"
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-white/10 bg-slate-950/50 px-4 py-2">
        <Segmented
          label="Patient"
          value={patient.id}
          options={simPatients.map(({ id, tab }) => ({ id, label: tab }))}
          onChange={(id) => go(simPatients.findIndex((p) => p.id === id))}
        />
        <p className="min-w-0 flex-1 basis-80 text-sm leading-5 text-slate-200">{patient.story}</p>
      </div>
      <Bedside
        key={place.round}
        patient={patient}
        onAgain={() => go(place.index)}
        onNext={place.index + 1 < simPatients.length ? () => go(place.index + 1) : undefined}
      />
    </section>
  )
}
