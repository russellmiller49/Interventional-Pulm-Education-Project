import { unlocalizedPathname } from '@/i18n/path'
import type { BetaModule } from '../catalog'
import floatAndWedge from './library/float-and-wedge/meta'
import stageTheMediastinum from './library/stage-the-mediastinum/meta'
import peakPressureAlarm from './library/peak-pressure-alarm/meta'
import driveWithoutLabels from './library/drive-without-labels/meta'
import readTheCircuit from './library/read-the-circuit/meta'
import noduleFromTheTip from './library/nodule-from-the-tip/meta'
import breathOutOfStep from './library/breath-out-of-step/meta'
import leftParatracheal from './library/left-paratracheal/meta'
import timeTheBalloon from './library/time-the-balloon/meta'
import crrtPressureAlarm from './library/crrt-pressure-alarm/meta'
import writeThePrescription from './library/write-the-prescription/meta'
import traceTheRoute from './library/trace-the-route/meta'
import landmarksFromTheEsophagus from './library/landmarks-from-the-esophagus/meta'
import matchTheCt from './library/match-the-ct/meta'
import whereAmI from './library/where-am-i/meta'
import twoArterialLines from './library/two-arterial-lines/meta'
import lowFlowAlarm from './library/low-flow-alarm/meta'
import setThePeep from './library/set-the-peep/meta'
import toolInLesion from './library/tool-in-lesion/meta'

export const libraryPath = '/development-beta/challenges'

/** The narrowest screen a challenge's simulator was built for. */
export type ScreenNeed = 'phone' | 'tablet' | 'desktop'

/**
 * What each challenge says about itself. It lives beside the challenge (`library/<slug>/meta.ts`)
 * and imports nothing, because this catalog is read by the proxy and the auth forms.
 */
export type ChallengeMeta = {
  readonly title: string
  /** The one-line hook on the card and in the shared message. */
  readonly question: string
  readonly minutes: string
  readonly screen: ScreenNeed
  /** What the learner does with their hands, shown on the card. */
  readonly skills: readonly string[]
  /** The lesson behind Learn more, without the locale. */
  readonly lesson: string
  /** A patient whose lesson is not `lesson` (another section of the same course). */
  readonly variantLessons?: Readonly<Record<string, string>>
  /** Patients or cases, in the order Try another case walks them. The first opens. */
  readonly variants: readonly [string, ...string[]]
}

