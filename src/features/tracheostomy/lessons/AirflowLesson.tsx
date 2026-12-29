'use client'

import { Pause, Play } from 'lucide-react'
import dynamic from 'next/dynamic'
import { useState } from 'react'

import { cn } from '@/lib/cn'

import { type AirflowMode, type Phase, routes } from '../scene/routes'
import { useReducedMotion } from '../scene/useReducedMotion'
import { Check } from './Check'
import { ControlBar, Segmented, Slider, StageButton } from './controls'
import { LessonFrame } from './LessonFrame'

const AirflowScene = dynamic(() => import('../scene/AirflowScene'), { ssr: false })

const modes: { id: AirflowMode; label: string; title: string; text: string; rule: string }[] = [
  {
    id: 'inflated',
    label: 'Cuff up',
    title: 'Sealed for the ventilator',
    text: 'Every breath goes in and out through the tube. Nothing reaches the larynx, so the patient cannot speak or smell. Secretions still seep past the cuff.',
    rule: 'Measure the pressure with a manometer. How firm the pilot balloon feels tells you nothing useful.',
  },
  {
    id: 'deflated',
    label: 'Cuff down',
    title: 'Air can also pass around the tube',
    text: 'With a patent upper airway some exhaled gas passes the larynx again. Secretions that sat above the cuff now fall into the trachea.',
    rule: 'Suction above the cuff and through the tube as the cuff goes down.',
  },
  {
    id: 'speaking-valve',
    label: 'Speaking valve',
    title: 'In through the tube, out through the larynx',
    text: 'The valve opens on inspiration and closes on expiration. All exhaled gas has to pass around the tube and through the cords, which gives the patient a voice and a better cough.',
    rule: 'Cuff fully down, every time. With the cuff up the patient can breathe in but not out.',
  },
  {
    id: 'capped',
    label: 'Capped',
    title: 'The upper airway does all the work',
    text: 'The tube is closed and now narrows the trachea. If the patient breathes comfortably around it, breathing without it will be easier still.',
    rule: 'Stridor, more effort, falling saturation, or a rush of air when the cap comes off: leave it off and look for the obstruction.',
  },
]

function band(pressure: number) {
  if (pressure < 20)
    return {
      text: 'Too low: the seal leaks and secretions pass the cuff.',
      tone: 'text-amber-300',
    }
  if (pressure <= 30) return { text: 'In range: 20 to 30 cmH₂O.', tone: 'text-emerald-300' }
  return {
    text: 'Too high: the mucosa under the cuff loses its blood supply. Find out why it needs this much.',
    tone: 'text-rose-300',
  }
}

export function AirflowLesson() {
  const still = useReducedMotion()
  const [id, setId] = useState<AirflowMode>('inflated')
  const [pressure, setPressure] = useState(25)
  const [phase, setPhase] = useState<Phase>('Inspiration')
  const [paused, setPaused] = useState(false)
  const mode = modes.find((candidate) => candidate.id === id) ?? modes[0]
  const playing = !still && !paused
  const via = routes(id, phase)
    .map((path) => (path === 'tube' ? 'tube' : 'upper airway'))
    .join(' and ')
  const reading = band(pressure)

  return (
    <LessonFrame
      id="airflow"
      stage={
        <div className="flex min-h-0 flex-1 flex-col" data-testid="trach-airflow">
          <div
            className="relative min-h-0 flex-1"
            role="img"
            aria-label={`The tube enters between intact tracheal rings 2 and 3. ${phase} through the ${via}.`}
          >
            <div className="absolute inset-0">
              <AirflowScene
                phase={phase}
                mode={id}
                playing={playing}
                nextPhase={() => setPhase(phase === 'Inspiration' ? 'Expiration' : 'Inspiration')}
              />
            </div>
            <p
              className="absolute left-3 top-3 rounded-lg bg-slate-950/75 px-3 py-1.5 text-sm font-medium"
              data-testid="airflow-route"
            >
              {phase} through the {via}
            </p>
            {id === 'speaking-valve' && (
              <p className="absolute right-3 top-3 rounded-lg bg-slate-950/75 px-3 py-1.5 text-sm font-medium">
                {phase === 'Inspiration' ? 'Valve open' : 'Valve closed'}
              </p>
            )}
          </div>
          <ControlBar className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Segmented
                label="Tube state"
                value={id}
                options={modes}
                onChange={(next) => {
                  setId(next)
                  if (playing) setPhase('Inspiration')
                }}
              />
              <Segmented
                label="Breath"
                value={phase}
                options={[
                  { id: 'Inspiration', label: 'Inspiration' },
                  { id: 'Expiration', label: 'Expiration' },
                ]}
                onChange={(next) => {
                  setPhase(next)
                  setPaused(true)
                }}
              />
              {!still && (
                <StageButton onClick={() => setPaused(!paused)}>
                  {playing ? (
                    <Pause className="h-4 w-4" aria-hidden />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden />
                  )}
                  {playing ? 'Pause' : 'Play'}
                </StageButton>
              )}
            </div>
            {id === 'inflated' && (
              <div className="grid items-end gap-x-5 gap-y-1 sm:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
                <Slider
                  label="Cuff pressure"
                  min={10}
                  max={45}
                  value={pressure}
                  text={`${pressure} cmH₂O`}
                  onChange={setPressure}
                />
                <p aria-live="polite" className={cn('pb-1 text-sm', reading.tone)}>
                  {reading.text}
                </p>
              </div>
            )}
          </ControlBar>
        </div>
      }
    >
      <p>
        A cuff, a valve or a cap changes one thing: which way each breath can leave. Pick a state
        and predict the route before you press play.
      </p>
      <div aria-live="polite" className="rounded-xl border border-primary/30 bg-primary/5 p-4">
        <h2>{mode.title}</h2>
        <p className="text-sm leading-6">{mode.text}</p>
        <p className="mt-2 text-sm font-medium leading-6">{mode.rule}</p>
      </div>
      <h2>Cuff pressure</h2>
      <p>
        Keep it between 20 and 30 cmH₂O and check it every 8 hours, and after every turn, transport
        or tube change. UK guidance keeps the ceiling lower, at 25. If the seal needs more than
        that, the tube is too small, badly placed, or sitting in a widened trachea.
      </p>
      <Check
        prompt="A valve goes on a cuffed tube. The patient takes two breaths, looks frightened, and the chest stays expanded. What do you do first?"
        options={[
          {
            text: 'Deflate the cuff',
            why: 'It is probably still up, and that is the cause. But it takes seconds with a syringe you have to find. The valve comes off in one movement.',
          },
          {
            text: 'Take the valve off',
            why: 'Gas can leave through the tube at once. Then find out why it could not leave past the cords: cuff still up, tube too large for the trachea, or an obstruction above.',
          },
          {
            text: 'Coach slow breathing: the first minutes on a valve are uncomfortable',
            why: 'Discomfort is common. A chest that does not fall is air trapping, and each breath makes it worse.',
          },
          {
            text: 'Suction through the valve',
            why: 'Secretions may be part of it, but the valve is what stops the breath from leaving.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
