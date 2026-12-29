'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react'
import { AirwayTreeInset } from '@/features/bronchial-branch-tracing/components/AirwayTreeInset'
import { ArcMap } from '@/features/bronchial-branch-tracing/components/ArcMap'
import {
  ReferenceCtView,
  referenceIndexFor,
  type ReferencePlane,
} from '@/features/bronchial-branch-tracing/components/ReferenceCtView'
import {
  ScopeView,
  type ScopeOpeningLabel,
} from '@/features/bronchial-branch-tracing/components/ScopeView'
import {
  TracingCtViewer,
  type CtOverlayLocator,
  type CtOverlayMark,
  type CtSliderTick,
  type CtTrailPin,
} from '@/features/bronchial-branch-tracing/components/TracingCtViewer'
import frameStyles from '@/features/bronchial-branch-tracing/components/branch-tracing.module.css'
import bench from '@/features/bronchial-branch-tracing/components/nav-bench.module.css'
import { openingNumber } from '@/features/bronchial-branch-tracing/content/bench-copy'
import type { CtMark, CtTrace } from '@/features/bronchial-branch-tracing/content/ct-types'
import { sectorPhrase } from '@/features/bronchial-branch-tracing/content/plan-copy'
import {
  gradeArcs,
  mapTurnToScope,
  sectorAngle,
  type MapLevel,
  type Sector,
} from '@/features/bronchial-branch-tracing/engine/arc-map'
import { forkFacts } from '@/features/bronchial-branch-tracing/engine/fork-facts'
import {
  responseLumen,
  responsePlane,
} from '@/features/bronchial-branch-tracing/engine/junction-feedback'
import {
  flyingThrough,
  moving as isMoving,
} from '@/features/bronchial-branch-tracing/engine/nav-session'
import {
  divisionBearings,
  planFrame,
  segmentChoices,
} from '@/features/bronchial-branch-tracing/engine/plan-session'
import { replayMarks, replayRows } from '@/features/bronchial-branch-tracing/engine/route-replay'
import {
  falloffMmFor,
  routeRadiusMm,
} from '@/features/bronchial-branch-tracing/geometry/airway-radius'
import {
  astrayIn,
  astrayOut,
  astrayPath,
  astrayPose,
  astrayStop,
  tipSlice as astrayTipSlice,
} from '@/features/bronchial-branch-tracing/geometry/astray'
import type { Vec3 } from '@/features/bronchial-branch-tracing/geometry/coordinates'
import { lpsToVoxel } from '@/features/bronchial-branch-tracing/geometry/native-ct'
import { openingAnchors } from '@/features/bronchial-branch-tracing/geometry/opening-anchors'
import {
  STANDARD_ORIENTATION,
  turnCt,
  type CtOrientation,
} from '@/features/bronchial-branch-tracing/geometry/orientation'
import { cameraBasis } from '@/features/bronchial-branch-tracing/geometry/reference-frames'
import {
  arcNearest,
  arcToSlice,
  arrivalPose,
  driveFrom,
  drivePose,
  stationCamera,
  type ScopePose,
} from '@/features/bronchial-branch-tracing/geometry/route-stations'
import {
  Brief,
  ChallengeLayout,
  Debrief,
  TaskList,
  formatDuration,
  useElapsed,
} from '../../kit/ChallengeShell'
import sim from '../../kit/sim.module.css'
import type { ChallengeProps } from '../../kit/types'
import {
  arrived,
  expertSteps,
  finished as isFinished,
  patients,
  routeCase,
  routeDebrief,
  routeReducer,
  routeTasks,
  sliceRange,
  startRun,
  type RouteAction,
  type RouteRun,
  type RouteVariant,
} from './logic'
import own from './trace-the-route.module.css'

/** The module's own drive speeds and waits (NavigationBench). */
const DRIVE_MM_PER_SECOND = 15
const CRUISE_MM_PER_SECOND = 20
const SCOPE_WAIT_MS = 6000

const toPixel = (lps: readonly number[]): [number, number] => {
  const [i, j] = lpsToVoxel(lps)
  return [i, j]
}
const sliceOf = (z: number) => Math.round(lpsToVoxel([0, 0, z])[2])

type Crop = { center: [number, number]; size: number }
/** A square field that holds every point given, as the module's benches crop the CT. */
function cropAround(points: readonly [number, number][]): Crop {
  const xs = points.map((p) => p[0])
  const ys = points.map((p) => p[1])
  const span = (values: number[]) => Math.max(...values) - Math.min(...values)
  const middle = (values: number[]) => (Math.max(...values) + Math.min(...values)) / 2
  return {
    center: [middle(xs), middle(ys)],
    size: Math.max(96, Math.min(230, Math.max(span(xs), span(ys)) * 1.5 + 56)),
  }
}
const NODULE_FIELD = 190

