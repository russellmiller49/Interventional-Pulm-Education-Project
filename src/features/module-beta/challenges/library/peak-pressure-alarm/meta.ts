import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'High peak pressure',
  question:
    'His peak pressure jumped after he was turned. Can you measure before you treat, find the cause and fix it?',
  minutes: '4–6 min',
  screen: 'tablet',
  skills: ['Run an inspiratory hold', 'Read peak against plateau', 'Treat the cause'],
  lesson: '/mechanical-ventilation/learn?activity=mechanics-load-and-pressure',
  // One patient, three runs: the cause differs, so the names do not say which.
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
