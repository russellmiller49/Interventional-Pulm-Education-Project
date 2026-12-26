'use client'

import { TriangleAlert } from 'lucide-react'
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Quaternion, Vector3 } from 'three'

import { NeckModel } from '../neck/NeckModel'
import { cartilageWarning, needlePass, type NeedleSetup, tenting } from '../neck/needlePass'
import { PoseStore, withPose } from '../neck/pose'
import { LUMEN_FRONT, LUMEN_HALF_WIDTH, RING_HALF_HEIGHT, ringY } from '../neck/space'
import {
  Loading,
  ScopeFrame,
  StageCanvas,
  StudioLight,
  TissueDriver,
  useTissue,
  type View,
  ViewControls,
} from '../neck/Stage'
import { useReducedMotion } from '../scene/useReducedMotion'
import { ControlBar, Segmented, Slider, StageButton } from './controls'

const UP = new Vector3(0, 1, 0)

/** Needle, sheath and syringe on a free line. */
function FreeNeedle({ setup, inside }: { setup: NeedleSetup; inside?: boolean }) {
  const { tip, quaternion } = useMemo(() => {
    const pass = needlePass(setup)
    return {
      tip: pass.tip,
      quaternion: new Quaternion().setFromUnitVectors(UP, new Vector3(...pass.direction).negate()),
    }
  }, [setup])
  return (
    <group position={tip} quaternion={quaternion}>
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.8, 0.05, 2.4, 20]} />
        <meshPhysicalMaterial color="#dfe5ea" metalness={0.95} roughness={0.2} />
      </mesh>
      <mesh position={[0, 31, 0]}>
        <cylinderGeometry args={[1.15, 1.05, 57, 20]} />
        <meshPhysicalMaterial color="#f4f6f4" roughness={0.35} />
      </mesh>
      {!inside && (
        <>
          <mesh position={[0, 63, 0]}>
            <cylinderGeometry args={[3, 2, 8, 24]} />
            <meshPhysicalMaterial color="#eef2f0" roughness={0.35} />
          </mesh>
          <mesh position={[0, 84, 0]}>
            <cylinderGeometry args={[7, 7, 34, 32]} />
            <meshPhysicalMaterial color="#dbeaf0" transparent opacity={0.35} roughness={0.08} />
          </mesh>
          <mesh position={[0, 78, 0]}>
            <cylinderGeometry args={[6.4, 6.4, 20, 32]} />
            <meshPhysicalMaterial color="#6db7dc" transparent opacity={0.65} />
          </mesh>
          <mesh position={[0, 108, 0]}>
            <cylinderGeometry args={[2.4, 6.4, 36, 24]} />
            <meshPhysicalMaterial color="#e6ebee" roughness={0.5} />
          </mesh>
        </>
      )}
    </group>
  )
}

/** Lights the front of the ring the needle has met. From outside it shows through the skin. */
function RingMark({ ring, inside }: { ring: number; inside?: boolean }) {
  const geometry = useMemo(() => {
    const out = inside ? -0.25 : 2.4
    const steps = 40
    const points: number[] = []
    const faces: number[] = []
    for (let i = 0; i <= steps; i += 1) {
      const a = (i / steps - 0.5) * Math.PI
      const x = Math.sin(a) * (LUMEN_HALF_WIDTH + out)
      const z = Math.cos(a) * (LUMEN_FRONT + out)
      points.push(x, RING_HALF_HEIGHT, z, x, -RING_HALF_HEIGHT, z)
      if (i < steps) faces.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2)
    }
    const band = new BufferGeometry()
    band.setAttribute('position', new Float32BufferAttribute(points, 3))
    band.setIndex(faces)
    return band
  }, [inside])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} position={[0, ringY(ring), 0]} renderOrder={3}>
      <meshBasicMaterial
        color="#ff3b5c"
        transparent
        opacity={inside ? 0.5 : 0.62}
        side={DoubleSide}
        depthTest={Boolean(inside)}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  )
}

const VIEWS: Record<'front' | 'side', View> = {
  front: { position: [0.12, 0.22, 1], target: [0, -6, 24] },
  side: { position: [-1, 0.12, 0.25], target: [0, -6, 24] },
}

const DEEP = new Set(['carina', 'innominate-artery-high', 'deep-muscles'])
const COVER = new Set([
  'sternohyoid',
  'sternothyroid',
  'sternomastoid',
  'thyrohyoid-muscle',
  'anterior-jugular-veins',
  'thyroid-gland',
])

