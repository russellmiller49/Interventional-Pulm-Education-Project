import { Environment, Lightformer } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { type ReactNode, Suspense, useMemo, useRef } from 'react'
import type { PointLight } from 'three'

import type { SceneLabel } from '@/features/procedure-course/stage/label'
import {
  SceneLabels,
  StageCanvas,
  StageLoading,
  StudioLight,
  ViewControls,
} from '@/features/procedure-course/stage/Stage'

import { type TissueEdit, Tumor, type TumorSpec, untouched } from '../tissue/tumor'
import { AIRWAY_SECTION, AirwayModel, SectionFace } from './AirwayModel'
import { type AirwayUniforms, createUniforms, setNarrowing } from './material'
import type { Pose } from './pose'
import { scopeRoute } from './route'
import { narrowingAt, type Site } from './site'
import { add, clamp, pathTo, type Vec3 } from './space'
import { type PoseStore, usePoseFrame } from './store'
import { MetalStent, SiliconeStent, type StentSpec } from './Stents'
import { TumorMesh } from './TumorMesh'
import { Balloon, Barrel, InLumen, ScopeShaft, Tool, type ToolKind } from './Tools'

export interface SceneSpec {
  site: Site
  /** Half of the length of wall that narrows, mm. */
  half: number
  tumor?: Omit<TumorSpec, 'site'>
  /** What has been done to the tumor in a given pose. */
  edit?: (pose: Pose) => TissueEdit
  tool?: ToolKind
  toolSize?: number
  balloonLength?: number
  stent?: StentSpec
  /** Room in front of the lens, mm, when the scene draws its own tumor. */
  ahead?: (from: Vec3, along: Vec3) => number
}

const tumors = new Map<string, Tumor>()
/** Tumors take a moment to work out, so each is made once and shared by both views. */
export function tumorOf(spec: TumorSpec): Tumor {
  const key = [spec.site.id, spec.kind, spec.half, spec.channel, spec.seed, spec.site.side].join()
  let tumor = tumors.get(key)
  if (!tumor) {
    tumor = new Tumor(spec)
    tumors.set(key, tumor)
  }
  return tumor
}

function StillSection() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={AIRWAY_SECTION}
        alt="Coronal section through the trachea and main bronchi, with the aortic arch, left pulmonary artery, azygos vein, lymph nodes and left atrium around them"
        className="min-h-0 flex-1 object-contain"
      />
      <p className="max-w-md text-sm text-slate-300">
        The 3D view cannot run in this browser. The section shows the same anatomy, and every step
        is described in the text.
      </p>
    </div>
  )
}

/** Keeps the wall in step with the pose. */
function WallDriver({
  store,
  uniforms,
  spec,
}: {
  store: PoseStore
  uniforms: AirwayUniforms
  spec: SceneSpec
}) {
  usePoseFrame(store, (pose) => {
    setNarrowing(uniforms, narrowingAt(spec.site, spec.half, pose.squeeze, pose.ring))
    /* eslint-disable react-hooks/immutability -- three.js uniforms */
    uniforms.uState.value.y = pose.scar
    uniforms.uState.value.z = pose.angry
    uniforms.uBlood.value.x = pose.blood
    uniforms.uState.value.w = pose.cuts
    uniforms.uBlood.value.z = pose.frost
    uniforms.uBlood.value.w = pose.white
    /* eslint-enable react-hooks/immutability */
  })
  return null
}

/** The lesion and every instrument, for either view. */
function Contents({
  store,
  spec,
  uniforms,
  cut,
}: {
  store: PoseStore
  spec: SceneSpec
  uniforms: AirwayUniforms
  cut: boolean
}) {
  const tumor = useMemo(
    () => (spec.tumor ? tumorOf({ ...spec.tumor, site: spec.site }) : null),
    [spec],
  )
  return (
    <>
      {tumor && (
        <TumorMesh
          tumor={tumor}
          store={store}
          edit={spec.edit ?? ((pose) => ({ ...untouched, grow: pose.grow }))}
          uniforms={uniforms}
          cut={cut}
          inside={!cut}
        />
      )}
      <Barrel store={store} site={spec.site} cut={cut} />
      {spec.stent &&
        (spec.stent.kind === 'silicone' ? (
          <SiliconeStent store={store} site={spec.site} spec={spec.stent} half={spec.half} />
        ) : (
          <MetalStent store={store} site={spec.site} spec={spec.stent} half={spec.half} />
        ))}
      <Balloon store={store} site={spec.site} half={spec.half} length={spec.balloonLength} />
      <Tool store={store} site={spec.site} kind={spec.tool ?? 'none'} size={spec.toolSize} />
    </>
  )
}

const WALL_ONLY = ['airway-wall'] as const

export interface Framing {
  /** Point kept in the middle, mm. */
  target: Vec3
  width: number
  height: number
}

