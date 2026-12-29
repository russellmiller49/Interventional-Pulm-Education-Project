import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Plan the staging',
  question:
    'A lung mass and nodes on PET-CT. Which stations do you sample, in what order and by which route, and what N category do the results give?',
  minutes: '4–6 min',
  screen: 'phone',
  skills: ['Choose the stations', 'Order the sampling', 'Pick the route', 'Call the N category'],
  // lessonHref('systematic-staging'); this file imports nothing, so the test checks it.
  lesson: '/ebus-guided/learn?section=systematic-staging',
  variants: ['right-upper-lobe', 'left-upper-lobe', 'right-lower-lobe'],
} as const satisfies ChallengeMeta

export default meta
