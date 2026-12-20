import { unlocalizedPathname } from '@/i18n/path'
import type { BetaModule } from '../catalog'

export const libraryPath = '/development-beta/challenges'

// Order is the weekly rotation. Never reuse a published slug, even after withdrawal.
export const challenges = [
  {
    slug: 'find-the-opening',
    moduleId: 'bronchoscopy-foundations',
    group: 'Bronchoscopy',
    topic: 'Bronchoscopy Foundations',
    title: 'Find the opening',
    question: 'Can you find the same airway opening when the view turns?',
    examples: ['right-main-rul-upright', 'right-main-rul-turned'],
    lessons: ['right-side', 'right-side'],
  },
  {
    slug: 'name-the-tracing',
    moduleId: 'icu-hemodynamics',
    group: 'Critical care',
    topic: 'ICU hemodynamics',
    title: 'Name the tracing',
    question: 'Can you name this simulated pressure tracing?',
    examples: ['rv', 'pa'],
    lessons: ['waveform-interpretation', 'waveform-interpretation'],
  },
  {
    slug: 'locate-the-station',
    moduleId: 'ebus-guided',
    group: 'Bronchoscopy',
    topic: 'EBUS',
    title: 'Locate the station',
    question: 'Which nodal station fits the landmarks on this scan?',
    examples: ['practice-boundary', 'practice-right'],
    lessons: ['station-seven', 'right-paratracheal'],
  },
  {
    slug: 'read-the-breath',
    moduleId: 'mechanical-ventilation',
    group: 'Critical care',
    topic: 'Mechanical ventilation',
    title: 'Read the breath',
    question: 'What happens to expiratory flow when the respiratory rate changes?',
    examples: ['rate-into-trapping', 'expiration-and-air-trapping'],
    lessons: ['expiration-and-air-trapping', 'expiration-and-air-trapping'],
  },
] as const satisfies ReadonlyArray<{
  slug: string
  moduleId: BetaModule['id']
  group: string
  topic: string
  title: string
  question: string
  examples: readonly [string, string]
  lessons: readonly [string, string]
}>
export type Challenge = (typeof challenges)[number]
export const challengeBySlug = (slug: string) => challenges.find((item) => item.slug === slug)
export const challengePath = (item: Challenge) => libraryPath + '/' + item.slug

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
