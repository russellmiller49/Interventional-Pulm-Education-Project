import type { DecisionOption } from '@/features/procedure-course/course'

/** What one second of near infrared light at a power density usually does, W per cm². */
export const bands = [
  { from: 50, to: 300, name: 'little in 1 s' },
  { from: 300, to: 1200, name: 'coagulates' },
  { from: 1200, to: 2400, name: 'time decides' },
  { from: 2400, to: 10000, name: 'chars, vaporizes' },
] as const

export const powerCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'At 30 W and 1 cm your Nd:YAG pulses blanch the tumor. The bronchoscope drifts forward and the surface turns black. What happened?',
  options: [
    {
      text: 'The laser raised its output as the tissue dried',
      why: 'The output is still 30 W. A laser does not sense the tissue. What changed is the area that receives those watts.',
    },
    {
      text: 'The tumor turned pale, so more light was absorbed at its surface',
      why: 'Pale tissue absorbs less at the surface and lets light deeper. It is char that takes up light at the surface.',
    },
    {
      text: 'The fiber came closer, so the same power fell on a smaller spot',
      why: 'From 1 cm to 3 mm the spot shrinks from about 2.5 to 1.2 mm, and the power density rises more than four times.',
    },
    {
      text: 'The pulses became shorter and more intense',
      why: 'The pulse length is set on the console. Moving the bronchoscope changes the distance only.',
    },
  ],
  answer: 2,
}
