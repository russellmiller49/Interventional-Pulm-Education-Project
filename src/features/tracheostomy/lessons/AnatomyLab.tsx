'use client'

import { Suspense, useCallback, useEffect, useMemo, useLayoutEffect, useState } from 'react'

import { NeckModel, SectionFace } from '../neck/NeckModel'
import type { Vec3 } from '../neck/space'
import { interspaceY, RING_PITCH, ringY } from '../neck/space'
import {
  Loading,
  SceneLabels,
  StageCanvas,
  StudioLight,
  useTissue,
  type View,
  ViewControls,
} from '../neck/Stage'
import type { SceneLabel } from '../neck/sceneLabel'
import { layers, type Structure, structureOfMesh, structures } from '../neck/structures'
import { useReducedMotion } from '../scene/useReducedMotion'
import { ControlBar, Segmented, Slider, StageButton } from './controls'

type ViewId = 'front' | 'side' | 'cut'
const TILT = 0.2

const VIEWS: Record<ViewId, View> = {
  front: { position: [0.12, 0.05, 1], target: [0, -12, 8] },
  side: { position: [-0.95, 0.08, 0.42], target: [0, -12, 4] },
  cut: { position: [-1, 0.04, 0.02], target: [0, -12, 14] },
}

const LAYER_ORDER = ['skin', 'surface', 'straps', 'gland', 'airway'] as const
const HIDDEN = new Set(['innominate-artery-high', 'carina'])

const frontLabels: Record<number, SceneLabel[]> = {
  0: [
    { text: 'Thyroid notch', at: [0, 34, 27], dx: 120, dy: -34 },
    { text: 'Cricoid', at: [0, 3, 24], dx: -120, dy: -16 },
    { text: 'Puncture zone', at: [0, -10, 25], dx: 120, dy: 4, tone: 'target' },
    { text: 'Sternal notch', at: [0, -55, 41], dx: -120, dy: 22 },
  ],
  1: [
    { text: 'Anterior jugular vein', at: [10.6, 34, 19], dx: 70, dy: -30 },
    { text: 'Sternomastoid', at: [34, -6, 14], dx: 50, dy: 24 },
    { text: 'Sternal notch', at: [0, -55, 41], dx: -80, dy: 34 },
  ],
  2: [
    { text: 'Sternohyoid', at: [9, 14, 17], dx: 80, dy: -20 },
    { text: 'Midline raphe', at: [0, -24, 17], dx: -90, dy: 20 },
  ],
  3: [
    { text: 'Thyroid isthmus', at: [0, -10, 17], dx: 95, dy: -34 },
    { text: 'Inferior thyroid veins', at: [4.6, -34, 15], dx: 90, dy: 10 },
    { text: 'Innominate artery', at: [-12, -46, 16], dx: -70, dy: 26, tone: 'danger' },
    { text: 'Common carotid', at: [-27, 12, 4], dx: -46, dy: -40, tone: 'danger' },
  ],
  4: [
    { text: 'Thyroid cartilage', at: [6, 28, 16], dx: 76, dy: -34 },
    { text: 'Cricothyroid membrane', at: [0, 11, 12.6], dx: -84, dy: -30 },
    { text: 'Cricoid', at: [4, 3, 13], dx: 84, dy: -14 },
    { text: 'Ring 1', at: [7, ringY(1), 10], dx: 72, dy: 6 },
    { text: 'Space 2–3', at: [0, interspaceY(2), 11.6], dx: -84, dy: 12, tone: 'target' },
    { text: 'Ring 4', at: [7, ringY(4), 10], dx: 72, dy: 20 },
  ],
}

const cutLabels: SceneLabel[] = [
  { text: 'Thyroid cartilage', at: [0, 28, 15], dx: 60, dy: -30 },
  { text: 'Cricothyroid membrane', at: [0, 11, 11.5], dx: 78, dy: -16 },
  { text: 'Cricoid arch', at: [0, 3, 12], dx: 84, dy: -8 },
  { text: 'Space 2–3', at: [0, interspaceY(2), 10.4], dx: 104, dy: 22, tone: 'target' },
  { text: 'Thyroid isthmus', at: [0, -8.5, 15.5], dx: 82, dy: -10 },
  { text: 'Innominate artery', at: [0, -59, 18], dx: 110, dy: -26, tone: 'danger' },
  { text: 'Left brachiocephalic vein', at: [0, -76, 31], dx: 84, dy: 10 },
  { text: 'Manubrium', at: [0, -72, 43], dx: 60, dy: -34 },
  { text: 'Tracheal lumen', at: [0, -40, 0], dx: -10, dy: -40 },
  { text: 'Esophagus', at: [0, -34, -12], dx: -70, dy: 26 },
]

interface Task {
  ask: string
  depth: number
  view: ViewId
  /** Judges a click: null when it is right, otherwise what was hit instead. */
  judge: (structure: Structure, at: Vec3) => string | null
  found: string
}

const is =
  (...ids: string[]) =>
  (s: Structure) =>
    ids.includes(s.id) ? null : `That is the ${lower(s.name)}.`