type SideTab = 'map' | 'ct' | ReferencePlane
const TAB_LABEL: Record<SideTab, string> = {
  map: 'Map',
  ct: 'CT',
  coronal: 'Coronal',
  sagittal: 'Sagittal',
}

function Tabs({
  label,
  tabs,
  current,
  onPick,
}: {
  label: string
  tabs: readonly SideTab[]
  current: SideTab
  onPick: (tab: SideTab) => void
}) {
  return (
    <div className={bench.sideTabs} role="group" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab}
          type="button"
          aria-pressed={current === tab}
          onClick={() => onPick(tab)}
          data-route-tab={tab}
        >
          {TAB_LABEL[tab]}
        </button>
      ))}
    </div>
  )
}

/** The scope's clock between two stops: 0 to 1, with the module's timing and its hidden-tab fallback. */
function useScopeDrive(
  leg: { key: string; mm: number; cruise: boolean } | null,
  ready: boolean,
  onDone: () => void,
) {
  const [clock, setClock] = useState({ key: '', progress: 0 })
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  }, [onDone])
  const key = leg?.key ?? ''
  const mm = leg?.mm ?? 0
  const cruise = Boolean(leg?.cruise)
  useEffect(() => {
    if (!key || !ready) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const speed = cruise ? CRUISE_MM_PER_SECOND : DRIVE_MM_PER_SECOND
    const duration = reduced ? 0 : Math.max(cruise ? 500 : 900, Math.min(3500, (mm / speed) * 1000))
    const started = performance.now()
    let over = false
    let frame = 0
    let last = 0
    const finish = () => {
      if (over) return
      over = true
      done.current()
    }
    const tick = (now: number) => {
      const elapsed = Math.max(0, now - started)
      if (elapsed >= duration) return finish()
      if (now - last >= 33) {
        last = now
        setClock({ key, progress: elapsed / duration })
      }
      frame = requestAnimationFrame(tick)
    }
    if (duration > 0) frame = requestAnimationFrame(tick)
    const fallback = window.setTimeout(finish, duration > 0 ? duration + 400 : 0)
    return () => {
      over = true
      cancelAnimationFrame(frame)
      window.clearTimeout(fallback)
    }
  }, [key, mm, cruise, ready])
  return clock.key === key ? clock.progress : 0
}

/** In the fixed desktop window the wheel steps slices over the CT, as it does in the module. */
function useWheelSlices() {
  const [wheel, setWheel] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px) and (min-height: 700px)')
    const update = () => setWheel(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return wheel
}

/** What the last action found, for the line beside the tasks. It never gives the answer. */
function noteFor(variant: RouteVariant, run: RouteRun): string | null {
  const { trace, target, rim } = routeCase(variant)
  const { plan, nav, stage } = run.session
  if (isFinished(run) || !plan) return null
  if (plan.stage === 'lesion')
    return plan.lesionMark
      ? 'That mark is not in the airway that runs into the nodule. Step through the slices around the ring and look for the lumen that leads into it.'
      : null
  if (plan.stage === 'segment') {
    if (run.early)
      return 'Follow the airway back first. Keep its lumen in view, slice by slice, to where it joins a larger bronchus. Then name it.'
    const named = run.names[run.names.length - 1]
    return named
      ? `The airway does not come from ${named}. Start again at the nodule and follow the lumen back.`
      : 'That is the airway into the nodule. Follow it back toward the hilum.'
  }
  if (plan.stage === 'arcs') {
    const here = plan.arcs[plan.division]
    if (!here.checked || here.leadsOn === null)
      return plan.division
        ? 'That division fits. The next one goes inside the arc you marked.'
        : `The map starts at the ${target.segment.bronchusCode} ostium, looking in. Its four directions are written round the circle.`
    const found = gradeArcs(
      divisionBearings(trace, target, plan.division, 0),
      here.placed,
      here.leadsOn,
    )
    if (found.off.length === 0)
      return 'The branches leave where you drew them. Look again at which one is the airway you followed back from the nodule.'
    return found.off.length === 1
      ? `The branch drawn ${sectorPhrase(here.placed[found.off[0]], rim)} does not leave there. Scroll from the fork again and compare the two.`
      : 'Neither branch leaves where it is drawn. Scroll from the fork again and compare the two.'
  }
  if (plan.stage === 'review') return 'The star marks the branch that reaches the nodule.'
  if (stage !== 'navigate' || !nav) return null
  if (nav.phase === 'astray' && nav.astray !== null) {
    const { checkpointIndex } = routeCase(variant).trip.nav!.stations[nav.station]
    return astrayPath(trace, checkpointIndex, nav.astray)?.ends
      ? 'This airway narrows and ends ahead. Back out and compare the fork with the CT and your map.'
      : 'The division ahead is not one your map draws. Back out and compare the fork with the CT and your map.'
  }
  if (nav.phase === 'choose' && nav.declined.length)
    return 'You are back at the fork. The opening you came out of leads away from the nodule.'
  return null
}

