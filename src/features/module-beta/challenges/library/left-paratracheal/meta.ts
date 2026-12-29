import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Find the left paratracheal node',
  question:
    'The EBUS scope is in the trachea. Can you find the vascular landmarks on ultrasound, the node beside them, and sweep through it?',
  minutes: '4–6 min',
  screen: 'desktop',
  skills: ['Rotate the EBUS scope', 'Find the vessels on ultrasound', 'Find and sweep the node'],
  // lessonHref('left-paratracheal'); this file imports nothing, so the test checks it.
  lesson: '/ebus-guided/learn?section=left-paratracheal',
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
