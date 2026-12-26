import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Drive without labels',
  question:
    'No labels and no map. Can you drive the bronchoscope into three named segments and say where you are?',
  minutes: '4–6 min',
  screen: 'desktop',
  skills: ['Drive the bronchoscope', 'Choose each branch', 'Name the segment from inside it'],
  lesson: '/bronchoscopy-foundations/learn?section=right-side',
  variantLessons: { left: '/bronchoscopy-foundations/learn?section=left-side' },
  variants: ['right-lower', 'right-upper', 'left'],
} as const satisfies ChallengeMeta

export default meta