const lower = (name: string) => name.charAt(0).toLowerCase() + name.slice(1)

const nearestRing = (y: number) => Math.round((-4 - y) / RING_PITCH) + 1

const tasks: Task[] = [
  {
    ask: 'Skin on. Click the midline over the first few tracheal rings, where you would plan the puncture.',
    depth: 0,
    view: 'front',
    judge: (_, [x, y]) => {
      if (Math.abs(x) > 5) return `You are ${Math.round(Math.abs(x))} mm off the midline.`
      if (y > 1) return 'Too high: that is over the larynx or the cricoid.'
      if (y > interspaceY(1) + 3)
        return 'Too high: that is over ring 1. Leave a full ring below the cricoid.'
      if (y < interspaceY(3) + 2)
        return `Too low: that is over ring ${nearestRing(y)}, closer to the innominate artery.`
      return null
    },
    found: 'You are over rings 1 to 3. Now take the layers off and see what lies under that point.',
  },
  {
    ask: 'Click the structure that crosses the trachea right where the tube will go.',
    depth: 3,
    view: 'front',
    judge: (s, at) =>
      s.id === 'thyroid-gland'
        ? Math.abs(at[0]) < 12
          ? null
          : 'That is a thyroid lobe. The part you will meet is in the midline.'
        : `That is the ${lower(s.name)}.`,
    found:
      'The thyroid isthmus, over rings 2 and 3. The needle usually passes through or beside it.',
  },
  {
    ask: 'Click the cricoid cartilage, the landmark you count rings from.',
    depth: 4,
    view: 'front',
    judge: is('cricoid'),
    found: 'The cricoid: the only complete ring, and the upper limit for a tracheostomy.',
  },
  {
    ask: 'Click the space between rings 2 and 3.',
    depth: 4,
    view: 'front',
    judge: (s, [, y]) => {
      if (!['rings', 'airway-wall'].includes(s.id)) return `That is the ${lower(s.name)}.`
      const off = y - interspaceY(2)
      if (Math.abs(off) < 1.7) return null
      const ring = nearestRing(y)
      return Math.abs(y - ringY(ring)) < 2
        ? `That is ring ${ring} itself. The needle goes between rings, not through one.`
        : `That is the space ${y > ringY(ring) ? `between rings ${ring - 1} and ${ring}` : `between rings ${ring} and ${ring + 1}`}.`
    },
    found: 'The space between rings 2 and 3, the preferred puncture level.',
  },
  {
    ask: 'Midline cut. Click the artery that a low stoma can bring against the tube.',
    depth: 4,
    view: 'cut',
    judge: (s, [, y, z]) =>
      s.id === 'innominate' || (z > 11 && z < 25 && y < -51 && y > -68)
        ? null
        : z > 26 && y < -66
          ? 'That is further forward, near the brachiocephalic vein or the sternum.'
          : 'Look in front of the trachea, low in the neck.',
    found: 'The innominate artery. The lower the stoma, the closer the cuff and tip lie to it.',
  },
  {
    ask: 'Click what a needle would enter after crossing the whole lumen.',
    depth: 4,
    view: 'cut',
    judge: (s, [, , z]) =>
      s.id === 'esophagus' || (z < -8.4 && z > -17)
        ? null
        : z > -8.4
          ? 'That is still the airway or in front of it. Follow the needle backward.'
          : 'That is deeper, at the spine.',
    found: 'The esophagus. Only the soft back wall of the trachea lies in between.',
  },
]

