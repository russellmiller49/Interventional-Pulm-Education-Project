import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Where am I?',
  question:
    'The patient coughed, the picture rolled, and you have lost your place. Can you work out where the tip was, and prove it?',
  minutes: '4–6 min',
  screen: 'desktop',
  skills: ['Withdraw to a landmark', 'Set the standard view', 'Retrace the way you came'],
  lesson: '/bronchoscopy-foundations/learn?section=view-loss',
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
