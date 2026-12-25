'use client'

import { useEffect, useMemo, useState } from 'react'

import { ControlBar, Segmented } from '@/features/procedure-course/lesson/controls'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { poseAt, startOfStep } from '@/features/procedure-course/stage/pose'
import { StepBar } from '@/features/procedure-course/stage/StepBar'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'

import type { WorkSequence } from '../course/work'
import { workStore } from '../scene/workPose'
import { WorkScene, WorkTelescope } from '../scene/WorkScene'
import { TwoViews, ViewNote } from './TwoViews'

/** Plays a sequence of the working barrel, from the front and through the telescope. */
export function WorkLab({
  sequence,
  step,
  onStep,
  tabs,
  onTab,
}: {
  sequence: WorkSequence
  step: number
  onStep: (step: number) => void
  tabs?: WorkSequence[]
  onTab?: (id: string) => void
}) {
  const still = useReducedMotion()
  const { steps, rest, kind, view } = sequence
  const start = useMemo(() => startOfStep(rest, steps, step), [rest, step, steps])
  const [store] = useState(() => workStore(start))
  const current = steps[step]
  const player = usePlayer(`${sequence.id}-${current.id}`, current.seconds, still)
  const { t } = player
  useEffect(() => {
    store.set(poseAt(start, current.keys, t))
  }, [current, start, store, t])
  return (
    <>
      {tabs && onTab && (
        <ControlBar className="border-b border-t-0">
          <Segmented
            label="Task"
            value={sequence.id}
            options={tabs.map(({ id, tab }) => ({ id, label: tab }))}
            onChange={onTab}
          />
        </ControlBar>
      )}
      <TwoViews
        scene={
          <>
            <WorkScene
              key={kind}
              store={store}
              kind={kind}
              view={current.view ?? view}
              still={still}
            />
            <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
              Seen from the front · patient’s right on the left
            </p>
          </>
        }
        telescope={<WorkTelescope key={kind} store={store} kind={kind} />}
      >
        <ViewNote title="Through the telescope">{current.note}</ViewNote>
      </TwoViews>
      <StepBar steps={steps} step={step} onStep={onStep} player={player} />
    </>
  )
}
