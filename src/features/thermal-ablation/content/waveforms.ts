import type { DecisionOption } from '@/features/procedure-course/course'

import type { ModeId } from '../engine/generator'

/** The modes of the lesson, in the order of rising voltage, with what each leaves behind. */
export const waveModes: { id: ModeId; label: string; effect: number; note: string }[] = [
  {
    id: 'softCOAG',
    label: 'Soft coag',
    effect: 5,
    note: 'Continuous, but too low to spark. Heat comes only from current inside the tissue: slow, deep, white, no char.',
  },
  {
    id: 'autoCUT',
    label: 'Cut',
    effect: 4,
    note: 'Continuous and above 200 V. Tiny sparks boil a line of cells at a time, and little heat spreads sideways.',
  },
  {
    id: 'dryCUT',
    label: 'Dry cut',
    effect: 4,
    note: 'Interrupted, with higher peaks. It still cuts. The pauses let heat spread, so the edge seals.',
  },
  {
    id: 'forcedCOAG',
    label: 'Forced coag',
    effect: 1.5,
    note: 'Short bursts of high voltage with long pauses. The surface dries fast and blackens, and sparks go on through the crust.',
  },
]

export const waveCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'You want to stop a vessel at the base of a tumor from oozing, without char and without the probe sticking. Which output fits?',
  options: [
    {
      text: 'Low-voltage coagulation, held until the tissue whitens',
      why: 'Below 200 V no spark forms, so nothing carbonizes. Current heats the vessel wall until it dries, then the flow of current falls by itself.',
    },
    {
      text: 'High-voltage coagulation at a low effect',
      why: 'Its short peaks still pass 200 V. Sparks blacken the surface, the probe sticks, and lifting it reopens the vessel.',
    },
    {
      text: 'Continuous cutting current with a light touch',
      why: 'Sparks boil the cells under the tip. It opens tissue with a rim too thin to seal a vessel.',
    },
    {
      text: 'Spray coagulation from a few millimeters away',
      why: 'It sparks across air and covers a wide, oozing surface. On a single vessel it is shallow and it chars.',
    },
  ],
  answer: 0,
}
