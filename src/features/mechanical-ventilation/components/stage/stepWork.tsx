'use client'

import { createContext, useContext } from 'react'

/**
 * What a question needs to know about the section it sits in.
 *
 * The module is self-paced by default, and under that default nothing here changes anything: an
 * explanation can be opened before any choice, and a compared choice is noted only so the section
 * can say, when it is finished, how many of its tasks were left undone. A program may instead ask
 * for every step (`useStepPolicy`, owner decision 2026-11-29). Then `answerFirst` is set: the
 * explanation that stands in for the learner's own choice is not offered until they have compared
 * one. The hint stays, Try again stays, and nothing asks for the keyed choice.
 *
 * `noteAnswered` says only that a choice was compared on the named question, never which one.
 */
export interface VentilationStepWork {
  readonly answerFirst: boolean
  readonly noteAnswered: (questionId: string) => void
}

/** The default: Practice, the course check and every page outside a Learn section. */
export const OPEN_VENTILATION_STEP_WORK: VentilationStepWork = {
  answerFirst: false,
  noteAnswered: () => undefined,
}

export const VentilationStepWorkContext = createContext<VentilationStepWork>(
  OPEN_VENTILATION_STEP_WORK,
)

export function useVentilationStepWork(): VentilationStepWork {
  return useContext(VentilationStepWorkContext)
}

/** The id the section case's own question is compared under. */
export function ventilationCaseQuestionId(caseId: string): string {
  return `${caseId}-mechanism`
}

/** The id an Explain task's reading of its captured response is compared under. */
export function ventilationObservationQuestionId(stepId: string): string {
  return `${stepId}-observation`
}
