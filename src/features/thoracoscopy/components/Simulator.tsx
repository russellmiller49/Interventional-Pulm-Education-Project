'use client'

import type { Route } from 'next'
import { Check as CheckIcon, Minus } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { markModuleSection } from '@/features/learning-module/engine/moduleProgress'
import { cn } from '@/lib/cn'

import { Console } from '../console/Console'
import { SitePicker, siteName } from '../console/SitePicker'
import { WithSession } from '../console/Stage'
import { goodSite } from '../console/Ultrasound'
import { useSession, useSnapshot } from '../console/useSession'
import { judgeBite } from '../content/bites'
import { MODULE } from '../content/lessons'
import { patients, type SimPatient } from '../content/patients'
import { ZONE_NAMES } from '../engine/naming'
import { SURVEY, surveyed, type Session } from '../engine/session'
import { SurveyProgress, useGuide } from '../lessons/SurveyLesson'
import { LungTest } from '../lessons/TalcLesson'
import { VIEWS } from '../scene/ChestScene'

type Phase = 'port' | 'inside' | 'close' | 'debrief'
const PHASES: { id: Phase; label: string }[] = [
  { id: 'port', label: 'Port' },
  { id: 'inside', label: 'Inside the chest' },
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

function Item({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <CheckIcon
        className={cn(
          'mt-1 h-4 w-4 shrink-0',
          done ? 'text-emerald-600' : 'text-muted-foreground/30',
        )}
        aria-label={done ? 'Done' : 'Not yet'}
      />
      <span>{children}</span>
    </li>
  )
}

function Inside({ session, onFinish }: { session: Session; onFinish: () => void }) {
  const shot = useSnapshot(session)
  const guide = useGuide(session)
  const seen = SURVEY.filter((zone) => surveyed(shot.seen, zone) >= 1).length
  const good = shot.bites.filter((bite) => judgeBite(bite).good).length
  const last = shot.bites.at(-1)
  const verdict = last && judgeBite(last)
  return (
    <>
      <ul className="space-y-1 text-sm leading-6">
        <Item done={shot.fluid === 0}>
          {shot.fluid === 0
            ? `Drained: ${(shot.drained / 1000).toFixed(1)} L`
            : `Drain: ${(shot.fluid / 1000).toFixed(1)} L left`}
        </Item>
        <Item done={seen === SURVEY.length}>
          Survey: {seen} of {SURVEY.length} regions
        </Item>
        <Item done={good >= 5}>
          Biopsies: {good} good
          {shot.bites.length > good ? `, ${shot.bites.length - good} from a poor site` : ''}
        </Item>
        <Item done={shot.talcUsed > 0}>
          Talc, if you judge it right:{' '}
          {shot.talcUsed > 0 ? `${shot.talcUsed.toFixed(1)} g` : 'none given'}
        </Item>
      </ul>
      {verdict && (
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
      <details className="rounded-lg border border-border px-3 py-2 text-sm">
        <summary className="cursor-pointer font-semibold">Regions seen</summary>
        <div className="mt-2 space-y-2">
          <SurveyProgress session={session} guide={guide} />
        </div>
      </details>
      <button type="button" className={primary} onClick={onFinish}>
        Finish inside
      </button>
    </>
  )
}

function Debrief({ session, patient, run }: { session: Session; patient: SimPatient; run: Run }) {
  const shot = useSnapshot(session)
  const missed = SURVEY.filter((zone) => surveyed(shot.seen, zone) < 1)
  const good = shot.bites.filter((bite) => judgeBite(bite).good)
  const poor = shot.bites.filter((bite) => !judgeBite(bite).good)
  const counted = patient.needs.onDeposit
    ? good.filter(({ lesion }) => lesion).length > 0 && good.length >= patient.needs.samples
    : good.length >= patient.needs.samples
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
          : 'Pleura under fluid is pleura you did not see, and talc will not reach it.',
    },
    {
      fine: missed.length === 0,
      title: `Survey: ${SURVEY.length - missed.length} of ${SURVEY.length} regions`,
      text: missed.length
        ? `Not covered: ${missed.map((zone) => ZONE_NAMES[zone].toLowerCase()).join(', ')}.`
        : 'All seven regions seen.',
    },
    {
      fine: good.length >= 5 && poor.length === 0,
      title: `Biopsies: ${good.length} good, ${poor.length} from a poor site`,
      text: poor.length
        ? `Avoid: ${[...new Set(poor.map((bite) => judgeBite(bite).title.toLowerCase()))].join(', ')}.`
        : good.length >= 5
          ? 'All on rib, and enough of them.'
          : 'Safe, but fewer than five.',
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
      title: talc
        ? `Talc: ${shot.talcUsed.toFixed(1)} g, ${Math.round(shot.talcSpread * 100)}% of the pleura dusted`
        : 'No talc',
      text: `${patient.talc.why}${run.tested ? '' : ' You did not test whether the lung comes up.'}`,
    },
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
          {run.phase === 'port' && <p className="mt-1">{patient.story}</p>}
        </div>
        {(run.phase === 'port' || run.phase === 'close') && (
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
        {session && run.phase === 'inside' && (
          <Inside
            session={session}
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
                  s.open = 0
                  s.setOpen(0)
                  setRun({ ...run, site: siteName(port), phase: 'inside' })
                  return ''
                }}
              />
            ) : (
              <Console
                session={s}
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
                      <LungTest session={s} />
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
