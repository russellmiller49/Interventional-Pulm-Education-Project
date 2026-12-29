'use client'

import { ArrowLeft, ArrowRight, Check, CircleAlert, Hand, Minus, Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'

import { FOR_TEACHING, isCase, optionOrder, patientAt } from '../content/course'
import { PATIENTS } from '../content/patients'
import { SOURCES } from '../content/sources'
import type { AskStep, Lesson, Step } from '../content/types'
import { TRANSDUCERS } from '../engine/geometry'
import { NEEDLE_MAX_MM } from '../engine/needle'
import { caliperMm, judgeMeasurement, judgeNeedle, judgeSite } from '../state/judge'
import type { Scanner } from '../state/scanner'
import { NEEDLE_START } from '../state/scanner'
import { useStore } from '../state/store'
import { HoldButton, Slider } from './controls'

/** How long a view must hold before it counts (ms). */
const HOLD_MS = 550

export function ActivityPanel({
  scanner,
  activity,
  onLeave,
  onNext,
  next,
  onFinish,
  onReveal,
}: {
  scanner: Scanner
  activity: Lesson
  onLeave: () => void
  onNext: () => void
  next: Lesson | null
  onFinish: () => void
  /** Whether names and the inside of the patient may be shown now. */
  onReveal: (open: boolean) => void
}) {
  const [at, setAt] = useState(0)
  const [done, setDone] = useState<readonly number[]>([])
  const body = useRef<HTMLDivElement>(null)
  const { steps } = activity
  const step: Step | undefined = steps[at]
  const finished = step === undefined
  const study = isCase(activity) ? activity : null
  const settled = done.includes(at)
  const open = finished || (study === null && (step.kind !== 'ask' || settled))

  useEffect(() => onReveal(open), [open, onReveal])

  useEffect(() => {
    body.current?.scrollTo?.({ top: 0 })
    body.current?.focus({ preventScroll: true })
    if (!step) return
    const patient = patientAt(activity, at)
    const same = scanner.state.get().patientId === patient
    if (!same || at === 0) void scanner.admit(patient)
    const view = step.start ?? (at === 0 ? activity.start : null)
    if (view) scanner.place(view, same && at > 0)
    scanner.state.set({
      breath: step.breath ?? 'quiet',
      motionTrace: step.motionTrace ?? false,
      frozen: false,
      measuring: false,
      caliper: null,
      names: false,
      needle: step.kind === 'needle' ? NEEDLE_START : null,
    })
  }, [activity, at, scanner, step])

  const settle = () => setDone((list) => (list.includes(at) ? list : [...list, at]))
  const forward = () => {
    if (at === steps.length - 1) onFinish()
    setAt(at + 1)
  }

  return (
    <section
      aria-label={activity.title}
      className="flex h-full min-h-0 flex-col"
      data-testid="activity"
    >
      <header className="border-b border-border px-4 pb-3 pt-2.5">
        <button
          type="button"
          onClick={onLeave}
          className="-ms-1 inline-flex items-center gap-1 rounded-md px-1 py-1 text-[13px] font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {study ? 'All patients' : 'All lessons'}
        </button>
        <h2 className="mt-0.5 text-lg font-semibold leading-snug tracking-tight">
          {activity.title}
        </h2>
        <div className="mt-2.5 flex items-center gap-1" aria-hidden>
          {steps.map((s, i) => (
            <span
              key={s.title}
              className={cn(
                'h-1 flex-1 rounded-full',
                i < at || done.includes(i) ? 'bg-primary' : i === at ? 'bg-primary/40' : 'bg-muted',
              )}
            />
          ))}
        </div>
        <p className="sr-only" aria-live="polite">
          {finished ? 'Finished' : `Step ${at + 1} of ${steps.length}`}
        </p>
      </header>

      <div
        ref={body}
        tabIndex={-1}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 text-[15px] leading-relaxed outline-none"
      >
        {study && !finished ? (
          <p className="rounded-lg bg-muted px-3 py-2.5 text-sm leading-relaxed">{study.stem}</p>
        ) : null}
        {step ? (
          <>
            <div className="space-y-2">
              <h3 className="text-base font-semibold">{step.title}</h3>
              {step.text.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <StepWork
              key={at}
              scanner={scanner}
              activity={activity}
              step={step}
              settled={settled}
              onSettled={settle}
            />
          </>
        ) : (
          <Closing activity={activity} />
        )}
      </div>

      <footer className="flex items-center gap-2 border-t border-border px-4 py-3">
        {at > 0 ? (
          <Button variant="ghost" size="sm" onClick={() => setAt(at - 1)}>
            Back
          </Button>
        ) : null}
        <span className="flex-1" />
        {step?.show && !settled ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => step.show && scanner.place(step.show, true)}
          >
            <Hand className="h-4 w-4" />
            {step.kind === 'ask' ? 'Set the view' : 'Show me'}
          </Button>
        ) : null}
        {settled ? (
          <Button size="sm" onClick={forward}>
            {at === steps.length - 1 ? 'Finish' : 'Continue'}
            <ArrowRight className="h-4 w-4" />
          </Button>
        ) : null}
        {finished ? (
          next ? (
            <Button size="sm" onClick={onNext} aria-label={`Next: ${next.title}`}>
              {study ? 'Next patient' : 'Next lesson'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button size="sm" onClick={onLeave}>
              {study ? 'All patients' : 'All lessons'}
            </Button>
          )
        ) : null}
      </footer>
    </section>
  )
}

function Note({ tone, children }: { tone: 'good' | 'stop' | 'plain'; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className={cn(
        'flex gap-2.5 rounded-lg border px-3 py-2.5 text-sm leading-relaxed',
        tone === 'good' && 'border-emerald-600/40 bg-emerald-500/10',
        tone === 'stop' && 'border-amber-600/50 bg-amber-500/10',
        tone === 'plain' && 'border-border bg-muted/50',
      )}
    >
      {tone === 'good' ? (
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
      ) : null}
      {tone === 'stop' ? (
        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
      ) : null}
      <div className="min-w-0">{children}</div>
    </div>
  )
}

const Task = ({ children }: { children: React.ReactNode }) => (
  <p className="border-s-4 border-primary ps-3 font-medium leading-snug">{children}</p>
)

interface WorkProps<S extends Step = Step> {
  scanner: Scanner
  step: S
  settled: boolean
  onSettled: () => void
}

function StepWork({ activity, step, ...rest }: WorkProps & { activity: Lesson }) {
  if (step.kind === 'ask') return <Ask {...rest} activity={activity} step={step} />
  return (
    <>
      <Task>{step.task}</Task>
      {step.kind === 'scan' ? <Look {...rest} step={step} /> : null}
      {step.kind === 'measure' ? <Measure {...rest} step={step} /> : null}
      {step.kind === 'mark' ? <MarkSite {...rest} step={step} /> : null}
      {step.kind === 'needle' ? <Needle {...rest} step={step} /> : null}
      {rest.settled ? <Note tone="good">{step.found}</Note> : null}
    </>
  )
}

function Look({ scanner, step, settled, onSettled }: WorkProps<Extract<Step, { kind: 'scan' }>>) {
  const { scan } = useStore(scanner.live)
  const met = !settled && scan !== null && step.met(scan)
  const settle = useRef(onSettled)
  useEffect(() => {
    settle.current = onSettled
  })
  useEffect(() => {
    if (!met) return
    const timer = setTimeout(() => settle.current(), HOLD_MS)
    return () => clearTimeout(timer)
  }, [met])
  return null
}

function Ask({ activity, step, settled, onSettled }: WorkProps<AskStep> & { activity: Lesson }) {
  const [opened, setOpened] = useState<readonly number[]>(settled ? [step.key] : [])
  const [latest, setLatest] = useState<number | null>(settled ? step.key : null)
  const order = useMemo(() => optionOrder(activity, step), [activity, step])
  const choose = (index: number) => {
    setOpened((list) => (list.includes(index) ? list : [...list, index]))
    setLatest(index)
    if (index === step.key) onSettled()
  }
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 border-s-4 border-primary ps-3 font-medium leading-snug">
        {step.question}
      </legend>
      {order.map((index) => {
        const option = step.options[index]
        const isOpen = opened.includes(index)
        const isKey = index === step.key
        return (
          <div
            key={option.text}
            className={cn(
              'overflow-hidden rounded-lg border',
              !isOpen && 'border-border',
              isOpen && isKey && 'border-emerald-600/60 bg-emerald-500/10',
              isOpen && !isKey && 'border-border bg-muted/60',
            )}
          >
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => choose(index)}
              className={cn(
                'flex w-full items-start gap-2.5 px-3 py-2.5 text-start text-sm leading-snug focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                !isOpen && 'hover:bg-muted',
                isOpen && 'font-medium',
              )}
            >
              <span
                className={cn(
                  'mt-px grid h-4 w-4 shrink-0 place-items-center rounded-full border',
                  isOpen && isKey
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-muted-foreground/60',
                )}
              >
                {isOpen && isKey ? <Check className="h-3 w-3" /> : null}
                {isOpen && !isKey ? (
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground" />
                ) : null}
              </span>
              {option.text}
            </button>
            {isOpen ? (
              <p
                className="px-3 pb-3 ps-[2.35rem] text-sm leading-relaxed"
                role={latest === index ? 'status' : undefined}
              >
                {option.why}
              </p>
            ) : null}
          </div>
        )
      })}
      {opened.length > 0 && !settled ? (
        <p className="text-sm text-muted-foreground">Look again and choose another.</p>
      ) : null}
      {settled && opened.length < step.options.length ? (
        <p className="text-sm text-muted-foreground">
          Open the others to see why they fit less well.
        </p>
      ) : null}
    </fieldset>
  )
}

