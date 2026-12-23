'use client'

import dynamic from 'next/dynamic'
import { memo, useCallback, useEffect, useMemo, useState } from 'react'
import type { AirwayAnatomyEmbedOptions } from '@/components/airway-anatomy/AirwayAnatomyModule'
import { resolveAdminAirwayAssetPath } from '@/lib/airway-anatomy/admin-assets'
import type { AirwayScopeLocation } from '@/lib/airway-anatomy/scope-location'
import type {
  AirwayAnatomyCaseManifest,
  AirwayGraph,
  CenterlineLabels,
  ScopePoseSnapshot,
  Vec3,
} from '@/lib/airway-anatomy/types'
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
import { CtPane, type LoadedCt } from './CtPane'
import {
  airwayMap,
  canConfirm,
  canName,
  expertSteps,
  finished,
  matchDebrief,
  matchNote,
  matchReducer,
  matchTasks,
  matchTeaching,
  movedTo,
  patients,
  startRun,
  type AirwayMap,
  type MatchAction,
  type MatchVariant,
  type Tip,
} from './logic'
import styles from './match-the-ct.module.css'

const AirwayModule = dynamic(
  () =>
    import('@/components/airway-anatomy/AirwayAnatomyModule').then(
      (loaded) => loaded.AirwayAnatomyModule,
    ),
  { ssr: false, loading: () => <p role="status">Loading the airway…</p> },
)

/** The case the module opens by default (`HUMAN_AIRWAY_CASE`), named here so the module loads lazily. */
const MANIFEST_URL = '/airway-anatomy/case-001/case_manifest.json'

/** The case's CT, read once for this page: about 28 MB. A failed read may be tried again. */
type CaseCt = LoadedCt & { readonly ostia: AirwayAnatomyCaseManifest['ostialLandmarks'] }
let caseCt: Promise<CaseCt> | null = null

function loadCaseCt(): Promise<CaseCt> {
  const read = async (url: string) => {
    const response = await fetch(resolveAdminAirwayAssetPath(url))
    if (!response.ok) throw new Error(`CT request failed (${response.status})`)
    return response
  }
  caseCt ??= (async () => {
    const manifest = (await (await read(MANIFEST_URL)).json()) as AirwayAnatomyCaseManifest
    const raw = await (await read(manifest.assets.ctPreviewRaw)).arrayBuffer()
    return { asset: manifest.ct, volume: new Int16Array(raw), ostia: manifest.ostialLandmarks }
  })().catch((error) => {
    caseCt = null
    throw error
  })
  return caseCt
}

type LoadedAirway = { readonly graph: AirwayGraph; readonly labels: CenterlineLabels }

/**
 * The synchronized bronchoscopy itself, through its `embed` options: names, location, tree and
 * linked CT off while the learner works, names and tree on once the challenge is over. The CT
 * stays off here throughout: it follows the tip, which would answer the first task.
 */
const ScopePane = memo(function ScopePane({
  variant,
  attempt,
  over,
  onAirway,
  onLocation,
  onPose,
}: {
  variant: MatchVariant
  attempt: number
  over: boolean
  onAirway: (airway: LoadedAirway) => void
  onLocation: (location: AirwayScopeLocation) => void
  onPose: (pose: ScopePoseSnapshot) => void
}) {
  const { start, target } = patients[variant]
  const embed = useMemo<AirwayAnatomyEmbedOptions>(
    () => ({
      start: { ...start, key: `${variant}:${attempt}` },
      branchLabels: over ? 'shown' : 'hidden',
      showLocation: over,
      chrome: { header: false, modeStrip: false, ct: false, tree: over },
      onCaseLoaded: onAirway,
      onLocationChange: onLocation,
      onPoseChange: onPose,
      target: over ? { abbr: target, showBeacon: true } : null,
    }),
    [start, target, variant, attempt, over, onAirway, onLocation, onPose],
  )
  return <AirwayModule embed={embed} />
})