/* ------------------------------------------------------------------ *
 * What the two pictures show, from where the trip stands
 * ------------------------------------------------------------------ */

type Nav = NonNullable<RouteRun['session']['nav']>

/** The slice a fork lies on, and a field that holds it and every branch it gives. */
function forkView(trace: CtTrace, at: number): { slice: number; crop: Crop } {
  const decision = trace.checkpoints[at].decision!
  return {
    slice: sliceOf(decision.junctionLps[2]),
    crop: cropAround([
      toPixel(decision.junctionLps),
      ...decision.options.map((_, i) => responsePlane(trace, at, i)!.pixel),
    ]),
  }
}

/** The CT as each step opens it: on the nodule, on the airway marked, or on the fork. */
function openingView(variant: RouteVariant, run: RouteRun): { slice: number; crop: Crop } {
  const { target, trace, trip, forks, takeoff } = routeCase(variant)
  const plan = run.session.plan!
  const nodule = { slice: target.slice, crop: { center: target.pixel, size: NODULE_FIELD } }
  if (run.session.stage === 'plan') {
    if (plan.stage === 'segment')
      return {
        slice: plan.lesionMark?.slice ?? target.slice,
        crop: cropAround([target.pixel, toPixel(trace.checkpoints[takeoff].decision!.junctionLps)]),
      }
    return plan.stage === 'arcs' ? forkView(trace, forks[plan.division]) : nodule
  }
  if (arrived(run)) return nodule
  return forkView(trace, trip.nav!.stations[run.session.nav!.station].checkpointIndex)
}

/** The stretch of airway the scope is on: along the route, or into and out of a branch off it. */
function scopeLegs(
  variant: RouteVariant,
  station: number,
  phase: Nav['phase'],
  astray: number | null,
) {
  const { trace, trip } = routeCase(variant)
  const at = trip.nav!.stations[station].checkpointIndex
  const drive = driveFrom(trace, at)
  const off =
    astray === null
      ? null
      : phase === 'astray-out'
        ? astrayOut(trace, at, astray)
        : astrayIn(trace, at, astray)
  return { at, drive, off, now: phase === 'drive' || !off ? drive : off }
}

function scopePose(
  variant: RouteVariant,
  station: number,
  phase: Nav['phase'],
  astray: number | null,
  progress: number,
): ScopePose {
  const { trace } = routeCase(variant)
  const { at, drive, off } = scopeLegs(variant, station, phase, astray)
  const camera = stationCamera(trace, at)!
  if (phase === 'drive') return drivePose(trace, drive, progress)
  if (phase === 'arrived') return arrivalPose(trace)
  if (phase === 'astray' && astray !== null) return astrayStop(trace, at, astray) ?? camera
  if (off) return astrayPose(trace, off, progress)
  return camera
}

/**
 * A CT picture already in the browser's cache can finish loading before the panel is on the page,
 * and the viewers would wait for that load forever. Setting its address again repeats the load.
 */
function useCachedPictures() {
  const bench = useRef<HTMLDivElement>(null)
  useEffect(() => {
    bench.current
      ?.querySelectorAll('image[visibility="hidden"], [visibility="hidden"] image')
      .forEach((image) => {
        image.setAttribute('href', image.getAttribute('href') ?? '')
      })
  }, [])
  return bench
}

