import type { ChallengeMeta } from '../../catalog'

const meta = {
  title: 'Breath out of step',
  question:
    'The patient and the ventilator disagree. Can you find where in the breath, and change the one setting that fixes it?',
  minutes: '4–6 min',
  screen: 'tablet',
  skills: ['Find the moment on the breath', 'Name the dyssynchrony', 'Adjust the setting'],
  lesson: '/mechanical-ventilation/learn?activity=dyssynchrony-mechanisms',
  // Named for the patient, not for what is wrong: the name is in the address bar.
  variants: ['weaning', 'after-surgery', 'pneumonia'],
} as const satisfies ChallengeMeta

export default meta
