'use client'

import { createContext, useContext } from 'react'

/**
 * What a question or a practice needs to know about the step it sits on.
 *
 * The modules are self-paced by default, and under that default nothing here changes anything: the
 * answer can be opened first, and a check is noted only so the section can say, when it is
 * finished, how many of its steps were left undone. A program may instead ask for every step
 * (`useStepPolicy`, owner decision 2026-11-29). Then `answerFirst` is set: the reveal that stands in
 * for the learner's own answer is not offered until they have checked one. Hints stay, Try again
 * stays, and nothing asks for the keyed answer.
 *
 * `noteAnswered` says only that an answer was checked on the current step, never which one.
 */
export interface StepWork {
  readonly answerFirst: boolean
  /** Whether anything has been checked on the current step in this visit. */
  readonly attempted: boolean
  readonly noteAnswered: (part: string) => void
}

/** The default, and the value the embedded case and every reference page run under. */
export const OPEN_STEP_WORK: StepWork = {
  answerFirst: false,
  attempted: false,
  noteAnswered: () => undefined,
}

export const StepWorkContext = createContext<StepWork>(OPEN_STEP_WORK)

export function useStepWork(): StepWork {
  return useContext(StepWorkContext)
}

/** The part a practice notes when the learner checks any answer in it. */
export const PRACTICE_PART = 'practice'
