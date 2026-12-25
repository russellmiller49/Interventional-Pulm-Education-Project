import { useEffect, useRef, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import {
  ControlBar,
  Segmented,
  Slider,
  StageButton,
} from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { cn } from '@/lib/cn'

import { AirwayFlame, OxygenCloud, Saline, TrachealTube } from '../airway/FireParts'
import { HIDDEN, type Pose, restPose } from '../airway/pose'
import { sites } from '../airway/site'
import type { SceneSpec } from '../airway/scene'
import { createStore } from '../airway/store'
import {
  type AirwayId,
  type AirwayOxygen,
  breathe,
  burns,
  fireActions,
  fireCheck,
  type FreshGas,
  OXYGEN_LIMIT,
} from '../content/fire'
import { course } from '../course'
import { TwinView } from './AirwayLab'
import { StageTabs } from './StageTabs'
import { LessonTable } from './LessonTable'

/** Seconds on the clock per second of watching. */
const SPEED = 10

const spec: SceneSpec = {
  site: sites.trachea,
  half: 18,
  tumor: { kind: 'polyp', half: 12, seed: 7 },
  tool: 'cautery',
  edit: (pose) => ({ grow: pose.grow }),
}
const framing = { target: [0, 56, 0] as [number, number, number], width: 88, height: 104 }

const start: Record<AirwayId, Pose> = {
  tube: { ...restPose, grow: 0.9, cam: -30, tube: -22, tool: -13, reach: 2 },
  rigid: { ...restPose, grow: 0.9, cam: -34, barrel: -24, tool: -13, reach: 2 },
}

interface Trace extends AirwayOxygen {
  at: number
}
const W = 250
const H = 118
const SPAN = 360

function Washout({
  trace,
  now,
  stopped,
}: {
  trace: Trace[]
  now: AirwayOxygen
  /** Heat has been used: the reading stays at that moment, whatever happens to the gas after it. */
  stopped: boolean
}) {
  const end = Math.max(SPAN, trace[trace.length - 1]?.at ?? 0)
  const x = (at: number) => 28 + ((at - (end - SPAN)) / SPAN) * (W - 36)
  const y = (v: number) => H - 16 - ((v - 15) / 85) * (H - 26)
  const line = (key: keyof AirwayOxygen) =>
    trace
      .filter(({ at }) => at >= end - SPAN)
      .map((p, i) => `${i ? 'L' : 'M'}${x(p.at).toFixed(1)} ${y(p[key]).toFixed(1)}`)
      .join(' ')
  return (
    <figure className="rounded-xl bg-slate-950/85 p-3 text-xs text-slate-200 sm:w-[17rem]">
      {stopped && <p className="mb-1 text-slate-400">When you activated</p>}
      <figcaption className="flex flex-col justify-between gap-x-3 text-sm sm:flex-row">
        <span>
          In <strong className="tabular-nums text-cyan-200">{Math.round(now.inspired)}%</strong>
        </span>
        <span>
          Out <strong className="tabular-nums text-amber-200">{Math.round(now.expired)}%</strong>
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 hidden w-full sm:block"
        role="img"
        aria-label={`Oxygen in the airway: ${Math.round(now.inspired)} percent breathed in, ${Math.round(now.expired)} percent breathed out. The limit for heat is ${OXYGEN_LIMIT} percent.`}
      >
        <rect
          x={28}
          y={y(100)}
          width={W - 36}
          height={y(OXYGEN_LIMIT) - y(100)}
          fill="#9f1239"
          opacity={0.28}
        />
        {[21, 40, 60, 100].map((v) => (
          <text key={v} x={24} y={y(v) + 3} fontSize={9} fill="#94a3b8" textAnchor="end">
            {v}
          </text>
        ))}
        <path d={line('inspired')} fill="none" stroke="#67e8f9" strokeWidth={2} />
        <path d={line('expired')} fill="none" stroke="#fcd34d" strokeWidth={2} />
        <text x={W - 8} y={H - 3} fontSize={9} fill="#94a3b8" textAnchor="end">
          last 6 minutes
        </text>
      </svg>
    </figure>
  )
}

type Phase = 'safe' | 'burnt' | 'fire' | 'out'

function FireStage() {
  const still = useReducedMotion()
  const [airway, setAirway] = useState<AirwayId>('tube')
  const [dial, setDial] = useState(60)
  const [flow, setFlow] = useState<FreshGas>('5')
  const [oxygen, setOxygen] = useState<AirwayOxygen>({ inspired: 60, expired: 60 })
  const [trace, setTrace] = useState<Trace[]>([{ at: 0, inspired: 60, expired: 60 }])
  const [phase, setPhase] = useState<Phase>('safe')
  const [done, setDone] = useState(0)
  const [said, setSaid] = useState<{ text: string; good: boolean }>()
  const [store] = useState(() => createStore({ ...start.tube, oxygen: 0.6 }))
  const goal = useRef<Partial<Pose>>({})
  const gas = useRef({ dial, flow, oxygen, at: 0 })
  useEffect(() => {
    gas.current.dial = dial
    gas.current.flow = flow
  }, [dial, flow])

  // The clock, the gas and every moving part.
  useEffect(() => {
    let last = performance.now()
    let shown = 0
    let frame = requestAnimationFrame(function tick(now) {
      const dt = Math.min(0.1, Math.max(0, now - last) / 1000)
      last = now
      const g = gas.current
      if (phase === 'safe') {
        g.oxygen = breathe(g.oxygen, g.dial, g.flow, dt * SPEED)
        g.at += dt * SPEED
        if (now - shown > 120) {
          shown = now
          const next = { at: g.at, ...g.oxygen }
          setOxygen(g.oxygen)
          setTrace((old) => [...old.filter(({ at }) => at > g.at - SPAN - 5), next])
        }
      }
      const pose = { ...store.current }
      const target: Partial<Pose> = {
        ...(phase === 'safe' && {
          oxygen: Math.max(g.oxygen.inspired, g.oxygen.expired) / 100,
        }),
        ...goal.current,
      }
      let moved = false
      for (const key of Object.keys(target) as (keyof Pose)[]) {
        const gap = target[key]! - pose[key]
        if (Math.abs(gap) < 1e-3) continue
        pose[key] = still || Math.abs(gap) < 0.01 ? target[key]! : pose[key] + gap * dt * 3.2
        moved = true
      }
      if (moved) store.set(pose)
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [phase, still, store])

  const reset = (next: AirwayId) => {
    setAirway(next)
    setPhase('safe')
    setDone(0)
    setSaid(undefined)
    goal.current = {}
    const fresh = { inspired: dial, expired: dial }
    gas.current = { dial, flow, oxygen: fresh, at: 0 }
    setOxygen(fresh)
    setTrace([{ at: 0, ...fresh }])
    store.set({ ...start[next], oxygen: dial / 100 })
  }
  const activate = () => {
    if (burns(oxygen)) {
      setPhase('fire')
      setDone(0)
      setSaid(undefined)
      goal.current = { glow: 1, fire: 0.75 }
      return
    }
    setPhase('burnt')
    goal.current = { glow: 1, burn: 1, smoke: 0.7 }
    window.setTimeout(() => {
      goal.current = { glow: 0, smoke: 0 }
    }, 1500)
  }
  const act = (id: string) => {
    const action = fireActions[airway].find((a) => a.id === id)!
    if (action.order !== done) {
      setSaid({ text: action.why, good: false })
      goal.current = { ...goal.current, fire: Math.min(1, (goal.current.fire ?? 0.75) + 0.12) }
      return
    }
    setSaid({ text: action.done!, good: true })
    setDone(done + 1)
    const rest = airway === 'tube'
    const moves: Partial<Pose>[] = [
      { glow: 0 },
      rest
        ? { oxygen: 0, tube: -210, tool: -210, cam: -66, scope: 0, fire: 0.45 }
        : { oxygen: 0, tool: -210, fire: 0.45 },
      { fire: 0.16 },
      { saline: 1, fire: 0, angry: 0.9, white: 0.35 },
    ]
    goal.current = { ...goal.current, ...moves[done] }
    if (done === 3) {
      setPhase('out')
      window.setTimeout(() => {
        store.patch({ tube: rest ? HIDDEN : store.current.tube, tool: HIDDEN })
        goal.current = { cam: -34, scope: 1 }
      }, 1800)
    }
  }
  const actions = fireActions[airway]
  const message =
    phase === 'fire'
      ? (said?.text ??
        'A pop, a flash, smoke. The oxygen was too high. Act now, in the right order.')
      : phase === 'out'
        ? airway === 'tube'
          ? 'The fire is out. Ventilate by mask, with as little extra oxygen as the patient allows. Check the tube for missing pieces, look with a bronchoscope, and plan intensive care.'
          : 'The fire is out. Ventilate again through the barrel, wash out soot and debris, look at the burn, and plan intensive care and another look in a few days.'
        : phase === 'burnt'
          ? 'A clean, white spot and no flame. Inspired and expired oxygen were both under the limit.'
          : 'Turn the dial, watch both readings fall, and activate when you are sure.'
  return (
    <>
      <StageTabs
        label="Airway"
        value={airway}
        options={[
          { id: 'tube', label: 'Tracheal tube' },
          { id: 'rigid', label: 'Rigid barrel' },
        ]}
        onChange={reset}
      />
      <TwinView
        store={store}
        spec={spec}
        framing={framing}
        still={still}
        extras={({ cut }) => (
          <>
            <TrachealTube store={store} site={spec.site} cut={cut} />
            {cut && <OxygenCloud store={store} site={spec.site} still={still} />}
            <AirwayFlame store={store} site={spec.site} still={still} />
            <Saline store={store} site={spec.site} />
          </>
        )}
      >
        <div className="absolute left-3 top-3">
          <Washout trace={trace} now={oxygen} stopped={phase !== 'safe'} />
        </div>
        <p
          aria-live="polite"
          className={cn(
            'absolute bottom-9 left-3 right-3 rounded-xl border-l-4 bg-slate-950/85 px-4 py-2.5 text-sm leading-5 text-white sm:right-auto sm:max-w-[17rem]',
            phase === 'fire' && !said?.good
              ? 'border-rose-400'
              : phase === 'safe'
                ? 'border-slate-500'
                : 'border-emerald-400',
          )}
        >
          {message}
        </p>
      </TwinView>
      <ControlBar>
        {phase === 'fire' ? (
          <div className="flex flex-wrap gap-2">
            {actions.map(({ id, label, order }) => {
              const finished = order !== null && order < done
              return (
                <button
                  key={id}
                  type="button"
                  aria-disabled={finished}
                  onClick={() => !finished && act(id)}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                    finished
                      ? 'border-emerald-400 bg-emerald-400/15 text-emerald-100'
                      : 'border-white/30 text-white hover:bg-white/10',
                  )}
                >
                  {finished ? `${order! + 1}. ${label}` : label}
                </button>
              )
            })}
          </div>
        ) : phase === 'safe' ? (
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <div className="min-w-44 flex-1">
              <Slider
                label="Oxygen dial"
                min={21}
                max={100}
                value={dial}
                text={`${dial}%`}
                onChange={setDial}
              />
            </div>
            <Segmented
              label="Fresh gas flow"
              value={flow}
              options={[
                { id: '2', label: '2 L/min' },
                { id: '5', label: '5 L/min' },
              ]}
              onChange={setFlow}
            />
            <StageButton strong onClick={activate}>
              Activate the cautery
            </StageButton>
            <p className="text-xs text-slate-300">The clock runs {SPEED} times faster.</p>
          </div>
        ) : (
          <StageButton strong onClick={() => reset(airway)}>
            Start again
          </StageButton>
        )}
      </ControlBar>
    </>
  )
}

export function FireLesson() {
  return (
    <LessonFrame course={course} id="fire" stage={<FireStage />}>
      <h2>Three things make a fire</h2>
      <p>
        Oxygen, a spark and something that burns. The spark is your tool. The fuel is the tracheal
        tube, a stent, a catheter, a swab or charred tissue. Oxygen is the one you can take away.
      </p>
      <h2>Turning the dial is not enough</h2>
      <p>
        Bring inspired <em>and</em> expired oxygen to 40% or less before every activation, and give
        no nitrous oxide. The circuit empties slowly. In a bench study that started at 60% and
        turned the dial to 21%, falling below 30% took:
      </p>
      <LessonTable>
        <thead>
          <tr>
            <th scope="col">Fresh gas</th>
            <th scope="col">Breathed in</th>
            <th scope="col">Breathed out</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">5 L/min</th>
            <td>35 s</td>
            <td>104 s</td>
          </tr>
          <tr>
            <th scope="row">2 L/min</th>
            <td>303 s</td>
            <td>255 s</td>
          </tr>
        </tbody>
      </LessonTable>
      <p>
        Lower is safer, as long as the patient tolerates it. If they need more than 40%, use the
        barrel, forceps or cold instead.
      </p>
      <p>
        With a jet through an open barrel there may be no expired reading. Set the blender to 40% or
        less, wait several breaths, and say so aloud before you press.
      </p>
      <h2>Say it before you press</h2>
      <p>
        “Oxygen is down. Expired is down. The field is dry. The tip is clear of the scope, the tube
        and any stent. I can see the target.” Agree beforehand who turns the gas off and who holds
        the saline.
      </p>
      <h2>If it burns</h2>
      <p>
        Try it on the right with the dial still high. With a tracheal tube in place: energy off,
        then the tube out and the gases off together, burning pieces out, saline in. With a rigid
        barrel the order is the same, but only the instrument that burns comes out. The barrel
        stays: it is metal, and it is the airway.
      </p>
      <p>
        If it goes on burning, use a carbon dioxide extinguisher. Afterward look for burns and for
        pieces of the tube with a bronchoscope, preferably rigid, even when the patient looks well.
      </p>
      <Check {...fireCheck} />
    </LessonFrame>
  )
}
