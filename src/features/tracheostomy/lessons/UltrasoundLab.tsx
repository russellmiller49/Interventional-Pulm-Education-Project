'use client'

import { Suspense, useCallback, useEffect, useMemo, useLayoutEffect, useState } from 'react'

import { NeckModel } from '../neck/NeckModel'
import { skinZ } from '../neck/space'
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
import { patientNecks, type NeckId, structureNames } from '../content/necks'
import { useReducedMotion } from '../scene/useReducedMotion'
import { ControlBar, Segmented, Slider, StageButton } from './controls'

const BASE = '/tracheostomy/ultrasound/v1'

type Seen = [structure: string, x: number, depth: number, area: number]
interface Neck {
  depth: number
  rows: number
  frame: [number, number]
  frames: { y: number; depth: number | null; seen: Seen[] }[]
  long: { y0: number; y1: number; seen: Seen[] }
}
interface Atlas {
  width: number
  columns: number
  necks: Record<NeckId, Neck>
}

const SHORT = new Set([
  'cricoid',
  'ring',
  'thyroid',
  'innominate',
  'thyroid-cartilage',
  'cricothyroid-membrane',
  'esophagus',
  'artery',
  'anterior-jugular',
  'inferior-thyroid-vein',
])

/** One label per structure: the largest piece in view, nearest the middle. */
function labelsFor(seen: Seen[]) {
  const best = new Map<string, Seen>()
  for (const item of seen) {
    if (!SHORT.has(item[0])) continue
    const held = best.get(item[0])
    const score = (s: Seen) => s[3] - Math.abs(s[1]) * 1.5
    if (!held || score(item) > score(held)) best.set(item[0], item)
  }
  return [...best.values()]
}

function Frame({
  atlas,
  neck,
  index,
  long,
  labels,
}: {
  atlas: Atlas
  neck: NeckId
  index: number
  long: boolean
  labels: boolean
}) {
  const data = atlas.necks[neck]
  const column = index % atlas.columns
  const row = Math.floor(index / atlas.columns)
  const [w, h] = data.frame
  const span = data.long.y0 - data.long.y1
  const width = long ? span : atlas.width
  const frame = data.frames[index]
  const shown = labels ? (long ? longLabels(data) : labelsFor(frame.seen)) : []
  return (
    <div className="flex h-full min-h-0 items-center justify-center p-2 [container-type:size]">
      <div
        role="img"
        aria-label={
          long
            ? 'Ultrasound along the midline: cricoid and tracheal rings as a row of dark ovals in front of the bright air line'
            : `Ultrasound across the neck: ${labelsFor(frame.seen)
                .map(([id]) => structureNames[id])
                .join(', ')}`
        }
        className="relative overflow-hidden rounded-lg bg-black ring-1 ring-white/15"
        style={{
          aspectRatio: `${width} / ${data.depth}`,
          width: `min(100cqw, calc(100cqh * ${width / data.depth}))`,
        }}
      >
        {long ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${BASE}/${neck}-long.webp`} alt="" className="h-full w-full" />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: `url(${BASE}/${neck}.webp)`,
              backgroundSize: `${atlas.columns * 100}% ${data.rows * 100}%`,
              backgroundPosition: `${(column / (atlas.columns - 1)) * 100}% ${(row / (data.rows - 1)) * 100}%`,
              imageRendering: w > 0 && h > 0 ? 'auto' : undefined,
            }}
          />
        )}
        {shown.map(([id, x, depth], i) => (
          <span
            key={`${id}-${i}`}
            className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded px-1.5 py-px text-[11px] font-semibold ${
              id === 'innominate' || id === 'artery'
                ? 'bg-rose-700/90 text-white'
                : 'bg-slate-950/80 text-cyan-100'
            }`}
            style={{
              left: `${Math.min(86, Math.max(14, ((long ? data.long.y0 - x : x + width / 2) / width) * 100))}%`,
              top: `${Math.min(94, (depth / data.depth) * 100)}%`,
            }}
          >
            {structureNames[id]}
          </span>
        ))}
        {/* Depth marks every centimetre. */}
        <div className="absolute inset-y-0 right-0 w-8" aria-hidden>
          {Array.from({ length: Math.floor(data.depth / 10) }, (_, i) => (
            <span
              key={i}
              className="absolute right-0 flex -translate-y-1/2 items-center gap-1 text-[10px] text-slate-200"
              style={{ top: `${(((i + 1) * 10) / data.depth) * 100}%` }}
            >
              {i + 1}
              <span className="h-px w-2 bg-slate-200" />
            </span>
          ))}
        </div>
        <span className="absolute left-1.5 top-1 text-[11px] font-semibold text-slate-900">
          {long ? 'Head' : 'R'}
        </span>
        <span className="absolute right-9 top-1 text-[11px] font-semibold text-slate-900">
          {long ? 'Feet' : 'L'}
        </span>
      </div>
    </div>
  )
}

function longLabels(data: Neck): Seen[] {
  let ring = 0
  return data.long.seen
    .filter(([id]) =>
      ['ring', 'cricoid', 'thyroid', 'innominate', 'cricothyroid-membrane'].includes(id),
    )
    .map((item): Seen => {
      if (item[0] !== 'ring') return item
      ring += 1
      return [`ring-${ring}`, item[1], item[2] + 4.5, item[3]]
    })
    .filter(([id]) => !id.startsWith('ring-') || Number(id.slice(5)) <= 5)
}

const VIEW: View = { position: [0.34, 0.16, 1], target: [0, -14, 8] }
const HIDE = new Set([
  'sternomastoid',
  'sternohyoid',
  'sternothyroid',
  'thyrohyoid-muscle',
  'deep-muscles',
  'carina',
])