export function NeedleLab({
  setup,
  onSetup,
  checked,
  onCheck,
  onAgain,
}: {
  setup: NeedleSetup
  onSetup: (next: NeedleSetup) => void
  checked: boolean
  onCheck: () => void
  onAgain: () => void
}) {
  const still = useReducedMotion()
  const [view, setView] = useState<'front' | 'side'>('front')
  const [pressing, setPressing] = useState(false)
  const [store] = useState(() => new PoseStore(withPose({ ettTip: setup.ettTip })))
  const uniforms = useTissue(false)
  const pass = useMemo(() => needlePass(setup), [setup])

  useEffect(() => {
    store.set(
      withPose({
        level: pressing ? setup.entry : (pass.crossing?.[1] ?? setup.entry),
        shift: pressing ? setup.side : (pass.crossing?.[0] ?? setup.side),
        ettTip: setup.ettTip,
        tent: pressing ? 5.4 : tenting(setup, pass),
      }),
    )
  }, [pass, pressing, setup, store])

  const show = useCallback(
    (mesh: string) => !DEEP.has(mesh) && !(checked && COVER.has(mesh)),
    [checked],
  )
  const ghost = useCallback((mesh: string) => checked && mesh === 'skin', [checked])
  const set = (part: Partial<NeedleSetup>) => {
    setPressing(false)
    onSetup({ ...setup, ...part })
  }
  const hit = pass.cartilage
  const warning = hit && cartilageWarning(hit)
  const ring = hit?.on.kind === 'ring' ? hit.on.ring : undefined
  const air = pass.place === 'lumen' || pass.hitsTube
  const mm = (value: number, a: string, b: string) =>
    Math.abs(value) < 0.3 ? 'Midline' : `${Math.abs(value).toFixed(0)} mm ${value > 0 ? a : b}`

  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <StageCanvas
          label={`Neck from the ${view}, needle entering ${mm(setup.side, 'left', 'right')}, ${setup.depth} mm deep`}
          camera={{ position: [60, 60, 460], fov: 22 }}
        >
          <StudioLight />
          <ViewControls view={VIEWS[view]} width={150} height={118} still={still} />
          <Suspense fallback={<Loading />}>
            <group rotation-x={0.2}>
              <NeckModel uniforms={uniforms} show={show} ghost={ghost} />
              {ring && <RingMark ring={ring} />}
              <FreeNeedle setup={setup} />
            </group>
            <TissueDriver store={store} uniforms={uniforms} />
          </Suspense>
        </StageCanvas>
        <ScopeFrame
          store={store}
          className="absolute right-3 top-3 w-[min(40%,19rem)] [@media(max-height:820px)]:w-[14rem]"
        >
          {/* Before the needle is through, the dent it makes would bury the front of the band. */}
          {ring && hit?.through && <RingMark ring={ring} inside />}
          <FreeNeedle setup={setup} inside />
        </ScopeFrame>
        <div className="absolute left-3 top-3 max-w-[calc(60%-1.75rem)] space-y-2">
          <Segmented
            label="View"
            value={view}
            options={[
              { id: 'front', label: 'From the front' },
              { id: 'side', label: 'From the side' },
            ]}
            onChange={setView}
          />
          <p
            aria-live="polite"
            className="w-fit rounded-lg bg-slate-950/75 px-3 py-1.5 text-sm text-slate-100"
          >
            Syringe:{' '}
            <strong className={air ? 'text-cyan-200' : 'text-slate-300'}>
              {air ? 'air bubbles' : 'no air'}
            </strong>
          </p>
        </div>
        {/* Along the foot of a phone stage, so it never covers the ring; beside the neck otherwise. */}
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-x-2 bottom-2 sm:inset-x-auto sm:bottom-auto sm:left-3 sm:top-[5.875rem] sm:w-[19rem]"
        >
          {warning && (
            <div className="rounded-lg bg-rose-950/90 px-3 py-2 text-sm leading-5 text-rose-50 ring-1 ring-rose-300/60">
              <p className="flex items-center gap-2 font-semibold">
                <TriangleAlert className="h-4 w-4 shrink-0 text-rose-300" aria-hidden />
                {warning.title}
              </p>
              <p className="mt-1">{warning.risk}</p>
              <p className="mt-1 font-medium">{warning.move}</p>
            </div>
          )}
        </div>
      </div>
      <ControlBar>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:gap-x-6 xl:grid-cols-3">
          <Slider
            label="Skin puncture"
            min={-16}
            max={42}
            value={-setup.entry}
            text={
              setup.entry > 0
                ? `${setup.entry} mm above cricoid edge`
                : `${-setup.entry} mm below cricoid edge`
            }
            onChange={(v) => set({ entry: -v })}
          />
          <Slider
            label="Side to side"
            min={-14}
            max={14}
            value={setup.side}
            text={mm(setup.side, "to patient's left", "to patient's right")}
            onChange={(side) => set({ side })}
          />
          <Slider
            label="Tilt toward the feet"
            min={-15}
            max={60}
            value={setup.tilt}
            text={setup.tilt < 0 ? `${-setup.tilt}° toward the head` : `${setup.tilt}°`}
            onChange={(tilt) => set({ tilt })}
          />
          <Slider
            label="Lean"
            min={-25}
            max={25}
            value={setup.lean}
            text={
              Math.abs(setup.lean) < 1
                ? 'Straight'
                : `${Math.abs(setup.lean)}° toward patient's ${setup.lean > 0 ? 'left' : 'right'}`
            }
            onChange={(lean) => set({ lean })}
          />
          <Slider
            label="Advance the needle"
            min={0}
            max={50}
            step={0.5}
            value={setup.depth}
            text={`${setup.depth.toFixed(0)} mm`}
            onChange={(depth) => set({ depth })}
          />
          <Slider
            label="Endotracheal tube"
            min={0}
            max={68}
            value={setup.ettTip + 62}
            text={`Tip ${setup.ettTip >= 0 ? 'at the cricoid' : `${-setup.ettTip} mm below cricoid`}`}
            onChange={(v) => set({ ettTip: v - 62 })}
          />
        </div>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <StageButton pressed={pressing} onClick={() => setPressing(!pressing)}>
            Press with a fingertip
          </StageButton>
          <StageButton onClick={onAgain}>New start</StageButton>
          <StageButton strong onClick={onCheck}>
            Check this pass
          </StageButton>
        </div>
      </ControlBar>
    </>
  )
}
