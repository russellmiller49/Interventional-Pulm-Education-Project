import { useEffect, useRef, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { cn } from '@/lib/cn'

import { EventScene } from '../chest/EventScene'
import { afterCheck, type EventId, events, followUp } from '../content/aftercare'
import { course } from '../course'
import { Monitor } from '../monitor/Monitor'
import type { Vitals } from '../monitor/vitals'
import { StageTabs } from './StageTabs'
import { LessonTable } from './LessonTable'

type Phase = 'calm' | 'cause' | 'move' | 'safe'

/** Seconds a value takes to get most of the way to its new level. */
const DRIFT = 1.6

function CrisisStage() {
  const still = useReducedMotion()
  const [id, setId] = useState<EventId>('gas')
  const event = events.find((e) => e.id === id)!
  const [phase, setPhase] = useState<Phase>('calm')
  const [tried, setTried] = useState<number[]>([])
  const [shown, setShown] = useState<Vitals>(event.before)
  const vitals = useRef<Vitals>(event.before)
  const goal = phase === 'calm' ? event.before : phase === 'safe' ? event.recovered : event.after
  useEffect(() => {
    let last = performance.now()
    let told = 0
    let frame = requestAnimationFrame(function tick(now) {
      const k = still ? 1 : 1 - Math.exp(-Math.min(0.1, (now - last) / 1000) / DRIFT)
      last = now
      const next = { ...vitals.current }
      let far = false
      for (const key of Object.keys(next) as (keyof Vitals)[]) {
        const gap = goal[key] - next[key]
        next[key] = Math.abs(gap) < 0.2 ? goal[key] : next[key] + gap * k
        far ||= next[key] !== goal[key]
      }
      vitals.current = next
      if (now - told > 200 || !far) {
        told = now
        setShown(next)
      }
      if (far) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [goal, still])
  const open = (next: EventId) => {
    const { before } = events.find((e) => e.id === next)!
    setId(next)
    setPhase('calm')
    setTried([])
    vitals.current = before
    setShown(before)
  }
  const asking = phase === 'cause' || phase === 'move'
  const options = phase === 'cause' ? event.causes : event.moves
  const answer = phase === 'cause' ? event.cause : event.move
  const pick = (i: number) => {
    if (i !== answer) {
      setTried((old) => (old.includes(i) ? old : [...old, i]))
      return
    }
    setTried([])
    setPhase(phase === 'cause' ? 'move' : 'safe')
  }
  return (
    <>
      <StageTabs
        label="Patient"
        value={id}
        options={events.map((e) => ({ id: e.id, label: e.tab }))}
        onChange={open}
      />
      <div className="grid min-h-0 flex-1 grid-rows-[11rem_minmax(0,1fr)] sm:grid-rows-[minmax(10.5rem,38%)_minmax(0,1fr)] overflow-hidden">
        <Monitor
          key={id}
          vitals={vitals}
          shown={shown}
          still={still}
          pressure={event.pressure}
          capnography={event.capnography}
        />
        <div className="grid min-h-0 grid-cols-1 grid-rows-[15rem_minmax(0,1fr)] border-t border-white/10 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] sm:grid-rows-1">
          <div className="relative min-h-0">
            <EventScene key={id} event={id} active={phase === 'move'} still={still} />
          </div>
          <div className="min-h-0 overflow-y-auto border-white/10 p-4 text-sm leading-5 text-slate-100 sm:border-l">
            {phase === 'calm' && <p>{event.story}</p>}
            {phase === 'cause' && <h3 className="font-semibold">What has happened?</h3>}
            {phase === 'move' && (
              <>
                <p className="border-l-4 border-rose-400 pl-3">
                  <strong>{event.causes[event.cause].text}.</strong> {event.causes[event.cause].why}{' '}
                  {event.seen}
                </p>
                <h3 className="mt-3 font-semibold">What do you do first?</h3>
              </>
            )}
            {phase === 'safe' && (
              <div className="space-y-2 border-l-4 border-emerald-400 pl-3" aria-live="polite">
                <p>
                  <strong>{event.moves[event.move].text}.</strong> {event.moves[event.move].why}
                </p>
                <p>
                  <strong>Next:</strong> {event.next}
                </p>
              </div>
            )}
            {asking && (
              <ul className="mt-2 space-y-2" aria-live="polite">
                {options.map((option, i) => {
                  const seen = tried.includes(i)
                  return (
                    <li key={option.text}>
                      <button
                        type="button"
                        aria-disabled={seen}
                        onClick={() => !seen && pick(i)}
                        className={cn(
                          'w-full rounded-lg border px-3 py-2 text-left font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                          seen
                            ? 'border-amber-300/60 text-slate-300'
                            : 'border-white/30 hover:bg-white/10',
                        )}
                      >
                        {option.text}
                      </button>
                      {seen && <p className="mt-1 px-3 text-amber-100">{option.why}</p>}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
      <ControlBar className="flex flex-wrap items-center gap-3">
        {phase === 'calm' ? (
          <StageButton strong onClick={() => setPhase('cause')}>
            Go on with the procedure
          </StageButton>
        ) : (
          <StageButton onClick={() => open(id)}>Start again</StageButton>
        )}
        {phase === 'safe' && id !== events[events.length - 1].id && (
          <StageButton
            strong
            onClick={() => open(events[events.findIndex((e) => e.id === id) + 1].id)}
          >
            Next patient
          </StageButton>
        )}
      </ControlBar>
    </>
  )
}

export function AftercareLesson() {
  return (
    <LessonFrame course={course} id="aftercare" stage={<CrisisStage />} tall>
      <p>
        In a registry of 1,115 procedures, 3.9% had a complication, from 0.9% to 11.7% depending on
        the center. Urgent cases, sicker patients and repeat procedures carried more risk.
      </p>
      <h2>Read the pattern, then act</h2>
      <p>
        Two numbers separate the four common causes of a sudden change: pressure in the airway and
        blood pressure.
      </p>
      <LessonTable>
        <thead>
          <tr>
            <th scope="col">Airway pressure</th>
            <th scope="col">Blood pressure</th>
            <th scope="col">Think of</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Up</td>
            <td>Down</td>
            <td>Tension pneumothorax, trapped air</td>
          </tr>
          <tr>
            <td>Up</td>
            <td>Normal or up</td>
            <td>Clot or debris in the good lung</td>
          </tr>
          <tr>
            <td>Same</td>
            <td>Down, with carbon dioxide</td>
            <td>Gas embolism, cardiac arrest</td>
          </tr>
        </tbody>
      </LessonTable>
      <p>
        Work through the four patients. The first move is always the one that removes the cause with
        your own hands.
      </p>
      <h2>If you see fat or a hole</h2>
      <p>
        Stop heat and dilation at once. Keep airway pressure low, and place the cuff beyond the tear
        if you can. Drain a pneumothorax, get a CT and call the thoracic surgeon. Then decide
        between a covered stent and repair.
      </p>
      <h2>After the procedure</h2>
      <LessonTable>
        <thead>
          <tr>
            <th scope="col">Treatment</th>
            <th scope="col">Look again</th>
          </tr>
        </thead>
        <tbody>
          {followUp.map(({ what, when }) => (
            <tr key={what}>
              <th scope="row">{what}</th>
              <td>{when}</td>
            </tr>
          ))}
        </tbody>
      </LessonTable>
      <p>
        Keep the patient overnight after work close to the vocal cords or a new tracheal stent. See
        them in clinic within about a week.
      </p>
      <p>
        In that registry 14.8% of patients had died within 30 days, but only 0.5% from the
        procedure. Most died of the cancer. Talk about goals before you open the airway, not after.
      </p>
      <Check {...afterCheck} />
    </LessonFrame>
  )
}
