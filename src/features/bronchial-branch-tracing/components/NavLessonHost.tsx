'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { recordUnitFinished, useStepPolicy, type StepPolicyView } from '@/features/lms/step-policy'
import { Link } from '@/i18n/navigation'
import { TEACHING_SIMULATOR_STATEMENT, summaryLines } from '../content/bench-copy'
import {
  NAMING_KEY,
  NAMING_USE,
  SLICE_DIRECTION_NOTE,
  SUBSEGMENT_NOTE,
} from '../content/course-guide'
import { BASE_PATH, CATALOG_MODULE_ID, METHOD_SOURCE, SOURCE, lessonHref } from '../content/module'
import {
  MATCH_REQUIRED_LESSONS,
  NAV_LESSONS,
  ORIENTATION_CHECK,
  ORIENTATION_CHECK_RESULT,
  ORIENTATION_LESSON,
  REFRESHER_LESSONS,
  buildTrip,
  lessonAfter,
  lessonById,
  lessonLabel,
  type NavLesson,
  type NavTripSpec,
} from '../content/nav-lessons'
import { planSummaryLines } from '../content/plan-copy'
import { ROLL_TITLE } from '../content/roll-copy'
import { DEMO_LESSON_ID } from '../engine/demo-script'
import { ROLL_DRILL_ID } from '../engine/roll-drill'
import { summarize } from '../engine/nav-session'
import {
  navKey,
  orientationShown,
  readNavEntry,
  readOrientationProgress,
  recordOrientationProgress,
  writeNavEntry,
} from '../engine/nav-storage'
import { summarizePlan } from '../engine/plan-session'
import { readPrefs } from '../engine/prefs-storage'
import { recordLessonOpened, setLessonReviewed } from '../engine/selfPacedProgress'
import { tripStepCount, tripUndoneSteps } from '../engine/step-outcomes'
import { ModuleFrame } from './ModuleFrame'
import { TripBench, tripOver } from './TripBench'
import { useHydrated } from './useHydrated'
import { useTrip } from './useTrip'
import styles from './nav-bench.module.css'
// Kept below the module frame: the frame's stylesheet has to load before the bench's, which
// overrides it at equal weight, and a file that brings in the bench first reverses the two.
import { DemoPlayer } from './DemoPlayer'
import { RollDrillBench } from './RollDrillBench'

/**
 * One lesson, the demonstration or the drill, at the Learn address.
 *
 * Step policy (owner decision 2026-11-29, `@/features/lms/step-policy`). No step here is passed by
 * leaving it: a check lands, or the bench is asked to show it. Where a program requires each step,
 * the benches offer "Show me" for a step only after the learner's own attempt at it, and a lesson's
 * trip list does not open a trip ahead of the one reached. Under either policy the end of a lesson
 * reports how many of its steps were not done in this run (`engine/step-outcomes.ts`): a count,
 * with nothing about a mark, a choice or a try.
 */
export function NavLessonHost({ requestedId }: { requestedId?: string }) {
  const lesson = lessonById(requestedId) ?? NAV_LESSONS[0]
  const hydrated = useHydrated()
  // The demonstration has the Learn address of a lesson, but it is watched, not worked: it has
  // no place to save and is not one of the lessons.
  const demo = requestedId === DEMO_LESSON_ID
  // So has the drill: one bench of its own, five divisions, nothing saved but that it was done.
  const drill = requestedId === ROLL_DRILL_ID
  return (
    <ModuleFrame section="learn" activity>
      {hydrated ? (
        demo ? (
          <DemoPlayer />
        ) : drill ? (
          <RollDrill />
        ) : (
          <LessonTrips key={lesson.id} lesson={lesson} />
        )
      ) : (
        <section aria-busy="true">
          <p role="status" style={{ padding: '1rem' }}>
            Loading {demo ? 'the demonstration' : drill ? ROLL_TITLE : lessonLabel(lesson, ': ')}…
          </p>
        </section>
      )}
    </ModuleFrame>
  )
}

/**
 * Turning the CT is asked for in the first lesson, and afterwards until the learner has shown it,
 * on a drive that reads the CT at each fork. A drive that follows a map never waits for it: the CT
 * was read in planning, and past the ostium the map is what sits beside the scope.
 */
function matchOptionalFor(lesson: NavLesson, spec: NavTripSpec) {
  const drivesWithMap = Boolean(spec.from && spec.plan?.parts.includes('arcs'))
  return (
    !MATCH_REQUIRED_LESSONS.includes(lesson.id) &&
    (drivesWithMap || orientationShown(readOrientationProgress()))
  )
}
const buildLessonTrip = (lesson: NavLesson, index: number) =>
  buildTrip(lesson.trips[index], {
    matchOptional: matchOptionalFor(lesson, lesson.trips[index]),
    cruise: !readPrefs().everyFork,
  })

