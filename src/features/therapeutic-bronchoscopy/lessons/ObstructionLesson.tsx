import { useEffect, useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, Slider } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'

import { AirStream } from '../airway/AirStream'
import { openShare, pressureCost, pressurePoints } from '../airway/openLumen'
import { type Pose, restPose } from '../airway/pose'
import { sites } from '../airway/site'
import { clamp, pathTo } from '../airway/space'
import type { SceneSpec } from '../airway/scene'
import { tumorOf } from '../airway/Stage'
import { createStore } from '../airway/store'
import { obstructionCheck, type PatternId, patterns } from '../content/obstruction'
import { course } from '../course'
import { TwinView } from './AirwayLab'

const back = { ...sites.trachea, id: 'trachea-back', side: 180 }

interface PatternScene {
  spec: SceneSpec
  /** Pose when `k` (0-1) of the worst narrowing is present. */
  pose: (k: number) => Partial<Pose>
}

const scenes: Record<PatternId, PatternScene> = {
  endoluminal: {
    spec: { site: sites.trachea, half: 20, tumor: { kind: 'polyp', half: 16, seed: 7 } },
    pose: (k) => ({ grow: 1.25 * k }),
  },
  extrinsic: {
    spec: { site: sites.trachea, half: 26, tumor: { kind: 'extrinsic', half: 21, seed: 12 } },
    pose: (k) => ({ grow: 0.35 + 0.65 * k, squeeze: 15 * k }),
  },
  mixed: {
    spec: {
      site: sites.trachea,
      half: 26,
      tumor: { kind: 'mixed', half: 18, channel: 4, seed: 21 },
    },
    pose: (k) => ({ grow: 1.1 * k, squeeze: 5.5 * k }),
  },
  dynamic: {
    spec: { site: back, half: 40 },
    pose: (k) => ({ squeeze: 14.5 * k }),
  },
}
const edit = (pose: Pose) => ({ grow: pose.grow })

/** Lumen left for a range of `k`, so that the slider can ask for a share of the area. */
function measure({ spec, pose }: PatternScene) {
  const tumor = spec.tumor ? tumorOf({ ...spec.tumor, site: spec.site }) : null
  return Array.from({ length: 21 }, (_, i) => {
    const state = { ...restPose, ...pose(i / 20) }
    return openShare({
      site: spec.site,
      half: spec.half,
      squeeze: state.squeeze,
      tumor,
      edit: edit(state),
    })
  })
}
function solve(table: number[], share: number) {
  for (let i = 1; i < table.length; i += 1)
    if (table[i] <= share)
      return clamp((i - 1 + (table[i - 1] - share) / (table[i - 1] - table[i] || 1)) / 20)
  return 1
}

const RADIUS = pathTo(sites.trachea.path).at(sites.trachea.at).radius
const W = 260
const H = 112
const px = (lost: number) => 34 + (lost / 0.95) * (W - 44)
const py = (pascal: number) => H - 20 - (Math.min(pascal, 260) / 260) * (H - 32)

function PressureChart({ lost }: { lost: number }) {
  const line = Array.from({ length: 60 }, (_, i) => 0.05 + (i / 59) * 0.86)
  const cost = pressureCost(lost)
  return (
    <figure className="rounded-xl border border-white/15 bg-slate-950/80 p-3">
      <figcaption className="text-xs font-semibold text-slate-200">
        Pressure to move 30 L/min past it
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-1 w-full"
        role="img"
        aria-label={`Pressure cost is low until about 70 percent of the area is lost, then rises steeply. At ${Math.round(lost * 100)} percent lost it is about ${Math.round(cost)} pascal.`}
      >
        <path d={`M34 6 V${H - 20} H${W - 8}`} fill="none" stroke="#64748b" />
        {[0, 0.5, 0.7, 0.9].map((v) => (
          <text key={v} x={px(v)} y={H - 6} fill="#94a3b8" fontSize={9} textAnchor="middle">
            {v * 100}%
          </text>
        ))}
        {[100, 200].map((v) => (
          <text key={v} x={30} y={py(v) + 3} fill="#94a3b8" fontSize={9} textAnchor="end">
            {v}
          </text>
        ))}
        <path
          d={line.map((v, i) => `${i ? 'L' : 'M'}${px(v)} ${py(pressureCost(v))}`).join(' ')}
          fill="none"
          stroke="#67e8f9"
          strokeWidth={2}
        />
        {pressurePoints.map(({ lost: x, pascal }) => (
          <circle key={x} cx={px(x)} cy={py(pascal)} r={3} fill="#0f172a" stroke="#67e8f9" />
        ))}
        <circle cx={px(Math.min(lost, 0.93))} cy={py(cost)} r={5} fill="#fdba74" />
      </svg>
      <p className="text-xs text-slate-300">
        Area lost, against pascals:{' '}
        <strong className="text-orange-200">{Math.round(cost)} Pa</strong> here
      </p>
    </figure>
  )
}