function RouteBench({
  variant,
  run,
  send,
}: {
  variant: RouteVariant
  run: RouteRun
  send: Dispatch<RouteAction>
}) {
  const built = routeCase(variant)
  const { target, trace, trip, forks, rim } = built
  const plan = run.session.plan!
  const nav = run.session.nav!
  const navPlan = trip.nav!
  const planning = run.session.stage === 'plan'
  const stage = planning ? plan.stage : 'drive'
  const drawing = stage === 'arcs'
  const over = arrived(run)
  const range = sliceRange(built)
  const wheelSlices = useWheelSlices()

  /* ---- where the scope is ---- */
  const checkpointIndex = navPlan.stations[nav.station].checkpointIndex
  const checkpoint = trace.checkpoints[checkpointIndex]
  const facts = forkFacts(trace, checkpointIndex)!
  const phase = nav.phase
  const moving = !planning && isMoving(phase)
  const flying = flyingThrough(navPlan, nav)
  const choosing = !planning && phase === 'choose'
  const offRoute = phase === 'astray-in' || phase === 'astray' || phase === 'astray-out'
  const mapDivision = forks.indexOf(checkpointIndex)

  const { astray } = nav
  const legs = useMemo(
    () => scopeLegs(variant, nav.station, phase, astray),
    [variant, nav.station, phase, astray],
  )
  const leg = legs.now
  const cachedPictures = useCachedPictures()
  const [scopeSettled, setScopeSettled] = useState(false)
  const onScopeReady = useCallback((ready: boolean) => {
    if (ready) setScopeSettled(true)
  }, [])
  useEffect(() => {
    if (planning) return
    const giveUp = window.setTimeout(() => setScopeSettled(true), SCOPE_WAIT_MS)
    return () => window.clearTimeout(giveUp)
  }, [planning])
  const progress = useScopeDrive(
    moving
      ? {
          key: `${nav.station}:${phase}:${nav.log[nav.station]?.wrongTurns ?? 0}`,
          mm: Math.abs(leg.toArc - leg.fromArc),
          cruise: flying,
        }
      : null,
    scopeSettled,
    () =>
      send({
        type: 'nav',
        action: {
          type:
            phase === 'drive'
              ? 'arrive'
              : phase === 'astray-in'
                ? 'astray-arrive'
                : 'astray-return',
        },
      }),
  )
  const pose = useMemo(
    () => scopePose(variant, nav.station, phase, astray, progress),
    [variant, nav.station, phase, astray, progress],
  )
  const tipSlice = offRoute ? astrayTipSlice(pose) : arcToSlice(trace, pose.arc)

  /* ---- what the CT shows ---- */
  const viewKey = planning ? `${stage}:${plan.division}` : `drive:${nav.station}:${over}`
  const fork = drawing ? forks[plan.division] : checkpointIndex
  const fresh = { key: viewKey, ...openingView(variant, run) }
  const [view, setView] = useState(fresh)
  const current = view.key === viewKey ? view : fresh
  const show = (slice: number, crop: Crop = current.crop) => {
    setView({ key: viewKey, slice, crop })
    send({ type: 'look', slice })
  }
  const slice = moving || offRoute ? tipSlice : current.slice
  const [orientation, setOrientation] = useState<CtOrientation>({ ...STANDARD_ORIENTATION })
  const [trail, setTrail] = useState<CtTrailPin[]>([])
  const [numbered, setNumbered] = useState<string | null>(null)
  const here = plan.arcs[plan.division]
  const canNumber = drawing && here.misses > 0

  const forkOpenings = trace.checkpoints[fork].decision!.options.map(
    (_, i) => responseLumen(trace, fork, i) ?? responsePlane(trace, fork, i)!,
  )
  const locators: CtOverlayLocator[] =
    (drawing && numbered === viewKey) || choosing
      ? forkOpenings.map((point, i) => ({
          id: `${viewKey}:${i}`,
          slice: point.slice,
          pixel: point.pixel,
          label: openingNumber(i),
        }))
      : []
  const ticks: CtSliderTick[] = [
    { slice: target.slice, label: 'Nodule', tone: 'lesion' },
    ...(drawing
      ? [
          {
            slice: forkView(trace, fork).slice,
            label: `Division ${plan.division + 1}`,
            tone: 'scope' as const,
          },
        ]
      : []),
    ...[...new Set(locators.map((locator) => locator.slice))].map((at) => ({
      slice: at,
      label: locators
        .filter((locator) => locator.slice === at)
        .map((locator) => locator.label)
        .join(' '),
      tone: 'opening' as const,
    })),
  ]
  const marks: CtOverlayMark[] = plan.lesionMark
    ? [
        {
          id: 'airway',
          slice: plan.lesionMark.slice,
          pixel: plan.lesionMark.pixel,
          label: plan.lesionMark.ok ? 'Into the nodule' : '?',
          tone: plan.lesionMark.ok ? 'ok' : 'miss',
        },
      ]
    : []

  /* ---- the panes ---- */
  const [planes, setPlanes] = useState<Record<ReferencePlane, number>>(() => ({
    coronal: referenceIndexFor('coronal', target.pixel),
    sagittal: referenceIndexFor('sagittal', target.pixel),
  }))
  // A tab holds until the next stage, or the next fork while driving.
  const tabKey = planning ? stage : `drive:${nav.station}`
  const [picked, setPicked] = useState<{ key: string; tab: SideTab } | null>(null)
  const sideTabs: readonly SideTab[] = planning
    ? drawing
      ? ['map', 'coronal', 'sagittal']
      : stage === 'review'
        ? ['map']
        : ['coronal', 'sagittal']
    : ['map', 'ct']
  const usual: SideTab = planning
    ? sideTabs[0]
    : mapDivision < 0 && !over
      ? 'ct' // Above the segmental ostium the map has not begun: the turn is read off the CT.
      : 'map'
  const side = picked?.key === tabKey && sideTabs.includes(picked.tab) ? picked.tab : usual
  const pick = (tab: SideTab) => setPicked({ key: tabKey, tab })

  /* ---- the map ---- */
  const levels: MapLevel[] = plan.arcs
    .slice(0, drawing ? plan.division : plan.arcs.length)
    .map((entry) => ({ angles: entry.placed.map(sectorAngle), route: entry.leadsOn }))
  const [mapTurned, setMapTurned] = useState(false)
  const frame = planFrame(trace, target)!
  const toScope = mapTurnToScope(frame, 0, cameraBasis(pose.direction, pose.up))
  const replay = over ? replayRows(navPlan, nav, forks) : []
  const map = (
    <div className={bench.squareSlot}>
      <ArcMap
        rim={rim}
        levels={levels}
        drawing={
          drawing
            ? {
                placed: here.placed,
                leadsOn: here.leadsOn,
                count: trace.checkpoints[fork].decision!.options.length,
              }
            : null
        }
        focus={drawing ? plan.division : planning || over || mapDivision < 0 ? null : mapDivision}
        onPlace={
          drawing
            ? (sector) => send({ type: 'plan', action: { type: 'place-arc', sector } })
            : undefined
        }
        star={!drawing}
        rotation={!planning && !over && mapTurned ? toScope.angle : 0}
        following={mapTurned && moving}
        label="Your map"
        marks={over && !run.revealed ? replayMarks(replay, forks.length) : undefined}
      />
    </div>
  )

  const openings: ScopeOpeningLabel[] = over
    ? [
        {
          id: `${trace.id}:nodule`,
          anchors: [target.centerLps as Vec3],
          text: 'Nodule',
          caption: 'beyond the wall',
          tone: 'plain',
          ariaLabel: 'Where the nodule lies, beyond the airway wall',
          lesion: true,
        },
      ]
    : offRoute || planning
      ? []
      : facts.openings.map((opening) => ({
          id: `${nav.station}:${opening.index}`,
          anchors: openingAnchors(
            checkpoint.decision!.junctionLps,
            checkpoint.decision!.options[opening.index].lps,
          ),
          text: openingNumber(opening.index),
          tone: nav.declined.includes(opening.index) ? 'declined' : 'plain',
          ariaLabel: `Opening ${openingNumber(opening.index)}`,
          onPick:
            choosing && !nav.declined.includes(opening.index)
              ? () => send({ type: 'nav', action: { type: 'choose', option: opening.index } })
              : undefined,
        }))
  const scopeCaption = over
    ? 'At the end of the airway. The ring marks where the nodule lies beyond the wall. It is not seen from the airway.'
    : flying
      ? `Through the central airways: ${facts.parent.code}.`
      : phase === 'astray'
        ? 'In the branch you took, looking at what comes next.'
        : moving
          ? 'The scope is moving. The CT follows its tip.'
          : `In ${mapDivision < 0 ? patients[variant].parent : facts.parent.code}, at a fork.`

  const mark = (value: CtMark) =>
    send({ type: 'plan', action: { type: 'mark-lesion', mark: value } })
  const dropPin = (pin: CtTrailPin) => setTrail((all) => [...all.slice(-59), pin])
  const ct = (
    <TracingCtViewer
      slice={slice}
      range={range}
      onSlice={(next) => show(next)}
      orientation={orientation}
      onTurn={
        moving ? undefined : (operation) => setOrientation((value) => turnCt(value, operation))
      }
      center={moving || offRoute ? toPixel(pose.position) : current.crop.center}
      size={current.crop.size}
      target={target}
      showNodule
      markSlice={stage === 'lesion' ? current.slice : undefined}
      markLabel={stage === 'lesion' ? 'the airway into the nodule' : undefined}
      onMark={stage === 'lesion' ? mark : undefined}
      marks={marks}
      locators={locators}
      tip={
        planning || over
          ? null
          : {
              slice: tipSlice,
              pixel: toPixel(pose.position),
              heading: headingOf(pose.direction),
            }
      }
      ticks={ticks}
      wheelSlices={wheelSlices}
      trail={planning ? trail : undefined}
      onTrail={stage === 'segment' || drawing ? dropPin : undefined}
    />
  )
  const plane = side === 'coronal' || side === 'sagittal' ? side : null
  const followed = drawing
    ? {
        slice: forkView(trace, fork).slice,
        pixel: toPixel(trace.checkpoints[fork].decision!.junctionLps),
      }
    : { slice: target.slice, pixel: target.pixel }

  return (
    <div
      ref={cachedPictures}
      className={`${frameStyles.module} ${own.bench}`}
      data-route-stage={stage}
    >
      <div className={own.panes}>
        <section
          className={bench.pane}
          aria-label={planning ? TAB_LABEL[side] : 'Bronchoscope'}
          data-route-left={planning ? side : 'scope'}
        >
          <header className={bench.paneHead}>
            <h2>{planning ? TAB_LABEL[side] : 'Bronchoscope'}</h2>
            {planning && sideTabs.length > 1 ? (
              <Tabs label="Beside the CT" tabs={sideTabs} current={side} onPick={pick} />
            ) : null}
          </header>
          {!planning ? (
            <>
              <div className={bench.squareSlot}>
                <ScopeView
                  position={pose.position}
                  direction={pose.direction}
                  up={pose.up}
                  openings={openings}
                  moving={moving}
                  caption={scopeCaption}
                  phase={phase}
                  segmental={mapDivision >= 0 ? frame.side : undefined}
                  onReady={onScopeReady}
                  falloffMm={falloffMmFor(
                    offRoute
                      ? routeRadiusMm(trace, arcNearest(trace, pose.position)) * 0.8
                      : routeRadiusMm(trace, pose.arc),
                  )}
                />
                <AirwayTreeInset
                  trace={trace}
                  position={pose.position}
                  where={over ? target.approachCode : facts.parent.code}
                />
              </div>
              <p className={bench.paneCaption}>{scopeCaption}</p>
            </>
          ) : plane ? (
            <ReferenceCtView
              plane={plane}
              index={planes[plane]}
              onIndexChange={(index) => setPlanes((all) => ({ ...all, [plane]: index }))}
              axialSlice={current.slice}
              focus={followed}
              focusLabel={drawing ? 'division' : 'nodule'}
              target={{ id: target.id }}
              onPick={(point) =>
                show(point.slice, { center: point.pixel, size: current.crop.size })
              }
              wheelPlanes={wheelSlices}
            />
          ) : (
            <>
              {map}
              <p className={bench.paneCaption}>
                {drawing
                  ? 'The circle is the view into the ostium. Click the side of the lit part where each branch leaves.'
                  : 'Each division is drawn inside the branch before it.'}
              </p>
            </>
          )}
        </section>
        <section
          className={bench.pane}
          aria-label={!planning && side === 'map' ? 'Your map' : 'CT'}
          data-route-right={planning ? 'ct' : side}
        >
          <header className={bench.paneHead}>
            <h2>{!planning && side === 'map' ? 'Your map' : 'CT'}</h2>
            {!planning ? (
              <Tabs label="Beside the scope" tabs={sideTabs} current={side} onPick={pick} />
            ) : null}
          </header>
          {!planning && side === 'map' ? (
            <>
              {map}
              <div className={`${bench.paneCaption} ${bench.mapTurnRow}`}>
                {over ? (
                  <span>The star marks the branch that reaches the nodule.</span>
                ) : (
                  <>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={mapTurned}
                      className={bench.mapTurnSwitch}
                      onClick={() => setMapTurned((value) => !value)}
                      data-route-map-turn
                    >
                      <span aria-hidden />
                      Turn the map to the scope
                    </button>
                    <span>
                      {mapTurned && !toScope.reliable
                        ? 'The scope looks along this branch, so the turn is approximate here.'
                        : 'The scope rolls as it enters each branch.'}
                    </span>
                  </>
                )}
              </div>
            </>
          ) : (
            ct
          )}
        </section>
      </div>

      <div className={own.controls} data-route-controls>
        {stage === 'lesion' ? (
          <Lead title="Which lumen runs into the nodule?">
            Step through the slices with the slider, Feet and Head. The dashed ring is the nodule.
            Zoom in and click inside the lumen.
          </Lead>
        ) : stage === 'segment' ? (
          <>
            <Lead title="Which segmental bronchus does it come from?">
              Follow the lumen toward the hilum. Drag to move the picture, click to pin where you
              are.
              {trail.length ? (
                <button type="button" onClick={() => setTrail([])}>
                  Clear the {trail.length === 1 ? 'pin' : 'pins'}
                </button>
              ) : null}
            </Lead>
            <div className={own.buttons} role="group" aria-label="Segmental bronchi">
              {segmentChoices(target).map((choice) => (
                <button
                  key={choice.code}
                  type="button"
                  data-route-bronchus={choice.code}
                  onClick={() => send({ type: 'name', code: choice.code })}
                >
                  {choice.code} · {choice.name}
                </button>
              ))}
            </div>
          </>
        ) : drawing ? (
          <Drawing
            variant={variant}
            run={run}
            send={send}
            forkSlice={forkView(trace, fork).slice}
            onGoToFork={() => show(forkView(trace, fork).slice, forkView(trace, fork).crop)}
            onNumber={canNumber && numbered !== viewKey ? () => setNumbered(viewKey) : undefined}
          />
        ) : stage === 'review' ? (
          <>
            <Lead title="Your map is drawn.">
              Read it through once: which side at each division? The scope flies through the central
              airways and stops where the {target.segment.bronchusCode} bronchus leaves.
            </Lead>
            <div className={own.buttons}>
              <button
                type="button"
                data-main
                onClick={() => send({ type: 'plan', action: { type: 'finish' } })}
              >
                Drive the scope
              </button>
            </div>
          </>
        ) : over ? (
          <Lead title="The scope is beside the nodule.">
            The CT is a tab away. You can still scroll it and read the route again.
          </Lead>
        ) : phase === 'astray' ? (
          <>
            <Lead title="Does this view fit?">
              Compare the branches ahead with the next division on your map.
            </Lead>
            <div className={own.buttons}>
              <button
                type="button"
                data-main
                onClick={() => send({ type: 'nav', action: { type: 'back-out' } })}
              >
                Back out to the fork
              </button>
            </div>
          </>
        ) : choosing ? (
          <>
            <Lead
              title={
                mapDivision < 0
                  ? `Which opening is ${target.segment.bronchusCode}?`
                  : 'Which opening is on the starred side?'
              }
            >
              {mapDivision < 0
                ? 'The openings carry the same numbers on the CT. Scroll from the fork and see which lumen is the airway you followed.'
                : 'Match the letters round the scope view to the words round the map. Click an opening in the view, or here.'}
            </Lead>
            <div className={own.buttons} role="group" aria-label="Openings">
              {facts.openings.map((opening) => (
                <button
                  key={opening.index}
                  type="button"
                  data-route-opening={openingNumber(opening.index)}
                  disabled={nav.declined.includes(opening.index)}
                  onClick={() =>
                    send({ type: 'nav', action: { type: 'choose', option: opening.index } })
                  }
                >
                  Opening {openingNumber(opening.index)}
                </button>
              ))}
            </div>
          </>
        ) : (
          <Lead title={flying ? 'Through the central airways' : 'The scope is moving'}>
            {flying
              ? `It stops in ${patients[variant].parent}, where the choices begin.`
              : 'It stops at the next fork.'}
          </Lead>
        )}
      </div>
    </div>
  )
}

