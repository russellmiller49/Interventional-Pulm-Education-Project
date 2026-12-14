export type AirflowMode = 'inflated' | 'deflated' | 'speaking-valve' | 'capped'
export type Phase = 'Inspiration' | 'Expiration'
export type Route = 'tube' | 'upper'

// Preserve the paths illustrated in the lesson. Two paths indicate possible
// routes, not a prediction of their flow split.
export function routes(mode: AirflowMode, phase: Phase): Route[] {
  if (mode === 'capped') return ['upper']
  if (phase === 'Inspiration' || mode === 'inflated') return ['tube']
  return mode === 'speaking-valve' ? ['upper'] : ['tube', 'upper']
}