function ObstructionLab() {
  const still = useReducedMotion()
  const [id, setId] = useState<PatternId>('endoluminal')
  const [lost, setLost] = useState(70)
  const [store] = useState(() => createStore({ ...restPose, scope: 0, cam: -40 }))
  const scene = scenes[id]
  const table = useMemo(() => measure(scene), [scene])
  const k = solve(table, 1 - lost / 100)
  useEffect(() => {
    const target = { ...restPose, scope: 0, cam: id === 'dynamic' ? -34 : -40, ...scene.pose(k) }
    if (id !== 'dynamic' || still) {
      store.set(target)
      return
    }
    // The soft back wall bulges in on every breath out.
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const breath = Math.max(0, Math.sin(((now - start) / 1000) * 1.7)) ** 0.8
      store.set({ ...target, squeeze: target.squeeze * breath })
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [id, k, scene, still, store])
  const share = 1 - lost / 100
  const pattern = patterns[id]
  const tumor = scene.spec.tumor ? tumorOf({ ...scene.spec.tumor, site: scene.spec.site }) : null
  return (
    <>
      <TwinView
        store={store}
        spec={scene.spec}
        framing={{ target: [0, 40, 0], width: 100, height: 104 }}
        still={still}
        scope={pattern.scope}
        extras={({ cut }) =>
          cut && id !== 'dynamic' ? (
            <AirStream
              store={store}
              site={scene.spec.site}
              half={scene.spec.half}
              tumor={tumor}
              edit={edit}
              still={still}
            />
          ) : null
        }
      >
        <div className="absolute bottom-9 left-3 hidden w-[16.5rem] md:block">
          <PressureChart lost={lost / 100} />
        </div>
      </TwinView>
      <ControlBar className="space-y-3">
        <Segmented
          label="Pattern of obstruction"
          value={id}
          options={(Object.keys(patterns) as PatternId[]).map((key) => ({
            id: key,
            label: patterns[key].label,
          }))}
          onChange={setId}
        />
        <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Slider
            label={id === 'dynamic' ? 'Area lost on breathing out' : 'Area lost'}
            min={10}
            max={90}
            step={5}
            value={lost}
            text={`${lost}%`}
            onChange={setLost}
          />
          <p className="text-sm text-slate-200">
            Same area as a round lumen of{' '}
            <strong className="tabular-nums text-white">
              {(2 * RADIUS * Math.sqrt(share)).toFixed(0)} mm
            </strong>{' '}
            in a {Math.round(2 * RADIUS)} mm trachea
          </p>
        </div>
      </ControlBar>
    </>
  )
}

export function ObstructionLesson() {
  return (
    <LessonFrame course={course} id="obstruction" stage={<ObstructionLab />}>
      <h2>Name the pattern first</h2>
      <p>
        The pattern decides the treatment before any tool is chosen. Switch between the four on the
        right and watch both views.
      </p>
      <ul>
        {Object.values(patterns).map(({ label, teach }) => (
          <li key={label}>
            <strong>{label}.</strong> {teach}
          </li>
        ))}
      </ul>
      <h2>Say area, not percent</h2>
      <p>
        Central airway obstruction usually means that at least half of the airway is lost. Say
        whether you mean diameter or area: a trachea that loses half of its <em>diameter</em> has
        lost three quarters of its <em>area</em>, and with smooth flow its resistance rises 16-fold.
      </p>
      <h2>Symptoms follow flow and tempo</h2>
      <p>
        Move the slider. Moving 30 L/min costs about 7 Pa when half of the area is gone, 46 Pa at
        80% and 235 Pa at 90%. Below about 70% most people at rest notice little; beyond it, each
        millimeter counts.
      </p>
      <p>
        No single diameter predicts breathlessness. A long stenosis, a second lesion, exertion, weak
        muscles or a week of fast growth bring symptoms on early. A slow stenosis can hide for
        months behind a label of asthma or COPD.
      </p>
      <Check {...obstructionCheck} />
      <h2>Read the CT yourself</h2>
      <p>
        In one audit the report missed the obstruction in 14 of 45 patients who had it when lung
        cancer was diagnosed. Look at thin sections in all three planes and measure at right angles
        to the airway. Mucus and blood make a tumor look longer than it is.
      </p>
      <p>
        The flow-volume loop changes late, at a lumen of about 8 to 10 mm. A normal loop does not
        exclude a mass, and a patient in distress should not be sent for one.
      </p>
    </LessonFrame>
  )
}