function LessonTrips({ lesson }: { lesson: NavLesson }) {
  const key = navKey('learn', lesson.id)
  const stepPolicy = useStepPolicy(CATALOG_MODULE_ID)
  const [tripIndex, setTripIndex] = useState(() => {
    const saved = readNavEntry(key).entry
    if (!saved) return 0
    const last = lesson.trips.length - 1
    // A lesson already driven to its end opens again from its first trip.
    if (saved.leg >= last && tripOver(saved.trip)) {
      writeNavEntry(key, null)
      return 0
    }
    return Math.min(last, saved.leg)
  })
  useEffect(() => {
    recordLessonOpened(lesson.id)
  }, [lesson.id])
  // The furthest trip the learner has come to on this visit, by finishing the one before it or by
  // opening the lesson at a saved place. Where each step is required, the trip list opens none
  // beyond it.
  const [furthestTrip, setFurthestTrip] = useState(tripIndex)
  // What each trip finished on this visit came to: its steps the bench showed untried.
  const tripUndone = useRef<Record<number, number>>({})
  const onTripOver = useCallback(
    (index: number, undone: number) => {
      tripUndone.current[index] = undone
      if (index !== lesson.trips.length - 1) return
      // The end of the lesson. A trip not driven to its end on this visit was not reached in this
      // run, so every one of its steps counts as not done.
      const undoneSteps = lesson.trips.reduce((sum, _, i) => {
        const finished = tripUndone.current[i]
        if (finished !== undefined) return sum + finished
        const built = buildLessonTrip(lesson, i)
        return sum + tripStepCount(built.trip, built.trace, built.target)
      }, 0)
      recordUnitFinished(CATALOG_MODULE_ID, lesson.id, { undoneSteps })
    },
    [lesson],
  )
  // The orientation check: which of its forks matched at the first check, on this visit.
  const [firstCheck, setFirstCheck] = useState<Record<number, boolean>>({})
  const onFirstCheck = useCallback(
    (index: number, clean: boolean) =>
      setFirstCheck((all) => (all[index] === clean ? all : { ...all, [index]: clean })),
    [],
  )
  return (
    <Trip
      key={tripIndex}
      lesson={lesson}
      tripIndex={tripIndex}
      storageKey={key}
      firstCheck={firstCheck}
      onFirstCheck={onFirstCheck}
      onNext={() => {
        const next = Math.min(lesson.trips.length - 1, tripIndex + 1)
        setFurthestTrip((furthest) => Math.max(furthest, next))
        setTripIndex(next)
      }}
      onTrip={(index) => {
        if (!stepPolicy.allowSkip && index > furthestTrip) return
        setFurthestTrip((furthest) => Math.max(furthest, index))
        setTripIndex(index)
      }}
      stepPolicy={stepPolicy}
      furthestTrip={furthestTrip}
      onTripOver={onTripOver}
    />
  )
}

