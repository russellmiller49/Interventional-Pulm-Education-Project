import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Trace the route to the nodule',
  question:
    'A peripheral nodule has an airway running into it. Can you trace it back on CT, draw the turns, and drive the scope there from your own map?',
  minutes: '4–6 min',
  screen: 'desktop',
  skills: [
    'Trace the airway from the nodule back to its segmental bronchus',
    'Draw which side each branch leaves toward',
    'Drive the scope through the forks from your map',
  ],
  lesson: '/learn/anatomy/branch-tracing/learn?lesson=drive-with-the-map',
  variantLessons: {
    // The last division of this route climbs while its segment runs down: the turn-back lesson.
    'case-1': '/learn/anatomy/branch-tracing/learn?lesson=turn-back',
  },
  // Neutral ids: the case rides in the address bar, so it must not name the segment.
  variants: ['case-1', 'case-2', 'case-3'],
} as const satisfies ChallengeMeta

export default meta
