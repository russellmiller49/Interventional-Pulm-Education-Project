import type { Action } from '../activity'
import type { Challenge } from '../catalog'

/** What the panel hands every challenge. */
export type ChallengeProps = {
  readonly item: Challenge
  readonly locale: string
  /** The patient or case on screen: one of `item.variants`. */
  readonly variant: string
  readonly track: (action: Action) => void
  /** Load the next patient. Absent when the challenge has only one. */
  readonly nextVariant?: () => void
}

/** One line of the task checklist in the text column. */
export type ChallengeTask = {
  readonly id: string
  readonly label: string
  readonly done: boolean
  /** A short line under the task, for what the learner has to look for. */
  readonly detail?: string
}

/** One line of the debrief: what the learner did beside what the task asked. */
export type DebriefRow = {
  readonly label: string
  readonly yours: string
  readonly expected: string
  readonly met: boolean
}
