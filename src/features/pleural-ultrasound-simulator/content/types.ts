import type { ProbeKind, Vec3 } from '../engine/geometry'
import type { BreathMode } from '../engine/motion'
import type { Readout } from '../engine/readout'
import type { FluidLook } from '../engine/renderer'
import type { SourceId } from './sources'

export type PatientId =
  | 'normal'
  | 'free-flowing'
  | 'small'
  | 'septated'
  | 'malignant'
  | 'hemothorax'
  | 'pneumothorax'
  | 'edema'
  | 'ascites'

/** Somewhere to hold the probe. `at` is dropped onto the skin along `into`. */
export interface View {
  readonly probe: ProbeKind
  readonly at: Vec3
  readonly into: Vec3
  readonly rotation: number
  readonly tilt?: number
  readonly rock?: number
  readonly depthCm?: number
  /** Where the M-mode line sits, -1 (left) to 1 (right). */
  readonly traceBeam?: number
}

/** The scan as it stands, read at rest and at the two ends of the breath. */
export interface LiveScan {
  readonly now: Readout
  readonly expiration: Readout
  readonly inspiration: Readout
  readonly probe: ProbeKind
  /** Degrees from pointing at the head, -180 to 180. */
  readonly rotation: number
  readonly motionTrace: boolean
  readonly traceBeam: number
  readonly breath: BreathMode
  /** Distance from the middle of the back to the probe, measured across (cm). */
  readonly spineCm: number
  readonly side: 'right' | 'left'
}

export interface Option {
  readonly text: string
  /** Shown once the option is chosen. */
  readonly why: string
}

interface StepBase {
  readonly title: string
  /** One or two short paragraphs. */
  readonly text: readonly string[]
  readonly patient?: PatientId
  /** Moves the probe here when the step opens. */
  readonly start?: View
  /** Where "Show me" takes the probe. */
  readonly show?: View
  readonly breath?: BreathMode
  readonly motionTrace?: boolean
}

export interface ScanStep extends StepBase {
  readonly kind: 'scan'
  /** What to bring onto the screen. */
  readonly task: string
  readonly met: (scan: LiveScan) => boolean
  /** Said when the view is there. */
  readonly found: string
}

export interface AskStep extends StepBase {
  readonly kind: 'ask'
  readonly question: string
  readonly options: readonly Option[]
  readonly key: number
}

export interface MeasureStep extends StepBase {
  readonly kind: 'measure'
  readonly task: string
  readonly found: string
}

export interface MarkStep extends StepBase {
  readonly kind: 'mark'
  readonly task: string
  readonly found: string
}

export interface NeedleStep extends StepBase {
  readonly kind: 'needle'
  readonly task: string
  readonly found: string
}

export type Step = ScanStep | AskStep | MeasureStep | MarkStep | NeedleStep

export interface Lesson {
  readonly id: string
  readonly title: string
  /** What the learner will be able to do. */
  readonly aim: string
  readonly patient: PatientId
  readonly start: View
  readonly steps: readonly Step[]
  readonly takeaways: readonly string[]
  readonly sources: readonly SourceId[]
}

export interface CaseStudy extends Lesson {
  /** The bedside problem. */
  readonly stem: string
  readonly diagnosis: string
}

export interface PatientLook {
  readonly id: PatientId
  readonly label: string
  readonly position: 'seated' | 'supine'
  readonly fluid: FluidLook
  /** 0 to 1: how readily aerated lung shows a B-line. */
  readonly wetness: number
}