export function AnatomyLab({ onSelect }: { onSelect: (structure: Structure | undefined) => void }) {
  const still = useReducedMotion()
  const [view, setView] = useState<ViewId>('front')
  const [depth, setDepth] = useState(0)
  const [labels, setLabels] = useState(true)
  const [picked, setPicked] = useState<Structure>()
  const [mark, setMark] = useState<Vec3>()
  const [task, setTask] = useState<number>()
  const [verdict, setVerdict] = useState<{ ok: boolean; text: string }>()
  const cut = view === 'cut'
  const uniforms = useTissue(false)
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- three.js uniform
    uniforms.uSite.value.z = cut ? 1 : 0
  }, [cut, uniforms])

  const show = useCallback(
    (mesh: string) => {
      if (HIDDEN.has(mesh)) return false
      if (cut) return mesh !== 'deep-muscles'
      const layer = structureOfMesh.get(mesh)?.layer ?? 'deep'
      const order = LAYER_ORDER.indexOf(layer as (typeof LAYER_ORDER)[number])
      if (mesh === 'manubrium' || mesh === 'clavicles') return depth < 4 && depth > 0
      if (depth === 4) return !['skin', 'surface', 'straps', 'gland'].includes(layer)
      return order < 0 || order >= depth
    },
    [cut, depth],
  )
  const selected = useMemo(() => picked?.meshes, [picked])

  function select(structure: Structure | undefined) {
    setPicked(structure)
    onSelect(structure)
  }
  function changeDepth(next: number) {
    setDepth(next)
    if (view === 'cut') setView('front')
    setMark(undefined)
    if (picked && LAYER_ORDER.indexOf(picked.layer as (typeof LAYER_ORDER)[number]) < next)
      select(undefined)
  }
  function startTask(i: number) {
    setTask(i)
    setVerdict(undefined)
    setMark(undefined)
    select(undefined)
    setDepth(tasks[i].depth)
    setView(tasks[i].view)
  }
  function pick(mesh: string, at: Vec3) {
    const structure = structureOfMesh.get(mesh)
    if (!structure) return
    setMark(at)
    if (task === undefined) {
      select(structure)
      return
    }
    const miss = tasks[task].judge(structure, at)
    setVerdict(miss ? { ok: false, text: miss } : { ok: true, text: tasks[task].found })
    if (!miss) select(cut ? undefined : structure)
  }
  // A click on the painted cut is judged by position.
  function pickSection(at: Vec3) {
    const [, y, z] = at
    const near = structures.find(
      (s) =>
        s.id ===
        (z > 11 && y < -51 && y > -68
          ? 'innominate'
          : z < -8.4 && z > -17
            ? 'esophagus'
            : 'airway-wall'),
    )
    setMark([-0.6, y, z])
    if (task === undefined) return
    const miss = tasks[task].judge(near ?? structures[0], at)
    setVerdict(miss ? { ok: false, text: miss } : { ok: true, text: tasks[task].found })
  }
  useEffect(() => {
    document.body.style.cursor = ''
  }, [])

  const shown = labels && task === undefined ? (cut ? cutLabels : (frontLabels[depth] ?? [])) : []
  return (
    <>
      <div className="relative min-h-0 flex-1">
        <StageCanvas
          label={`Neck model, ${cut ? 'midline cut' : layers[depth].label.toLowerCase()} layer, ${view} view`}
          camera={{ position: [60, 10, 560], fov: 22 }}
        >
          <StudioLight />
          <ViewControls view={VIEWS[view]} width={156} height={184} still={still} />
          <Suspense fallback={<Loading />}>
            <group rotation-x={TILT}>
              <NeckModel uniforms={uniforms} show={show} selected={selected} onPick={pick} />
              {cut && (
                <group
                  onClick={(event) => {
                    if (event.delta > 5) return
                    event.stopPropagation()
                    const p = event.eventObject.worldToLocal(event.point.clone())
                    pickSection([p.x, p.y, p.z])
                  }}
                >
                  <SectionFace uniforms={uniforms} />
                </group>
              )}
              {mark && (
                <mesh position={mark} renderOrder={9}>
                  <sphereGeometry args={[1.3, 20, 14]} />
                  <meshBasicMaterial
                    color={verdict ? (verdict.ok ? '#4ade80' : '#fb7185') : '#67e8f9'}
                    depthTest={false}
                    transparent
                    opacity={0.95}
                  />
                </mesh>
              )}
              <SceneLabels labels={shown} />
            </group>
          </Suspense>
        </StageCanvas>
        {task !== undefined && (
          <div className="absolute inset-x-3 top-3 mx-auto max-w-xl rounded-xl border border-white/15 bg-slate-950/85 p-3 text-sm leading-6 shadow-lg">
            <p className="font-semibold text-cyan-200">
              Find it · {task + 1} of {tasks.length}
            </p>
            <p>{tasks[task].ask}</p>
            <div aria-live="polite" className="flex flex-wrap items-center gap-2">
              {verdict && (
                <p className={verdict.ok ? 'text-emerald-300' : 'text-rose-300'}>{verdict.text}</p>
              )}
              {verdict?.ok &&
                (task + 1 < tasks.length ? (
                  <StageButton strong onClick={() => startTask(task + 1)}>
                    Next
                  </StageButton>
                ) : (
                  <StageButton
                    strong
                    onClick={() => {
                      setTask(undefined)
                      setVerdict(undefined)
                      setMark(undefined)
                    }}
                  >
                    Finish
                  </StageButton>
                ))}
            </div>
          </div>
        )}
      </div>
      <ControlBar className="grid items-end gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto]">
        <Slider
          label="Dissect"
          min={0}
          max={4}
          value={cut ? 4 : depth}
          text={cut ? 'Midline cut' : layers[depth].label}
          onChange={changeDepth}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            label="View"
            value={view}
            options={[
              { id: 'front', label: 'Front' },
              { id: 'side', label: 'Side' },
              { id: 'cut', label: 'Midline cut' },
            ]}
            onChange={(next) => {
              setView(next)
              setMark(undefined)
            }}
          />
          {task === undefined ? (
            <>
              <StageButton pressed={labels} onClick={() => setLabels(!labels)}>
                Labels
              </StageButton>
              <StageButton strong onClick={() => startTask(0)}>
                Find it
              </StageButton>
            </>
          ) : (
            <StageButton
              onClick={() => {
                setTask(undefined)
                setVerdict(undefined)
                setMark(undefined)
              }}
            >
              Back to exploring
            </StageButton>
          )}
        </div>
      </ControlBar>
    </>
  )
}
