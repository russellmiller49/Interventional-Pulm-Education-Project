'use client'

import type { Route } from 'next'
import { Check as CheckIcon, Minus } from 'lucide-react'
import Link from 'next/link'
import { useState, useSyncExternalStore } from 'react'

import { markModuleSection } from '@/features/learning-module/engine/moduleProgress'
import { cn } from '@/lib/cn'

import { Console } from '../console/Console'
import { SampleTray } from '../console/SampleTray'
import { ScopeChoice } from '../console/ScopeChoice'
import { TALC_NAMES } from '../console/Survey'
import { SitePicker, siteName } from '../console/SitePicker'
import { WithSession } from '../console/Stage'
import { goodSite } from '../console/Ultrasound'
import { useSession, useSnapshot } from '../console/useSession'
import { judgeBite } from '../content/bites'
import { MODULE } from '../content/lessons'
import { diagnosed, patients, type SimPatient } from '../content/patients'
import { ZONE_NAMES } from '../engine/naming'
import { SCOPES } from '../engine/scope'
import { coated, type Session, SURVEY, surveyed, TALC_ZONES } from '../engine/session'
import { Item } from '../lessons/Item'
import { SurveyProgress, TalcProgress, useGuide, useTalcGuide } from '../lessons/SurveyLesson'
import { LungTest } from '../lessons/TalcLesson'
import { VIEWS } from '../scene/ChestScene'

type Phase = 'port' | 'scope' | 'inside' | 'close' | 'debrief'
const PHASES: { id: Phase; label: string }[] = [
  { id: 'port', label: 'Port' },
  { id: 'scope', label: 'Scope' },
  { id: 'inside', label: 'Inside' },
  { id: 'close', label: 'Finish' },
  { id: 'debrief', label: 'Review' },
]

interface Run {
  phase: Phase
  /** Unsafe sites tried. */
  tries: number
  site: string
  tested: boolean
  drain: 'tube' | 'catheter' | null
}
const START: Run = { phase: 'port', tries: 0, site: '', tested: false, drain: null }

const primary =
  'inline-flex w-full items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50'

type Guides = { survey: ReturnType<typeof useGuide>; talc: ReturnType<typeof useTalcGuide> }

function Inside({
  session,
  patient,
  guides,
  onFinish,
}: {
  session: Session
  patient: SimPatient
  guides: Guides
  onFinish: () => void
}) {
  const shot = useSnapshot(session)
  const dusted = TALC_ZONES.filter((zone) => coated(shot.dust, zone) >= 1).length
  const seen = SURVEY.filter((zone) => surveyed(shot.seen, zone) >= 1).length
  const good = shot.bites.filter((bite) => judgeBite(bite).good).length
  const last = shot.bites.at(-1)
  const verdict = last && judgeBite(last)
  const aim = patient.infected?.samples ?? 5
  return (
    <>
      <ul className="space-y-1 text-sm leading-6">
        <Item done={shot.fluid === 0}>
          {shot.fluid === 0
            ? `Drained: ${(shot.drained / 1000).toFixed(1)} L`
            : `Drain: ${(shot.fluid / 1000).toFixed(1)} L left`}
        </Item>
        {session.pockets?.met && (
          <Item done={!session.walled}>
            Pockets open: {shot.pockets.filter(({ open }) => open).length} of {shot.pockets.length}
          </Item>
        )}
        <Item done={seen === SURVEY.length}>
          Survey: {seen} of {SURVEY.length} regions
        </Item>
        <Item done={good >= aim}>
          Biopsies: {good} good
          {shot.bites.length > good ? `, ${shot.bites.length - good} not usable` : ''}
        </Item>
        <Item done={shot.talcUsed > 0}>
          Talc, if you judge it right:{' '}
          {shot.talcUsed > 0
            ? `${shot.talcUsed.toFixed(1)} g, ${dusted} of ${TALC_ZONES.length} regions`
            : 'none given'}
        </Item>
      </ul>
      {shot.submerged && shot.fluid > 0 && !shot.catheter && (
        <p className="text-sm leading-6">
          The lens is under the fluid. Choose Suction and drain, through the scope or with a
          catheter, until the air-fluid level shows. Then follow it down.
        </p>
      )}
      {session.pockets?.met && session.walled && (
        <p className="text-sm leading-6">
          Suction empties only the pocket the tip is in. Bring the closed forceps up to the septum,
          clear of the lung, and open it with several passes until it comes down.
        </p>
      )}
      {shot.tool !== 'talc' && <SampleTray bites={shot.bites} />}
      {verdict && shot.tool !== 'talc' && (
        <p
          aria-live="polite"
          className={cn(
            'rounded-lg border-l-4 px-3 py-1.5 text-sm leading-6',
            verdict.good
              ? 'border-emerald-500 bg-emerald-500/10'
              : 'border-amber-500 bg-amber-500/10',
          )}
        >
          <strong>{verdict.title}.</strong> {verdict.text}
        </p>
      )}
      {shot.tool === 'talc' ? (
        <div className="space-y-2">
          <h3 className="font-semibold">Where the talc is</h3>
          <TalcProgress session={session} guide={guides.talc} />
        </div>
      ) : (
        <details className="rounded-lg border border-border px-3 py-2 text-sm">
          <summary className="cursor-pointer font-semibold">Regions seen</summary>
          <div className="mt-2 space-y-2">
            <SurveyProgress session={session} guide={guides.survey} />
          </div>
        </details>
      )}
      <button type="button" className={primary} onClick={onFinish}>
        Finish inside
      </button>
    </>
  )
}