function Measure({ scanner, settled, onSettled }: WorkProps) {
  const { caliper, frozen, measuring } = useStore(scanner.state)
  const [note, setNote] = useState<{ text: string; mm: number } | null>(null)
  const [kept, setKept] = useState<number | null>(null)
  if (settled) {
    return kept === null ? null : (
      <p className="text-sm">
        You measured <strong>{kept.toFixed(0)} mm</strong>.
      </p>
    )
  }
  const check = () => {
    const { patient } = scanner
    const { scan } = scanner.live.get()
    if (!patient || !scan || !caliper) return
    const verdict = judgeMeasurement(
      patient,
      scanner.frame,
      scan.now,
      caliper,
      scanner.motion.breathMm,
      scanner.atRest,
    )
    const mm = caliperMm(caliper)
    if (!verdict.ok) return setNote({ text: verdict.note, mm })
    setKept(mm)
    onSettled()
  }
  return (
    <div className="space-y-3">
      {!frozen ? (
        <Button
          variant="outline"
          size="sm"
          onClick={(event) => scanner.measure(event.detail === 0)}
        >
          Freeze and measure
        </Button>
      ) : caliper ? (
        <Button size="sm" onClick={check}>
          Use {caliperMm(caliper).toFixed(0)} mm
        </Button>
      ) : (
        <p className="text-sm text-muted-foreground">
          {measuring
            ? 'Now drag across the fluid on the image.'
            : 'Press Measure under the image, then drag across the fluid.'}
        </p>
      )}
      {note && (!caliper || caliperMm(caliper) === note.mm) ? (
        <Note tone="stop">{note.text}</Note>
      ) : null}
    </div>
  )
}

