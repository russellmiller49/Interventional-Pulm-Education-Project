'use client'

import { type ReactNode, useEffect, useState } from 'react'

import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import type { SceneLabel } from '@/features/procedure-course/stage/label'
import { poseAt, startOfStep } from '@/features/procedure-course/stage/pose'
import { StepBar } from '@/features/procedure-course/stage/StepBar'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'

import type { AirwayUniforms } from '../airway/material'
import type { Pose } from '../airway/pose'
import type { Framing, SceneSpec } from '../airway/scene'
import { CutawayScene, ScopeFrame } from '../airway/Stage'
import { createStore, type PoseStore } from '../airway/store'
import type { LabStep } from '../content/steps'

/** What a lesson needs to add its own objects to both views. */
export interface SceneContext {
  store: PoseStore
  uniforms: AirwayUniforms
  /** In the cutaway, only the back half of things is drawn. */
  cut: boolean
}
export type Extras = (scene: SceneContext) => ReactNode

/** Both views of the airway: the cutaway fills the stage, the bronchoscope sits in the corner. */
export function TwinView({
  store,
  spec,
  framing,
  labels,
  still,
  scope,
  children,
  extras,
}: {
  store: PoseStore
  spec: SceneSpec
  framing: Framing
  labels?: SceneLabel[]
  still?: boolean
  /** What the bronchoscope shows, in words. */
  scope?: ReactNode
  children?: ReactNode
  extras?: Extras
}) {
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <CutawayScene store={store} spec={spec} framing={framing} labels={labels} still={still}>
        {extras && ((uniforms) => extras({ store, uniforms, cut: true }))}
      </CutawayScene>
      <div className="absolute right-3 top-3 w-[min(44%,19rem)] space-y-2 [@media(max-height:760px)]:w-[14rem]">
        <ScopeFrame store={store} spec={spec}>
          {extras && ((uniforms) => extras({ store, uniforms, cut: false }))}
        </ScopeFrame>
        {scope && (
          <p className="rounded-xl bg-slate-950/75 px-3 py-2 text-xs leading-5 text-slate-100 sm:text-sm">
            {scope}
          </p>
        )}
      </div>
      <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
        ← Patient’s right · Patient’s left →
      </p>
      {children}
    </div>
  )
}

/** An animated procedure: play, scrub, step. */
export function AirwayLab({
  rest,
  steps,
  step,
  onStep,
  spec,
  framing,
  extras,
  overlay,
}: {
  rest: Pose
  steps: readonly LabStep[]
  step: number
  onStep: (step: number) => void
  spec: SceneSpec
  framing: Framing
  extras?: Extras
  overlay?: (t: number) => ReactNode
}) {
  const still = useReducedMotion()
  const [store] = useState(() => createStore(startOfStep(rest, steps, step)))
  const current = steps[step]
  const player = usePlayer(current.id, current.seconds, still)
  const { t } = player
  useEffect(() => {
    store.set(poseAt(startOfStep(rest, steps, step), current.keys, t))
  }, [current, rest, step, steps, store, t])
  return (
    <>
      <TwinView
        store={store}
        spec={spec}
        framing={framing}
        labels={current.labels}
        still={still}
        scope={current.scope}
        extras={extras}
      >
        {overlay?.(t)}
      </TwinView>
      <StepBar steps={steps} step={step} onStep={onStep} player={player} />
    </>
  )
}
