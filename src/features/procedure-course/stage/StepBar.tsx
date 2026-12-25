'use client'

import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'

import { cn } from '@/lib/cn'

import { ControlBar, StageButton } from '../lesson/controls'
import type { Player } from './usePlayer'

/** Play, scrub and move between the steps of an animated procedure. */
export function StepBar({
  steps,
  step,
  onStep,
  player,
}: {
  steps: readonly { id: string; title: string; short: string }[]
  step: number
  onStep: (step: number) => void
  player: Player
}) {
  const { t, playing } = player
  return (
    <ControlBar>
      <div className="flex flex-wrap items-center gap-3">
        <StageButton strong onClick={player.toggle}>
          {playing ? (
            <Pause className="h-4 w-4" aria-hidden />
          ) : (
            <Play className="h-4 w-4" aria-hidden />
          )}
          {playing ? 'Pause' : t >= 1 ? 'Replay' : 'Play'}
        </StageButton>
        <input
          type="range"
          aria-label={`Move through step ${step + 1}`}
          min={0}
          max={1}
          step={0.005}
          value={t}
          onChange={(event) => player.seek(Number(event.target.value))}
          className="h-6 min-w-32 flex-1 cursor-pointer accent-cyan-300"
        />
        <div className="flex items-center gap-1">
          {step > 0 && (
            <StageButton onClick={() => onStep(step - 1)}>
              <ChevronLeft className="h-4 w-4" aria-hidden />
              Previous step
            </StageButton>
          )}
          {step < steps.length - 1 && (
            <StageButton strong={!playing && t >= 1} onClick={() => onStep(step + 1)}>
              Next step
              <ChevronRight className="h-4 w-4" aria-hidden />
            </StageButton>
          )}
        </div>
      </div>
      <ol className="mt-2 flex gap-1 overflow-x-auto pb-1" aria-label="Steps">
        {steps.map((item, i) => (
          <li key={item.id} className="min-w-9 flex-1">
            <button
              type="button"
              onClick={() => onStep(i)}
              aria-current={i === step ? 'step' : undefined}
              title={item.title}
              className={cn(
                'w-full truncate rounded-md border-t-4 px-1 py-1 text-center text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                i === step
                  ? 'border-cyan-300 bg-white/10 text-white'
                  : i < step
                    ? 'border-emerald-400/70 text-slate-300 hover:bg-white/10'
                    : 'border-white/20 text-slate-300 hover:bg-white/10',
              )}
            >
              <span className="xl:hidden">{i + 1}</span>
              <span className="hidden xl:inline">{item.short}</span>
            </button>
          </li>
        ))}
      </ol>
    </ControlBar>
  )
}