function MarkSite({ scanner, settled, onSettled }: WorkProps) {
  const { scan } = useStore(scanner.live)
  const { pose } = useStore(scanner.state)
  const [note, setNote] = useState<{ text: string; pose: typeof pose } | null>(null)
  if (settled || !scan) return null
  const mark = () => {
    const verdict = judgeSite(scan)
    if (!verdict.ok) return setNote({ text: verdict.note, pose })
    scanner.setMark()
    onSettled()
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        {scan.spineCm.toFixed(1)} cm from the middle of the spine, {scan.side} side
      </p>
      <Button size="sm" onClick={mark}>
        Mark the skin here
      </Button>
      {note && note.pose === pose ? <Note tone="stop">{note.text}</Note> : null}
    </div>
  )
}

function Needle({ scanner, settled, onSettled }: WorkProps) {
  const { needle, pose, probe, breath } = useStore(scanner.state)
  const [tried, setTried] = useState(false)
  const verdict = useMemo(() => {
    const { patient } = scanner
    if (!patient || !needle) return null
    void pose
    void breath
    return judgeNeedle(patient, scanner.frame, TRANSDUCERS[probe], needle, scanner.excursionMm)
  }, [scanner, needle, pose, probe, breath])
  if (!needle || !verdict) return null
  const set = (patch: Partial<typeof needle>) => {
    const now = scanner.state.get().needle
    if (now) scanner.state.set({ needle: { ...now, ...patch } })
  }
  const push = (mm: number) => {
    const now = scanner.state.get().needle
    if (now) set({ advance: Math.max(0, Math.min(NEEDLE_MAX_MM, now.advance + mm)) })
  }
  const stopped = verdict.note.startsWith('Bone')
  return (
    <div className="space-y-3">
      <Slider
        label="Angle"
        value={needle.angle}
        min={0}
        max={65}
        step={1}
        shown={`${needle.angle}°`}
        // The shaft cannot be swung inside the chest wall.
        onChange={(angle) => set({ angle, advance: 0 })}
      />
      <div className="flex items-center gap-2">
        <HoldButton label="Withdraw the needle" onStep={() => push(-1)} className="w-11">
          <Minus className="h-4 w-4" />
        </HoldButton>
        <p className="min-w-20 text-center text-sm font-medium tabular-nums">
          {needle.advance} mm in
        </p>
        <HoldButton
          label="Advance the needle"
          onStep={() => {
            if (!stopped) push(1)
          }}
          className="w-11"
        >
          <Plus className="h-4 w-4" />
        </HoldButton>
        {settled ? null : (
          <Button
            size="sm"
            className="ms-auto"
            onClick={() => (verdict.ok ? onSettled() : setTried(true))}
          >
            Stop here
          </Button>
        )}
      </div>
      {settled ? null : (
        <Note tone={verdict.tone === 'good' ? 'plain' : verdict.tone}>
          {verdict.note}
          {tried && !verdict.ok && verdict.tone === 'plain' ? ' It is not yet in fluid.' : ''}
        </Note>
      )}
    </div>
  )
}

function Closing({ activity }: { activity: Lesson }) {
  const study = isCase(activity) ? activity : null
  return (
    <div className="space-y-5">
      {study ? (
        <div>
          <p className="text-sm text-muted-foreground">Diagnosis</p>
          <p className="text-base font-semibold leading-snug">{study.diagnosis}</p>
        </div>
      ) : null}
      <div className="space-y-2">
        <h3 className="text-base font-semibold">Take away</h3>
        <ul className="list-disc space-y-1.5 ps-5">
          {activity.takeaways.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
      <p>
        {study
          ? 'Names and the inside view are open now. Keep scanning and compare the image with the anatomy.'
          : `Keep scanning if you like. ${PATIENTS[patientAt(activity, activity.steps.length - 1)].label} is still on the bed.`}
      </p>
      <p className="text-sm text-muted-foreground">{FOR_TEACHING}</p>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">Sources</summary>
        <ul className="mt-2 space-y-2">
          {activity.sources.map((id) => (
            <li key={id}>
              <a
                href={SOURCES[id].url}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline-offset-4 hover:underline"
              >
                {SOURCES[id].title}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