function Trip({
  lesson,
  tripIndex,
  storageKey,
  firstCheck,
  onFirstCheck,
  onNext,
  onTrip,
  stepPolicy,
  furthestTrip,
  onTripOver,
}: {
  lesson: NavLesson
  tripIndex: number
  storageKey: string
  firstCheck: Record<number, boolean>
  onFirstCheck: (index: number, clean: boolean) => void
  onNext: () => void
  onTrip: (index: number) => void
  stepPolicy: StepPolicyView
  furthestTrip: number
  /** Told when this trip is over: how many of its steps the bench showed untried. */
  onTripOver: (index: number, undoneSteps: number) => void
}) {
  const trip = useMemo(() => buildLessonTrip(lesson, tripIndex), [lesson, tripIndex])
  const [session, dispatch] = useTrip(trip.trace, trip.target, trip.trip, storageKey, tripIndex)
  const lastTrip = tripIndex === lesson.trips.length - 1
  const over = tripOver(session)
  // Counted once, when the trip ends. Restarting the trip and ending it again counts it again.
  const undoneHere = over ? tripUndoneSteps(trip.trip, session) : null
  useEffect(() => {
    if (undoneHere !== null) onTripOver(tripIndex, undoneHere)
  }, [undoneHere, tripIndex, onTripOver])
  useEffect(() => {
    // Reaching the end of a lesson is the learner's place in the course, not a result.
    if (over && lastTrip) setLessonReviewed(lesson.id, true)
    if (over && lastTrip && lesson.id === ORIENTATION_LESSON)
      recordOrientationProgress({ lessonOneDone: true })
  }, [over, lastTrip, lesson.id])
  // The orientation check: this fork matched at the first check, without being shown.
  const isCheck = lesson.id === ORIENTATION_CHECK.id
  const forkLog = session.nav?.log[0]
  const cleanHere = Boolean(
    forkLog?.matchAsked && !forkLog.matchMisses && !forkLog.matchShown && over,
  )
  useEffect(() => {
    if (isCheck && over) onFirstCheck(tripIndex, cleanHere)
  }, [isCheck, over, tripIndex, cleanHere, onFirstCheck])
  const allFirstCheck =
    isCheck && lesson.trips.every((_, i) => (i === tripIndex ? cleanHere : firstCheck[i] === true))
  // After the check: on to planning, or to the first refresher when a fork did not match.
  const next = isCheck && !allFirstCheck ? REFRESHER_LESSONS[0] : lessonAfter(lesson.id)
  const stations = trip.trip.nav?.stations ?? []
  const forkNames = stations.map(
    (station) => trip.trace.checkpoints[station.checkpointIndex].decision!.parent.airway.code,
  )
  // A count of first tries says something only over a route of several forks.
  const summary = [
    ...(session.plan && trip.trip.plan
      ? planSummaryLines(summarizePlan(trip.trip.plan, session.plan))
      : []),
    ...(session.nav && stations.length >= 3 ? summaryLines(summarize(session.nav), forkNames) : []),
  ]
  const arrived = session.nav?.phase === 'arrived'
  return (
    <TripBench
      section="learn"
      title={lessonLabel(lesson)}
      subtitle={
        lesson.trips.length > 1
          ? `Trip ${tripIndex + 1} of ${lesson.trips.length} · ${trip.spec.title}`
          : trip.spec.title
      }
      trace={trip.trace}
      target={trip.target}
      trip={trip.trip}
      teach={trip.teach}
      planTeach={trip.spec.plan?.teach}
      divisionTeach={trip.divisionTeach}
      locators={trip.spec.plan?.locators}
      intro={trip.spec.intro}
      independent={trip.spec.independent}
      help={!lesson.unaided}
      session={session}
      dispatch={dispatch}
      stepPolicy={stepPolicy}
      closing={
        lastTrip
          ? {
              heading: arrived
                ? 'You have reached the lesion. End of the lesson.'
                : isCheck
                  ? 'End of the check'
                  : 'End of the lesson',
              body: [
                ...(isCheck
                  ? [
                      allFirstCheck
                        ? ORIENTATION_CHECK_RESULT.matched
                        : ORIENTATION_CHECK_RESULT.notYet,
                    ]
                  : []),
                lesson.closing,
                ...summary,
                TEACHING_SIMULATOR_STATEMENT,
              ],
              next: next
                ? { label: lessonLabel(next, ': '), href: lessonHref(next.id) }
                : { label: `Drill: ${ROLL_TITLE}`, href: lessonHref(ROLL_DRILL_ID) },
            }
          : {
              heading: arrived ? 'You have reached the lesion' : 'End of this trip',
              body: [...summary, `Next: ${lesson.trips[tripIndex + 1].title}.`],
              next: { label: 'Next trip', onActivate: onNext },
            }
      }
      exit={<Link href={BASE_PATH}>Course overview</Link>}
      notes={
        <details className={styles.notes} data-lesson-notes>
          <summary>Lesson notes</summary>
          <p>{lesson.concept}</p>
          <p>
            <strong>After this lesson you can:</strong> {lesson.objective}
          </p>
          {lesson.trips.length > 1 && (
            <ol className={styles.tripList}>
              {lesson.trips.map((spec, index) => (
                <li key={spec.title} data-trip-current={index === tripIndex || undefined}>
                  {/* Where each step is required, a trip ahead of the one reached is named, not opened. */}
                  {index === tripIndex || (!stepPolicy.allowSkip && index > furthestTrip) ? (
                    spec.title
                  ) : (
                    <button onClick={() => onTrip(index)}>{spec.title}</button>
                  )}
                </li>
              ))}
            </ol>
          )}
          <dl>
            <dt>Names</dt>
            <dd>
              {NAMING_KEY} {NAMING_USE} {SUBSEGMENT_NOTE}
            </dd>
            <dt>Slices</dt>
            <dd>{SLICE_DIRECTION_NOTE}</dd>
            <dt>Sources</dt>
            <dd>
              <a href={METHOD_SOURCE.url} target="_blank" rel="noreferrer">
                {METHOD_SOURCE.title}
              </a>
            </dd>
            <dd>
              <a href={SOURCE.url} target="_blank" rel="noreferrer">
                {SOURCE.title}
              </a>
            </dd>
          </dl>
        </details>
      }
    />
  )
}

/** The drill, opened: its place in the course is that it was opened, and then that it was done. */
function RollDrill() {
  const stepPolicy = useStepPolicy(CATALOG_MODULE_ID)
  useEffect(() => {
    recordLessonOpened(ROLL_DRILL_ID)
  }, [])
  return (
    <RollDrillBench
      exit={<Link href={BASE_PATH}>Course overview</Link>}
      next={{ label: 'Practice: pick a lesion', href: `${BASE_PATH}/practice` }}
      stepPolicy={stepPolicy}
      onDone={({ undoneSteps }) => {
        setLessonReviewed(ROLL_DRILL_ID, true)
        recordUnitFinished(CATALOG_MODULE_ID, ROLL_DRILL_ID, { undoneSteps })
      }}
    />
  )
}