function Debrief({ session, patient, run }: { session: Session; patient: SimPatient; run: Run }) {
  const shot = useSnapshot(session)
  const aim = patient.infected?.samples ?? 5
  const { pockets } = session
  const opened = shot.pockets.filter(({ open }) => open).length
  const missed = SURVEY.filter((zone) => surveyed(shot.seen, zone) < 1)
  const good = shot.bites.filter((bite) => judgeBite(bite).good)
  const empty = shot.bites.filter(({ mm }) => mm === 0).length
  const poor = shot.bites.filter((bite) => bite.mm > 0 && !judgeBite(bite).good)
  const counted = diagnosed(patient, shot.bites)
  const kinds = [...new Set(shot.bites.map(({ forceps }) => forceps))]
  if (!kinds.length) kinds.push(SCOPES[shot.kind].forceps)
  const bare = TALC_ZONES.filter((zone) => coated(shot.dust, zone) < 1)
  const caked = shot.heaped > 0.04
  const talc = shot.talcUsed > 0.5
  const early = shot.bites.some(({ ready }) => !ready)
  const dusted = shot.bites.some((bite) => bite.dusted)
  const rows: { fine: boolean; title: string; text: string }[] = [
    {
      fine: run.tries === 0,
      title: `Port: ${run.site}`,
      text:
        run.tries === 0
          ? 'Fluid, sliding lung and distance from the diaphragm were all right the first time.'
          : `Reached after ${run.tries} unsafe ${run.tries === 1 ? 'choice' : 'choices'}. Scan more sites before you commit.`,
    },
    {
      fine: shot.fluid === 0,
      title:
        shot.fluid === 0 ? 'Drained to dryness' : `${(shot.fluid / 1000).toFixed(1)} L left behind`,
      text:
        shot.fluid === 0
          ? 'All of the pleura could be seen.'
          : patient.infected
            ? 'Fluid left behind is infected fluid left behind.'
            : 'Pleura under fluid is pleura you did not see, and talc will not reach it.',
    },
    ...(pockets
      ? [
          {
            fine: opened === shot.pockets.length,
            title: `Pockets: ${opened} of ${shot.pockets.length} open to the tube`,
            text:
              opened === shot.pockets.length
                ? 'One space again, so one tube can drain it.'
                : 'What is still walled off cannot reach the tube, and the infection goes on there.',
          },
          ...(pockets.tears.length
            ? [
                {
                  fine: pockets.close === 0,
                  title: pockets.close
                    ? `Close to the lung: ${pockets.close} of ${pockets.tears.length} passes`
                    : 'Clear of the lung',
                  text: pockets.close
                    ? 'Fibrin pulled off the lung can tear it and leave an air leak. Open a septum near its middle.'
                    : 'You opened the septa away from the lung, where nothing but fibrin gives way.',
                },
              ]
            : []),
          {
            fine: pockets.at(session.port.p) === pockets.largest,
            title: 'Pocket under the port',
            text:
              pockets.at(session.port.p) === pockets.largest
                ? 'Over the largest pocket, with the most room to work.'
                : 'Over one of the smaller pockets. The largest one gives more room to work, and a clear view of the septa on both sides.',
          },
        ]
      : []),
    {
      fine: missed.length === 0,
      title: `Survey: ${SURVEY.length - missed.length} of ${SURVEY.length} regions`,
      text: missed.length
        ? `Not covered: ${missed.map((zone) => ZONE_NAMES[zone].toLowerCase()).join(', ')}.`
        : 'All seven regions seen.',
    },
    {
      fine: patient.scope.better === 'either' || kinds.includes('rigid'),
      title: `Scope: ${kinds.map((kind) => (kind === 'rigid' ? 'rigid' : 'flex-rigid')).join(', then ')}`,
      text: patient.scope.why,
    },
    {
      fine: good.length >= aim && poor.length === 0,
      title: `Biopsies: ${good.length} good, ${poor.length} from a poor site${empty ? `, ${empty} empty` : ''}`,
      text: `${
        poor.length
          ? `Avoid: ${[...new Set(poor.map((bite) => judgeBite(bite).title.toLowerCase()))].join(', ')}.`
          : good.length >= aim
            ? 'All on rib, and enough of them.'
            : good.length
              ? `Safe, but fewer than ${aim === 2 ? 'two' : 'five'}.`
              : patient.infected
                ? 'Without tissue there is nothing to culture but fluid. Take at least two.'
                : 'Without tissue there is no diagnosis. Take at least five.'
      }${good.length && !patient.infected ? ` ${good.filter(({ fat }) => fat).length} of ${good.length} good samples held fat.` : ''}${patient.infected ? ` ${patient.infected.why}` : ''}`,
    },
    ...(shot.bites.length
      ? [
          {
            fine: !early && !dusted,
            title: 'Order',
            text: dusted
              ? 'You took biopsies after talc. Talc hides the pleura and spoils the samples.'
              : early
                ? 'You took a biopsy before the chest was dry and fully surveyed. Blood then hides what lies below.'
                : 'Dry, surveyed, then sampled.',
          },
        ]
      : []),
    {
      fine: talc === patient.talc.give || (patient.talc.either === true && counted),
      title: talc ? `Talc: ${shot.talcUsed.toFixed(1)} g` : 'No talc',
      text: `${patient.talc.why}${run.tested || patient.infected ? '' : ' You did not test whether the lung comes up.'}`,
    },
    ...(talc
      ? [
          {
            fine: bare.length === 0 && !caked,
            title: `Spread: ${TALC_ZONES.length - bare.length} of ${TALC_ZONES.length} regions dusted`,
            text: `${
              bare.length
                ? `Still bare: ${bare.map((zone) => TALC_NAMES[zone].toLowerCase()).join(', ')}. Dust these before you finish: the aim is an even coat.`
                : 'A coat over the wall, the diaphragm and the lung.'
            }${caked ? ' Some of it caked in one place: stay farther back and keep moving.' : ''}`,
          },
          {
            fine: !shot.hurt,
            title: shot.hurt ? 'Talc before analgesia' : 'Analgesia before talc',
            text: shot.hurt
              ? 'Talc on the pleura hurts, and pain can bring on a vasovagal reaction. Give analgesia first, so the patient stays still.'
              : 'The patient stayed comfortable and still.',
          },
        ]
      : []),
    {
      fine: run.drain === patient.drain.choice,
      title: run.drain === 'catheter' ? 'Indwelling pleural catheter' : 'Chest tube',
      text: patient.drain.why,
    },
  ]
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-primary/40 bg-primary/5 p-3">
        <p className="text-sm font-semibold text-muted-foreground">Pathology</p>
        <p className="font-semibold leading-6">
          {shot.bites.length === 0
            ? 'No tissue was sent.'
            : counted
              ? patient.result
              : patient.missed}
        </p>
        {!counted && <p className="mt-2 text-sm leading-6">What was there: {patient.result}</p>}
      </div>
      <ul className="!list-none space-y-2 !pl-0 text-sm leading-6">
        {rows.map(({ fine, title, text }) => (
          <li key={title} className="flex gap-2 !pl-0">
            {fine ? (
              <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-emerald-600" aria-label="Good" />
            ) : (
              <Minus className="mt-1 h-4 w-4 shrink-0 text-amber-600" aria-label="To improve" />
            )}
            <span>
              <strong>{title}.</strong> {text}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm leading-6">
        <strong>What follows.</strong> {patient.next}
      </p>
    </div>
  )
}

const quiet = () => () => {}

/** The instrument in use, before and after the chest has loaded. */
function useTool(session: Session | null) {
  const read = () => session?.tool ?? 'none'
  return useSyncExternalStore(session?.subscribe ?? quiet, read, read)
}

function Patient({
  patient,
  onDone,
  onNext,
}: {
  patient: SimPatient
  onDone: () => void
  onNext: (() => void) | null
}) {
  const [attempt, setAttempt] = useState(0)
  const [run, setRun] = useState<Run>(START)
  const state = useSession(`${patient.id}-${attempt}`, patient.chest, { kind: 'rigid-30' })
  const { session } = state
  const guides = { survey: useGuide(session), talc: useTalcGuide(session) }
  const tool = useTool(session)
  const target = (tool === 'talc' ? guides.talc : guides.survey).target
  const step = PHASES.findIndex(({ id }) => id === run.phase)
  return (
    <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(21rem,25rem)_minmax(0,1fr)]">
      <div className="order-2 min-h-0 space-y-4 overflow-y-auto border-border px-5 py-4 text-[15px] leading-6 lg:order-1 lg:border-r">
        <ol className="flex gap-1 text-xs font-medium" aria-label="Steps">
          {PHASES.map(({ id, label }, i) => (
            <li
              key={id}
              aria-current={i === step ? 'step' : undefined}
              className={cn(
                'flex-1 border-t-4 pt-1',
                i < step
                  ? 'border-emerald-500'
                  : i === step
                    ? 'border-primary'
                    : 'border-muted text-muted-foreground',
              )}
            >
              {label}
            </li>
          ))}
        </ol>
        <div>
          <h2 className="text-lg font-semibold">{patient.title}</h2>
          {(run.phase === 'port' || run.phase === 'scope') && (
            <p className="mt-1">{patient.story}</p>
          )}
        </div>
        {(run.phase === 'port' || run.phase === 'scope' || run.phase === 'close') && (
          <dl className="space-y-1.5 text-sm">
            {patient.facts.map(({ label, value }) => (
              <div key={label} className="rounded-lg bg-muted px-3 py-1.5">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        {run.phase === 'port' && <p>Scan the side of the chest and choose where to go in.</p>}
        {run.phase === 'scope' && (
          <p>
            The scope is chosen at setup, with its trocar. Look at each one in the port at the{' '}
            {run.site}, then choose. Here you can also change scope once inside, to compare them.
          </p>
        )}
        {session && run.phase === 'inside' && (
          <Inside
            session={session}
            patient={patient}
            guides={guides}
            onFinish={() => {
              session.setTool('none')
              setRun({ ...run, phase: 'close' })
            }}
          />
        )}
        {run.phase === 'close' && (
          <div className="space-y-3">
            <p className="font-semibold">What do you leave in the chest?</p>
            {(
              [
                ['tube', 'A chest tube through the port'],
                ['catheter', 'An indwelling pleural catheter, to drain at home'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setRun({ ...run, drain: id, phase: 'debrief' })
                  onDone()
                }}
                className="block w-full rounded-lg border border-border px-3 py-2 text-left text-sm font-medium hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className="text-sm font-medium text-primary underline underline-offset-2"
              onClick={() => setRun({ ...run, phase: 'inside' })}
            >
              Go back inside
            </button>
          </div>
        )}
        {session && run.phase === 'debrief' && (
          <>
            <Debrief session={session} patient={patient} run={run} />
            <div className="flex flex-wrap gap-2">
              {onNext && (
                <button type="button" className={cn(primary, 'w-auto')} onClick={onNext}>
                  Next patient
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAttempt(attempt + 1)
                  guides.survey.clear()
                  guides.talc.clear()
                  setRun(START)
                }}
                className="rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Same patient again
              </button>
            </div>
          </>
        )}
      </div>
      <div className="order-1 h-[min(calc(100svh-7rem),52rem)] min-h-[36rem] min-w-0 bg-[radial-gradient(ellipse_at_50%_38%,#1d3a52_0%,#0d2034_55%,#071322_100%)] text-slate-100 lg:order-2 lg:h-auto lg:min-h-0">
        <WithSession state={state}>
          {(s) =>
            run.phase === 'port' ? (
              <SitePicker
                key={attempt}
                session={s}
                scan={patient.scan}
                onEnter={(port, reading) => {
                  if (!goodSite(reading)) {
                    setRun({ ...run, tries: run.tries + 1 })
                    return ''
                  }
                  s.setPort(port)
                  setRun({ ...run, site: siteName(port), phase: 'scope' })
                  return ''
                }}
              />
            ) : run.phase === 'scope' ? (
              <ScopeChoice
                session={s}
                onChoose={() => {
                  s.enter()
                  setRun({ ...run, phase: 'inside' })
                }}
              />
            ) : (
              <Console
                session={s}
                target={run.phase === 'inside' ? target : null}
                kinds={['rigid-0', 'rigid-30', 'semi-rigid']}
                tools={run.phase === 'inside' ? ['none', 'suction', 'forceps', 'talc'] : []}
                chest={
                  run.phase === 'debrief'
                    ? { coverage: true, view: VIEWS.cut, shell: 'open' }
                    : undefined
                }
                extra={
                  run.phase === 'inside' && (
                    <div
                      onClickCapture={() => setRun((r) => (r.tested ? r : { ...r, tested: true }))}
                    >
                      <LungTest session={s} plain />
                    </div>
                  )
                }
              />
            )
          }
        </WithSession>
      </div>
    </div>
  )
}

export function Simulator() {
  const [index, setIndex] = useState(0)
  const [done, setDone] = useState<string[]>([])
  const patient = patients[index]
  return (
    <div className="flex flex-col lg:h-[calc(100dvh-var(--site-header-height,4rem))] lg:min-h-[620px]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-card px-4 py-2 lg:px-6">
        <Link href={MODULE as Route} className="text-sm font-medium text-primary hover:underline">
          Medical thoracoscopy
        </Link>
        <h1 className="text-base font-semibold lg:text-lg">Simulator</h1>
        <nav aria-label="Patients" className="ml-auto flex items-center gap-1.5">
          <span className="mr-1 hidden text-sm text-muted-foreground sm:inline">Patient</span>
          {patients.map(({ id, title }, i) => (
            <button
              key={id}
              type="button"
              title={title}
              aria-label={`Patient ${i + 1}: ${title}${done.includes(id) ? ', done' : ''}`}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={cn(
                'flex h-8 w-8 items-center justify-center rounded-full border text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                i === index
                  ? 'border-primary bg-primary text-primary-foreground'
                  : done.includes(id)
                    ? 'border-emerald-500 text-emerald-700 dark:text-emerald-300'
                    : 'border-border hover:bg-muted',
              )}
            >
              {i + 1}
            </button>
          ))}
        </nav>
      </header>
      <Patient
        key={patient.id}
        patient={patient}
        onDone={() => {
          const next = done.includes(patient.id) ? done : [...done, patient.id]
          setDone(next)
          if (next.length === patients.length)
            markModuleSection('medical-thoracoscopy', 'practice', true)
        }}
        onNext={index + 1 < patients.length ? () => setIndex(index + 1) : null}
      />
    </div>
  )
}