// Order is the weekly rotation. Never reuse a published slug, even after withdrawal.
export const challenges = [
  {
    slug: 'float-and-wedge',
    moduleId: 'icu-hemodynamics',
    group: 'Critical care',
    topic: 'ICU hemodynamics',
    ...floatAndWedge,
  },
  {
    slug: 'stage-the-mediastinum',
    moduleId: 'ebus-guided',
    group: 'Bronchoscopy',
    topic: 'EBUS',
    ...stageTheMediastinum,
  },
  {
    slug: 'peak-pressure-alarm',
    moduleId: 'mechanical-ventilation',
    group: 'Critical care',
    topic: 'Mechanical ventilation',
    ...peakPressureAlarm,
  },
  {
    slug: 'drive-without-labels',
    moduleId: 'bronchoscopy-foundations',
    group: 'Bronchoscopy',
    topic: 'Bronchoscopy Foundations',
    ...driveWithoutLabels,
  },
  {
    slug: 'read-the-circuit',
    moduleId: 'cardiohelp-ecmo',
    group: 'Critical care',
    topic: 'ECMO',
    ...readTheCircuit,
  },
  {
    slug: 'nodule-from-the-tip',
    moduleId: 'peripheral-imaging',
    group: 'Bronchoscopy',
    topic: 'Peripheral bronchoscopy imaging',
    ...noduleFromTheTip,
  },
  {
    slug: 'breath-out-of-step',
    moduleId: 'mechanical-ventilation',
    group: 'Critical care',
    topic: 'Mechanical ventilation',
    ...breathOutOfStep,
  },
  {
    slug: 'left-paratracheal',
    moduleId: 'ebus-guided',
    group: 'Bronchoscopy',
    topic: 'EBUS',
    ...leftParatracheal,
  },
  {
    slug: 'time-the-balloon',
    moduleId: 'mechanical-circulatory-support',
    group: 'Critical care',
    topic: 'Mechanical circulatory support',
    ...timeTheBalloon,
  },
  {
    slug: 'crrt-pressure-alarm',
    moduleId: 'baxter-crrt',
    group: 'Critical care',
    topic: 'CRRT',
    ...crrtPressureAlarm,
  },
  {
    slug: 'write-the-prescription',
    moduleId: 'baxter-crrt',
    group: 'Critical care',
    topic: 'CRRT',
    ...writeThePrescription,
  },
  {
    slug: 'trace-the-route',
    moduleId: 'branch-tracing',
    group: 'Bronchoscopy',
    topic: 'Branch tracing',
    ...traceTheRoute,
  },
  {
    slug: 'landmarks-from-the-esophagus',
    moduleId: 'eus-b-guided',
    group: 'Bronchoscopy',
    topic: 'EUS-B',
    ...landmarksFromTheEsophagus,
  },
  {
    slug: 'match-the-ct',
    moduleId: 'synchronized-anatomy',
    group: 'Bronchoscopy',
    topic: 'Airway anatomy',
    ...matchTheCt,
  },
  {
    slug: 'where-am-i',
    moduleId: 'bronchoscopy-foundations',
    group: 'Bronchoscopy',
    topic: 'Bronchoscopy Foundations',
    ...whereAmI,
  },
  {
    slug: 'two-arterial-lines',
    moduleId: 'cardiohelp-ecmo',
    group: 'Critical care',
    topic: 'ECMO',
    ...twoArterialLines,
  },
  {
    slug: 'low-flow-alarm',
    moduleId: 'mechanical-circulatory-support',
    group: 'Critical care',
    topic: 'Mechanical circulatory support',
    ...lowFlowAlarm,
  },
  {
    slug: 'set-the-peep',
    moduleId: 'mechanical-ventilation',
    group: 'Critical care',
    topic: 'Mechanical ventilation',
    ...setThePeep,
  },
  {
    slug: 'tool-in-lesion',
    moduleId: 'peripheral-imaging',
    group: 'Bronchoscopy',
    topic: 'Peripheral bronchoscopy imaging',
    ...toolInLesion,
  },
] as const satisfies ReadonlyArray<
  {
    slug: string
    moduleId: BetaModule['id']
    group: 'Bronchoscopy' | 'Critical care'
    topic: string
  } & ChallengeMeta
>
export type Challenge = (typeof challenges)[number]
export const challengeBySlug = (slug: string) => challenges.find((item) => item.slug === slug)
export const challengePath = (item: Challenge) => libraryPath + '/' + item.slug
/** The lesson behind Learn more for this patient. */
export const challengeLesson = (item: ChallengeMeta, variant: string) =>
  item.variantLessons?.[variant] ?? item.lesson

/** The variant a `?case=` value names, or the challenge's first. */
export function challengeVariant(item: Challenge, value: string | null | undefined) {
  return item.variants.find((variant) => variant === value) ?? item.variants[0]
}

export function challengeForPath(path: string, panel = false) {
  const pathname = unlocalizedPathname(path)
  return challenges.find((item) => pathname === challengePath(item) + (panel ? '/panel' : ''))
}

// Only carry stable, known destinations through the auth forms, never arbitrary query data.
export function challengeReturn(path: string) {
  if (!path.startsWith('/') || path.startsWith('//')) return ''
  const clean = path.split(/[?#]/)[0]
  return challengeForPath(clean) || unlocalizedPathname(clean) === libraryPath ? clean : ''
}
