'use client'

import dynamic from 'next/dynamic'
import { AlertOctagon, Gauge, Pause, Play, Volume2, Wind } from 'lucide-react'
import { useState } from 'react'

import { cn } from '@/lib/cn'

import { routes, type AirflowMode, type Phase } from '../scene/routes'

import { useReducedMotion } from '../scene/useReducedMotion'

const AirflowScene = dynamic(() => import('../scene/AirflowScene'), { ssr: false })

interface ModeDefinition {
  id: AirflowMode
  label: string
  tagline: string
  description: string
  cue: string
}

const modes: ModeDefinition[] = [
  {
    id: 'inflated',
    label: 'Cuff inflated',
    tagline: 'Positive-pressure seal',
    description:
      'Most delivered flow follows the tracheostomy tube. An inflated cuff supports a ventilator seal but does not eliminate microaspiration.',
    cue: 'Measure pressure with a manometer; pilot-balloon feel is not a pressure measurement.',
  },
  {
    id: 'deflated',
    label: 'Cuff deflated',
    tagline: 'Air can move around the tube',
    description:
      'With a patent upper airway and adequate space around the tube, exhaled gas may reach the larynx while the tracheostomy remains open.',
    cue: 'Assess secretion burden, cough, oxygenation, work of breathing, and expiratory patency during a supervised trial.',
  },
  {
    id: 'speaking-valve',
    label: 'Speaking valve',
    tagline: 'In through tube · out through larynx',
    description:
      'A one-way valve opens for inspiration through the tube and closes for expiration, redirecting gas around the tube and across the vocal folds.',
    cue: 'Absolute rule: the cuff must be fully deflated and an expiratory route through the upper airway must be confirmed.',
  },
  {
    id: 'capped',
    label: 'Capped',
    tagline: 'Both directions use the upper airway',
    description:
      'A cap closes the tracheostomy connector. Inspiration and expiration must pass around the tube through the upper airway, making this a higher-resistance readiness challenge.',
    cue: 'Remove the cap immediately for distress, stridor, desaturation, rising work of breathing, ineffective cough, or forceful air release on removal.',
  },
]

function pressureBand(pressure: number) {
  if (pressure < 20) {
    return {
      label: 'Below common adult-ICU consensus range',
      detail: 'Leak and loss of an effective ventilator seal become more likely.',
      color: 'text-amber-700 dark:text-amber-300',
      fill: 'bg-amber-400',
    }
  }
  if (pressure < 30) {
    return {
      label: 'Within the 2026 adult-ICU consensus target',
      detail:
        'Use the minimum pressure that provides the required seal, then follow local policy and the device IFU.',
      color: 'text-emerald-700 dark:text-emerald-300',
      fill: 'bg-emerald-500',
    }
  }
  return {
    label: 'At or above the consensus upper boundary',
    detail:
      'Recheck position, tube fit, ventilator pressures, and the cuff system rather than simply adding more air.',
    color: 'text-rose-700 dark:text-rose-300',
    fill: 'bg-rose-500',
  }
}