export default function MatchTheCt(props: ChallengeProps) {
  const variant = props.variant as MatchVariant
  const patient = patients[variant]
  const [ct, setCt] = useState<CaseCt | null>(null)
  const [ctFailed, setCtFailed] = useState(false)
  const [ctAttempt, setCtAttempt] = useState(0)
  const [airway, setAirway] = useState<LoadedAirway | null>(null)
  const [run, setRun] = useState(() => startRun(variant))
  const [tip, setTip] = useState<Tip | null>(null)
  const [attempt, setAttempt] = useState(0)

  const map = useMemo<AirwayMap | null>(
    () => (airway && ct ? airwayMap(airway.graph, airway.labels, ct.ostia) : null),
    [airway, ct],
  )
  const over = finished(run)
  const elapsed = useElapsed(map !== null && tip !== null && !over, attempt)

  useEffect(() => {
    let gone = false
    loadCaseCt().then(
      (loaded) => {
        if (!gone) setCt(loaded)
      },
      () => {
        if (!gone) setCtFailed(true)
      },
    )
    return () => {
      gone = true
    }
  }, [ctAttempt])

  const send = useCallback(
    (action: MatchAction) => {
      if (map) setRun((current) => matchReducer(variant, map, current, action))
    },
    [variant, map],
  )
  const onLocation = useCallback(
    (location: AirwayScopeLocation) => setRun((current) => movedTo(current, location.edgeId)),
    [],
  )
  const onPose = useCallback(
    (pose: ScopePoseSnapshot) => setTip({ edgeId: pose.edgeId, lps: pose.tipLps }),
    [],
  )

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return
    const shared = window as unknown as Record<string, unknown>
    shared.__matchTheCt = { variant, run, tip, crosshair: patient.crosshair }
    return () => {
      delete shared.__matchTheCt
    }
  }, [variant, run, tip, patient])

  function restart() {
    setRun(startRun(variant))
    setTip(null)
    setAttempt((n) => n + 1)
  }

  const tasks = matchTasks(variant, run)
  const marking = !over && !tasks[1].done
  const fitted = useMemo<Vec3[]>(
    () => run.marks.filter((mark) => mark.fits).map((mark) => mark.at),
    [run.marks],
  )
  const rows = over && map && !run.revealed ? matchDebrief(variant, map, run) : []
  const met = rows.filter((row) => row.met).length

  const text = (
    <>
      <Brief>
        {patient.brief.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Brief>
      {over && map ? (
        <Debrief
          props={props}
          restart={restart}
          heading={run.revealed ? 'The expert path' : `Done in ${formatDuration(elapsed)}`}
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
          {matchTeaching(variant, map, run).map((block) => (
            <p key={block.heading}>
              <strong>{block.heading}. </strong>
              {block.body}
            </p>
          ))}
          <p>
            The names and the 3D airway are on now, and the CT can show the tip. Drive on to compare
            them.
          </p>
        </Debrief>
      ) : (
        <TaskList
          tasks={tasks}
          elapsed={elapsed}
          note={matchNote(variant, run)}
          onReveal={map ? () => send({ type: 'reveal' }) : undefined}
        />
      )}
    </>
  )

  const visual = (
    <div className={sim.dark} data-match-challenge={variant}>
      <div className={styles.panes}>
        <div className={styles.pane} data-match-scope>
          <ScopePane
            variant={variant}
            attempt={attempt}
            over={over}
            onAirway={setAirway}
            onLocation={onLocation}
            onPose={onPose}
          />
        </div>
        <div className={styles.pane}>
          {ct ? (
            <CtPane
              key={`${variant}:${attempt}`}
              ct={ct}
              crosshair={patient.crosshair}
              marks={fitted}
              tip={over ? (tip?.lps ?? null) : null}
              onMark={marking && map && tip ? (at) => send({ type: 'mark', at, tip }) : undefined}
            />
          ) : ctFailed ? (
            <p role="alert">
              The CT could not be loaded.{' '}
              <button
                type="button"
                className={sim.button}
                onClick={() => {
                  setCtFailed(false)
                  setCtAttempt((n) => n + 1)
                }}
              >
                Reload the CT
              </button>
            </p>
          ) : (
            <p role="status">Loading the CT…</p>
          )}
          {!over && canConfirm(variant, run) ? (
            <div className={sim.row}>
              <button
                type="button"
                className={`${sim.button} ${styles.primary}`}
                disabled={!tip}
                onClick={() => tip && send({ type: 'confirm', tip })}
              >
                The tip is at the crosshair
              </button>
            </div>
          ) : null}
          {canName(run) ? (
            <fieldset className={sim.group}>
              <legend>Name the segment</legend>
              <div className={styles.names}>
                {patient.names.map((entry) => (
                  <button
                    key={entry.code}
                    type="button"
                    className={sim.button}
                    data-segment={entry.code}
                    onClick={() => send({ type: 'name', code: entry.code })}
                  >
                    {entry.code} · {entry.name}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}
        </div>
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
