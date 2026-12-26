import type { DecisionOption } from '@/features/procedure-course/course'

import type { Light } from '../engine/heatBlock'

export type Pace = 'slow' | 'medium' | 'fast'
const heat = (power: number, spot: number): Light => ({
  kind: 'light',
  power,
  spot,
  enters: 1,
  reach: 0.35,
  bloodReach: 0.3,
  scatter: 0,
})
/** Three ways to deliver heat to the same tissue. */
export const pace: Record<Pace, { label: string; spot: number; gap: number; source: Light }> = {
  slow: { label: 'Slow', spot: 2, gap: 5, source: heat(1.6, 2) },
  medium: { label: 'Medium', spot: 1.3, gap: 5, source: heat(5, 1.3) },
  fast: { label: 'Fast', spot: 0.8, gap: 5, source: heat(18, 0.8) },
}

/** What tissue does as it warms, °C. */
export const ladder = [
  { at: 37, name: 'body' },
  { at: 60, name: 'coagulates' },
  { at: 100, name: 'boils' },
  { at: 200, name: 'chars' },
] as const

export function heatVerdict({
  onTime,
  peak,
  crater,
  rim,
}: {
  onTime: number
  peak: number
  crater: number
  rim: number
}): { text: string; tone: 'plain' | 'good' | 'bad' } {
  if (onTime === 0)
    return { text: 'Hold to heat. The yellow line marks where tissue has died.', tone: 'plain' }
  if (crater > 0.2)
    return rim < 1.2
      ? {
          text: 'Vaporized. Tissue is gone and only a thin rim is dead: a cut. Expect it to ooze.',
          tone: 'plain',
        }
      : {
          text: 'Vaporized, with a thick dead rim. The heat had time to spread.',
          tone: 'plain',
        }
  if (peak >= 200) return { text: 'The dry surface is turning to char.', tone: 'plain' }
  if (peak >= 110)
    return {
      text: 'The surface is dry and now heats up fast: char comes next. Below it, water still holds the temperature at 100 °C.',
      tone: 'plain',
    }
  if (peak >= 99)
    return {
      text: 'Boiling. The temperature holds at 100 °C while the water leaves, and the dead zone keeps growing below.',
      tone: 'plain',
    }
  if (peak >= 58)
    return { text: 'Coagulated: pale, firm and dead. Nothing is missing.', tone: 'plain' }
  return { text: 'Warming. Cells can still recover from this.', tone: 'plain' }
}

export const heatCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'You want to shrink and dry a vascular tumor before you core it, without opening a crater. How should the heat arrive?',
  options: [
    {
      text: 'Very fast, so that the surface vaporizes at once',
      why: 'Vaporized tissue leaves a thin rim. The vessels you open are not sealed, and the tumor bleeds.',
    },
    {
      text: 'Hot enough to char the surface, then hold',
      why: 'Char is a crust, not a seal. It blocks light and current, sticks to the tool and is easy to set alight.',
    },
    {
      text: 'Slowly, to between 60 and 100 °C, over a wide spot',
      why: 'In this range tissue coagulates without boiling away. Vessels close and heat has time to spread through the tumor.',
    },
    {
      text: 'To about 45 °C, for as long as it takes',
      why: 'At this temperature tissue takes a very long time to die, and vessels stay open and warm.',
    },
  ],
  answer: 2,
}
