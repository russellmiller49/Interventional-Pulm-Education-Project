import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Landmarks from the esophagus',
  question:
    'One PET-avid target is left and the airway did not show it. Can you find it from the esophagus or the stomach, and prove what it is by its neighbors?',
  minutes: '4–6 min',
  screen: 'desktop',
  skills: [
    'Steer the EBUS scope in the esophagus and stomach',
    'Hold the view and click its landmarks',
    'Name the target, or its needle path, from them',
  ],
  lesson: '/eus-b-guided/learn?section=station-8',
  variantLessons: {
    'case-2': '/eus-b-guided/learn?section=station-9',
    'case-3': '/eus-b-guided/learn?section=left-adrenal',
  },
  // Neutral names: the station is the answer.
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