function Probe({ y, long, fat }: { y: number; long: boolean; fat: number }) {
  const z = skinZ(long ? -12 : y) + fat
  const pitch = Math.atan2(skinZ(y - 6) - skinZ(y + 6), 12)
  return (
    <group position={[0, long ? -12 : y, z]} rotation-x={long ? 0.28 : pitch}>
      <group rotation-z={long ? Math.PI / 2 : 0}>
        <mesh position={[0, 0, 8]}>
          <boxGeometry args={[46, 9, 15]} />
          <meshPhysicalMaterial color="#e9eef2" roughness={0.35} clearcoat={0.5} />
        </mesh>
        <mesh position={[0, 0, 26]}>
          <cylinderGeometry args={[7.5, 12, 24, 28]} />
          <meshPhysicalMaterial color="#d5dee6" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.4]}>
          <boxGeometry args={[42, 6, 1.4]} />
          <meshStandardMaterial color="#334155" />
        </mesh>
        <mesh position={[0, 0, -19]} rotation-x={Math.PI / 2}>
          <planeGeometry args={[40, 38]} />
          <meshBasicMaterial
            color="#67e8f9"
            transparent
            opacity={0.2}
            side={2}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  )
}

export interface Marked {
  neck: NeckId
  y: number
}

export function UltrasoundLab({
  neck,
  onNeck,
  mark,
  onMark,
}: {
  neck: NeckId
  onNeck: (neck: NeckId) => void
  mark?: number
  onMark: (y: number | undefined) => void
}) {
  const still = useReducedMotion()
  const [atlas, setAtlas] = useState<Atlas>()
  const [failed, setFailed] = useState(false)
  const [index, setIndex] = useState(6)
  const [long, setLong] = useState(false)
  const [labels, setLabels] = useState(true)
  const uniforms = useTissue(false)
  const patient = patientNecks.find(({ id }) => id === neck) ?? patientNecks[0]
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- three.js uniform
    uniforms.uSite.value.w = patient.fat
  }, [patient.fat, uniforms])

  useEffect(() => {
    let live = true
    fetch(`${BASE}/frames.json`)
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error('missing'))))
      .then((data: Atlas) => live && setAtlas(data))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [])

  const show = useCallback(
    (mesh: string) =>
      !HIDE.has(mesh) &&
      mesh !== (neck === 'high-innominate' ? 'innominate-artery' : 'innominate-artery-high'),
    [neck],
  )
  const ghost = useCallback((mesh: string) => mesh === 'skin', [])
  const y = atlas?.necks[neck].frames[index].y ?? 16.7
  const wall = atlas?.necks[neck].frames[index].depth
  const markLabel = useMemo<SceneLabel[]>(
    () =>
      mark === undefined
        ? []
        : [
            {
              text: 'Your mark',
              at: [0, mark, skinZ(mark) + patient.fat],
              dx: -80,
              dy: 10,
              tone: 'target',
            },
          ],
    [mark, patient.fat],
  )

  return (
    <>
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,2fr)_minmax(0,3fr)] md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:grid-rows-1">
        <div className="relative min-h-0 border-b border-white/10 md:border-b-0 md:border-r">
          <StageCanvas
            label={`Neck with the ultrasound probe ${long ? 'along the midline' : 'across the trachea'}`}
            camera={{ position: [60, 10, 460], fov: 22 }}
          >
            <StudioLight />
            <ViewControls view={VIEW} width={92} height={128} still={still} />
            <Suspense fallback={<Loading />}>
              <group rotation-x={0.2}>
                <NeckModel uniforms={uniforms} show={show} ghost={ghost} />
                <Probe y={y} long={long} fat={patient.fat} />
                <SceneLabels labels={markLabel} />
              </group>
            </Suspense>
          </StageCanvas>
        </div>
        <div className="relative min-h-0">
          {atlas ? (
            <Frame atlas={atlas} neck={neck} index={index} long={long} labels={labels} />
          ) : (
            <p className="flex h-full items-center justify-center text-sm text-slate-300">
              {failed
                ? 'The ultrasound images did not load. Refresh the page to try again.'
                : 'Loading ultrasound…'}
            </p>
          )}
        </div>
      </div>
      <ControlBar className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented
            label="Patient"
            value={neck}
            options={patientNecks.map(({ id, tab }) => ({ id, label: tab }))}
            onChange={(id) => {
              onNeck(id)
              onMark(undefined)
              setIndex(6)
              setLong(false)
            }}
          />
          <div className="flex flex-wrap gap-2">
            <Segmented
              label="Probe direction"
              value={long ? 'long' : 'across'}
              options={[
                { id: 'across', label: 'Across' },
                { id: 'long', label: 'Along midline' },
              ]}
              onChange={(id) => setLong(id === 'long')}
            />
            <StageButton pressed={labels} onClick={() => setLabels(!labels)}>
              Labels
            </StageButton>
          </div>
        </div>
        {long ? (
          <p className="text-sm text-slate-300">
            Head on the left. Count the dark ovals after the cricoid, then turn the probe across to
            mark a level.
          </p>
        ) : (
          <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Slider
              label="Slide the probe toward the feet"
              min={0}
              max={54}
              value={index}
              text={wall ? `Skin to airway ${(wall / 10).toFixed(1)} cm` : 'Airway below the image'}
              onChange={setIndex}
            />
            <StageButton strong onClick={() => onMark(y)}>
              Puncture here
            </StageButton>
          </div>
        )}
      </ControlBar>
    </>
  )
}