/** Coronal cutaway from the front: patient's right on the left of the picture. */
export function CutawayScene({
  store,
  spec,
  framing,
  labels = [],
  still,
  children,
}: {
  store: PoseStore
  spec: SceneSpec
  framing: Framing
  labels?: SceneLabel[]
  still?: boolean
  children?: (uniforms: AirwayUniforms) => ReactNode
}) {
  const uniforms = useMemo(() => createUniforms(true), [])
  const view = useMemo(
    () => ({ position: [0.06, 0.05, 1] as Vec3, target: framing.target }),
    [framing],
  )
  return (
    <StageCanvas
      label="Coronal cutaway of the trachea and main bronchi, seen from the front"
      camera={{ position: [0, 40, 420], fov: 24 }}
      still={<StillSection />}
    >
      <StudioLight />
      <ViewControls view={view} width={framing.width} height={framing.height} still={still} />
      <Suspense fallback={<StageLoading text="Loading the airway…" />}>
        <AirwayModel uniforms={uniforms} show={WALL_ONLY} />
        <SectionFace uniforms={uniforms} />
        <Contents store={store} spec={spec} uniforms={uniforms} cut />
        <ScopeShaft store={store} site={spec.site} />
        <SceneLabels labels={labels} />
        {children?.(uniforms)}
        <WallDriver store={store} uniforms={uniforms} spec={spec} />
      </Suspense>
    </StageCanvas>
  )
}

function ScopeCamera({ store, spec }: { store: PoseStore; spec: SceneSpec }) {
  const { site } = spec
  const light = useRef<PointLight>(null)
  const { camera } = useThree()
  usePoseFrame(store, (pose) => {
    const p = scopeRoute(site, pose)(0)
    const ahead = pathTo(site.path).at(site.at + pose.cam + 30)
    const lesion = pathTo(site.path).at(site.at).at
    const goal = ahead.at.map((v, i) => v + (lesion[i] - v) * pose.look) as Vec3
    camera.up.set(...p.front)
    camera.position.set(...p.at)
    camera.lookAt(...goal)
    light.current?.position.set(...add(add(p.at, p.left, -1.2), p.front, 1))
    // The camera turns its own light down when tissue fills the view.
    const near = spec.ahead
      ? spec.ahead(p.at, p.along)
      : spec.tumor
        ? tumorOf({ ...spec.tumor, site }).ahead(
            p.at,
            p.along,
            spec.edit?.(pose) ?? { grow: pose.grow },
          )
        : 30
    if (light.current) light.current.intensity = 105 * clamp(near / 13, 0.12)
  })
  return <pointLight ref={light} color="#fff4e4" intensity={105} distance={0} decay={1.25} />
}

/** What the bronchoscope shows: front of the airway at 12 o'clock, patient's right on the right. */
function ScopeScene({
  store,
  spec,
  children,
}: {
  store: PoseStore
  spec: SceneSpec
  children?: (uniforms: AirwayUniforms) => ReactNode
}) {
  const uniforms = useMemo(() => createUniforms(false), [])
  return (
    <StageCanvas
      label="Bronchoscope view, front of the airway at 12 o'clock"
      camera={{ position: [0, 60, 0], fov: 88, near: 0.4, far: 400 }}
      still={<StillSection />}
    >
      <ambientLight intensity={0.14} color="#ffd9c4" />
      <Environment frames={1} resolution={64}>
        <Lightformer intensity={0.5} color="#ffe9d6" position={[0, 5, 0]} scale={[8, 8, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <AirwayModel uniforms={uniforms} show={WALL_ONLY} inside />
        <InLumen.Provider value>
          <Contents store={store} spec={spec} uniforms={uniforms} cut={false} />
          {children?.(uniforms)}
        </InLumen.Provider>
        <WallDriver store={store} uniforms={uniforms} spec={spec} />
      </Suspense>
      <ScopeCamera store={store} spec={spec} />
    </StageCanvas>
  )
}

/** Round bronchoscope picture with its clock marks. */
export function ScopeFrame({
  store,
  spec,
  className = '',
  clock = true,
  children,
}: {
  store: PoseStore
  spec: SceneSpec
  className?: string
  clock?: boolean
  children?: (uniforms: AirwayUniforms) => ReactNode
}) {
  return (
    <div className={className}>
      <figure className="relative aspect-square">
        <div className="absolute inset-0 overflow-hidden rounded-full bg-black ring-2 ring-slate-600">
          <ScopeScene store={store} spec={spec}>
            {children}
          </ScopeScene>
          <div className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_44px_14px_rgba(0,0,0,.8)]" />
        </div>
        {clock && (
          <figcaption className="pointer-events-none absolute inset-0 text-[11px] font-semibold text-slate-100">
            <span className="absolute left-1/2 top-1.5 -translate-x-1/2 rounded bg-black/60 px-1.5">
              Front
            </span>
            <span className="absolute right-1 top-1/2 -translate-y-1/2 rounded bg-black/60 px-1.5">
              Right
            </span>
            <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded bg-black/60 px-1.5">
              Back
            </span>
            <span className="absolute left-1 top-1/2 -translate-y-1/2 rounded bg-black/60 px-1.5">
              Left
            </span>
          </figcaption>
        )}
      </figure>
    </div>
  )
}