function headingOf(direction: readonly number[]): [number, number] {
  const length = Math.hypot(direction[0], direction[1])
  return length > 0.25 ? [direction[0] / length, direction[1] / length] : [0, 0]
}

function Lead({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={own.lead}>
      <strong>{title}</strong>
      <span>{children}</span>
    </div>
  )
}

/** One division drawn from buttons: the same places as the map's own sides, for the keyboard. */
function Drawing({
  variant,
  run,
  send,
  forkSlice,
  onGoToFork,
  onNumber,
}: {
  variant: RouteVariant
  run: RouteRun
  send: Dispatch<RouteAction>
  forkSlice: number
  onGoToFork: () => void
  onNumber?: () => void
}) {
  const { trace, forks, rim } = routeCase(variant)
  const plan = run.session.plan!
  const decision = trace.checkpoints[forks[plan.division]].decision!
  const count = decision.options.length
  const here = plan.arcs[plan.division]
  const parent = decision.parent.airway.code
  const places: readonly (Sector | null)[] = [7, 0, 1, 6, null, 2, 5, 4, 3]
  return (
    <>
      <div className={own.sides}>
        <div className={bench.sectorGrid} role="group" aria-label="Draw a branch toward">
          {places.map((sector) =>
            sector === null ? (
              <span key="parent">{parent}</span>
            ) : (
              <button
                key={sector}
                type="button"
                data-route-side={sector}
                disabled={here.placed.includes(sector) || here.placed.length >= count}
                onClick={() => send({ type: 'plan', action: { type: 'place-arc', sector } })}
              >
                {sectorPhrase(sector, rim)
                  .replace(/^on the |^between /, '')
                  .replace(/ side$/, '')}
              </button>
            ),
          )}
        </div>
      </div>
      <div className={own.drawn}>
        <p>
          <strong>
            {parent} divides into {count === 3 ? 'three' : 'two'} at about slice {forkSlice}.
          </strong>
        </p>
        {here.placed.length ? (
          <ol className={bench.placedList} aria-label="Branches drawn">
            {here.placed.map((sector, i) => (
              <li key={sector}>
                <strong>{i + 1}</strong>
                <span>{sectorPhrase(sector, rim)}</span>
                <button
                  type="button"
                  aria-pressed={here.leadsOn === i}
                  data-route-leads-on={i + 1}
                  onClick={() => send({ type: 'plan', action: { type: 'lead-on', index: i } })}
                >
                  Toward the nodule
                </button>
                <button
                  type="button"
                  aria-label={`Remove branch ${i + 1}`}
                  onClick={() => send({ type: 'plan', action: { type: 'remove-arc', index: i } })}
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>
        ) : null}
        <div className={own.buttons}>
          <button
            type="button"
            data-main
            data-route-check
            disabled={here.placed.length !== count || here.leadsOn === null}
            onClick={() => send({ type: 'plan', action: { type: 'check-arcs' } })}
          >
            Check this division
          </button>
          <button type="button" onClick={onGoToFork}>
            Back to the fork
          </button>
          {onNumber ? (
            <button type="button" onClick={onNumber} data-route-number>
              Number the branches on the CT
            </button>
          ) : null}
        </div>
      </div>
    </>
  )
}

export default function TraceTheRoute(props: ChallengeProps) {
  const variant = props.variant as RouteVariant
  const patient = patients[variant]
  const reduce = useMemo(() => routeReducer(variant), [variant])
  const [run, send] = useReducer(reduce, variant, startRun)
  const [attempt, setAttempt] = useState(0)
  const finished = isFinished(run)
  const elapsed = useElapsed(!finished, attempt)
  const tasks = useMemo(() => routeTasks(variant, run), [variant, run])

  // Development only: read the run while testing in a browser.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    const { plan, nav, stage } = run.session
    ;(window as unknown as Record<string, unknown>).__traceTheRoute = {
      variant,
      stage,
      plan,
      nav,
      names: run.names,
      looked: run.looked,
      expert: expertSteps(variant),
      tasks,
    }
  }, [variant, run, tasks])

  function restart() {
    send({ type: 'restart' })
    setAttempt((n) => n + 1)
  }

  const rows = finished && !run.revealed ? routeDebrief(variant, run) : []
  const met = rows.filter((row) => row.met).length

  const text = (
    <>
      <Brief>
        {patient.brief.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Brief>
      {finished ? (
        <Debrief
          props={props}
          restart={restart}
          heading={run.revealed ? 'The expert path' : `At the nodule in ${formatDuration(elapsed)}`}
          summary={
            run.revealed ? (
              <ol className="list-decimal space-y-1 pl-5">
                {expertSteps(variant).map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : (
              `${met} of ${rows.length} as an expert would do them.`
            )
          }
          rows={rows}
        >
          {patient.teaching.map((block) => (
            <p key={block.heading}>
              <strong>{block.heading}. </strong>
              {block.body}
            </p>
          ))}
        </Debrief>
      ) : (
        <TaskList
          tasks={tasks}
          elapsed={elapsed}
          note={noteFor(variant, run)}
          onReveal={() => send({ type: 'reveal' })}
        />
      )}
    </>
  )

  const visual = (
    <div className={sim.dark} data-route-challenge={variant}>
      <RouteBench key={attempt} variant={variant} run={run} send={send} />
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