export function AirflowAndCuffLab() {
  const reduceMotion = useReducedMotion()
  const [modeId, setModeId] = useState<AirflowMode>('inflated')
  const [pressure, setPressure] = useState(25)
  const [phase, setPhase] = useState<Phase>('Inspiration')
  const [paused, setPaused] = useState(false)
  const playing = !reduceMotion && !paused
  const paths = routes(modeId, phase)
  const via = paths.map((path) => (path === 'tube' ? 'tube' : 'upper airway')).join(' and ')
  const mode = modes.find((candidate) => candidate.id === modeId) ?? modes[0]
  const band = pressureBand(pressure)
  const cuffInflated = mode.id === 'inflated'

  return (
    <section className="overflow-hidden rounded-3xl border border-border/70 bg-card shadow-sm">
      <div className="grid lg:grid-cols-[0.95fr_1.05fr]">
        <div className="space-y-6 border-b border-border/70 p-5 md:p-7 lg:border-b-0 lg:border-r">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sky-600 dark:text-sky-300">
              Animated physiology lab
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-foreground">
              Predict the route of airflow
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Change the tube state and watch which airway must carry inspiration and expiration.
              Animation pauses automatically when reduced motion is enabled.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Airflow state">
            {modes.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                role="radio"
                aria-checked={candidate.id === mode.id}
                onClick={() => {
                  setModeId(candidate.id)
                  if (playing) setPhase('Inspiration')
                }}
                className={cn(
                  'rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  candidate.id === mode.id
                    ? 'border-sky-500 bg-sky-500/10'
                    : 'border-border/70 bg-background/70 hover:border-sky-500/50',
                )}
              >
                <span className="block text-sm font-semibold text-foreground">
                  {candidate.label}
                </span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  {candidate.tagline}
                </span>
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-border/70 bg-muted/20 p-4" aria-live="polite">
            <div className="flex items-center gap-2">
              {mode.id === 'speaking-valve' ? (
                <Volume2 className="h-4 w-4 text-violet-500" aria-hidden />
              ) : (
                <Wind className="h-4 w-4 text-sky-500" aria-hidden />
              )}
              <h3 className="text-sm font-semibold text-foreground">{mode.tagline}</h3>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{mode.description}</p>
            <p
              className={cn(
                'mt-3 rounded-xl border px-3 py-2 text-xs leading-5',
                mode.id === 'speaking-valve'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                  : 'border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-200',
              )}
            >
              <span className="font-semibold">Clinical cue:</span> {mode.cue}
            </p>
          </div>

          <div className={cn('space-y-3 transition-opacity', !cuffInflated && 'opacity-45')}>
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="cuff-pressure"
                className="flex items-center gap-2 text-sm font-semibold"
              >
                <Gauge className="h-4 w-4 text-sky-500" aria-hidden />
                Cuff pressure
              </label>
              <output htmlFor="cuff-pressure" className="font-mono text-sm font-semibold">
                {pressure} cm H₂O
              </output>
            </div>
            <input
              id="cuff-pressure"
              type="range"
              min="10"
              max="40"
              step="1"
              value={pressure}
              disabled={!cuffInflated}
              onChange={(event) => setPressure(Number(event.target.value))}
              className="w-full accent-sky-600"
            />
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className={cn('h-full rounded-full transition-all', band.fill)}
                style={{ width: `${((pressure - 10) / 30) * 100}%` }}
              />
            </div>
            <div className={cn('text-xs leading-5', band.color)}>
              <p className="font-semibold">{band.label}</p>
              <p>{band.detail}</p>
            </div>
            <p className="text-[11px] leading-4 text-muted-foreground">
              Educational target: greater than 20 and less than 30 cm H₂O in the 2026 adult ICU
              consensus. Device instructions and local policy may differ.
            </p>
          </div>
        </div>

        <div className="flex flex-col bg-slate-950 text-slate-100" data-testid="trach-airflow">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-slate-900/70 p-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-cyan-300">
                Airway cutaway
              </p>
              <p className="mt-1 text-sm font-semibold">{mode.label}</p>
            </div>
            <span className="rounded-full border border-white/15 bg-slate-950/50 px-3 py-1.5 text-xs">
              {mode.id === 'speaking-valve'
                ? phase === 'Inspiration'
                  ? 'Valve open'
                  : 'Valve closed'
                : cuffInflated
                  ? String(pressure) + ' cm H₂O'
                  : mode.id === 'capped'
                    ? 'Cuff deflated'
                    : 'Open tube'}
            </span>
          </div>
          <div
            className="relative min-h-[395px] flex-1 sm:min-h-[500px]"
            role="img"
            aria-label={`The tube enters between intact tracheal rings 2 and 3. ${phase} through the ${via}. ${mode.description}`}
          >
            <div className="absolute inset-0">
              <AirflowScene
                phase={phase}
                mode={mode.id}
                playing={playing}
                nextPhase={() => setPhase(phase === 'Inspiration' ? 'Expiration' : 'Inspiration')}
              />
            </div>
          </div>
          <div className="border-t border-white/10 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex gap-1 rounded-xl bg-white/5 p-1"
                role="group"
                aria-label="Inspect breath phase"
              >
                {(['Inspiration', 'Expiration'] as const).map((choice) => (
                  <button
                    type="button"
                    key={choice}
                    aria-pressed={phase === choice}
                    onClick={() => {
                      setPhase(choice)
                      setPaused(true)
                    }}
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-white',
                      phase !== choice
                        ? 'border-transparent text-slate-300 hover:bg-white/10'
                        : choice === 'Inspiration'
                          ? 'border-cyan-300/50 bg-cyan-300/15 text-cyan-100'
                          : 'border-fuchsia-300/50 bg-fuchsia-300/15 text-fuchsia-100',
                    )}
                  >
                    <span
                      className={cn(
                        'size-2 rounded-full',
                        choice === 'Inspiration' ? 'bg-cyan-300' : 'bg-fuchsia-300',
                      )}
                    />
                    {choice}
                  </button>
                ))}
              </div>
              {!reduceMotion && (
                <button
                  type="button"
                  onClick={() => setPaused(!paused)}
                  aria-label={playing ? 'Pause airflow' : 'Play airflow'}
                  className="flex items-center gap-1.5 rounded-lg border border-white/20 p-2 text-xs font-semibold hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white"
                >
                  {playing ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
                  {playing ? 'Pause' : 'Play'}
                </button>
              )}
            </div>
            <p className="mt-3 text-sm text-slate-200" data-testid="airflow-route">
              {phase} through the {via}
            </p>
          </div>
          {mode.id === 'speaking-valve' ? (
            <div className="mx-4 mb-4 flex gap-3 rounded-2xl border border-rose-400/40 bg-rose-950/85 p-4 text-sm leading-6 text-rose-100 backdrop-blur">
              <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" aria-hidden />
              <p>
                <span className="font-semibold">
                  Never combine an inflated cuff with a one-way speaking valve.
                </span>{' '}
                The patient may inhale but cannot exhale.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
