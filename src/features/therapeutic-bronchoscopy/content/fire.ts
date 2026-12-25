import type { DecisionOption } from '@/features/procedure-course/course'

export type FreshGas = '2' | '5'

/** Highest oxygen, inspired and expired, at which to use heat. */
export const OXYGEN_LIMIT = 40

/**
 * Seconds for the gap between the dial and the airway to shrink to a third, fitted to a bench study
 * in which a circuit went from 60% to under 30% oxygen with the dial at 21% (Remz 2013).
 */
export const washout: Record<FreshGas, { inspired: number; expired: number }> = {
  '5': { inspired: 35, expired: 104 },
  '2': { inspired: 303, expired: 255 },
}
const FALL = Math.log((60 - 21) / (30 - 21))

export interface AirwayOxygen {
  inspired: number
  expired: number
}

export function breathe(now: AirwayOxygen, dial: number, flow: FreshGas, seconds: number) {
  const next = (value: number, time: number) =>
    dial + (value - dial) * Math.exp((-seconds * FALL) / time)
  return {
    inspired: next(now.inspired, washout[flow].inspired),
    expired: next(now.expired, washout[flow].expired),
  }
}

export const burns = ({ inspired, expired }: AirwayOxygen) =>
  Math.max(inspired, expired) > OXYGEN_LIMIT + 0.5

export type AirwayId = 'tube' | 'rigid'
export interface FireAction {
  id: string
  label: string
  /** Place in the right order, or null when it does not belong. */
  order: number | null
  /** Shown when it is chosen at the wrong time. */
  why: string
  done?: string
}

export const fireActions: Record<AirwayId, FireAction[]> = {
  tube: [
    {
      id: 'look',
      label: 'Look with the bronchoscope',
      order: null,
      why: 'Later. While you look, the plastic goes on burning in the trachea.',
    },
    {
      id: 'tube',
      label: 'Tube out, gases off',
      order: 1,
      why: 'The spark is still on. Foot off first, then the tube comes out.',
      done: 'The tube is out with the bronchoscope, and the oxygen is off. Neither one waits for the other.',
    },
    {
      id: 'saline',
      label: 'Saline in',
      order: 3,
      why: 'Not yet. Take away what burns and what feeds it, then cool the airway.',
      done: 'Saline cools the airway and puts out what still glows.',
    },
    {
      id: 'energy',
      label: 'Foot off, energy off',
      order: 0,
      why: '',
      done: 'No more spark.',
    },
    {
      id: 'oxygen',
      label: 'Oxygen to 100%',
      order: null,
      why: 'Oxygen feeds the flame. It goes off now and comes back when the fire is out.',
    },
    {
      id: 'pieces',
      label: 'Burning pieces out',
      order: 2,
      why: 'The tube itself is the largest burning piece. It goes first, with the gases off.',
      done: 'Melted plastic and swabs are out of the airway.',
    },
  ],
  rigid: [
    {
      id: 'barrel',
      label: 'Rigid barrel out',
      order: null,
      why: 'The metal does not burn, and it is the airway. Pull out what burns and keep the barrel.',
    },
    {
      id: 'pieces',
      label: 'Burning pieces out',
      order: 2,
      why: 'The burning instrument is the largest piece. It goes first, with the gases off.',
      done: 'Charred pieces and swabs are out. The barrel stays, so you keep the airway.',
    },
    {
      id: 'saline',
      label: 'Saline in',
      order: 3,
      why: 'Not yet. Take away what burns and what feeds it, then cool the airway.',
      done: 'Saline cools the airway and puts out what still glows.',
    },
    {
      id: 'gases',
      label: 'Instrument out, gases off',
      order: 1,
      why: 'The spark is still on. Foot off first, then the burning instrument comes out.',
      done: 'The burning instrument is out and no oxygen reaches the flame. Neither one waits for the other.',
    },
    {
      id: 'oxygen',
      label: 'Oxygen to 100%',
      order: null,
      why: 'Oxygen feeds the flame. It goes off now and comes back when the fire is out.',
    },
    {
      id: 'energy',
      label: 'Foot off, energy off',
      order: 0,
      why: '',
      done: 'No more spark.',
    },
  ],
}

export const fireCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'The patient is on 60% oxygen at 2 L/min of fresh gas. The anesthesiologist turns the dial to 30% and says “go”. What do you do?',
  options: [
    {
      text: 'Fire now in pulses of 1 second',
      why: 'Short pulses limit depth, not ignition. The circuit is still full of the old gas.',
    },
    {
      text: 'Count to 30, then fire if the pulse oximeter stays above 90%',
      why: 'The oximeter shows what is in the blood, not what is in the tube. At this flow the change takes minutes.',
    },
    {
      text: 'Wait until the inspired and the expired oxygen both read 40% or less',
      why: 'Both limbs of the circuit pass your spark. At 2 L/min they take minutes to fall; raising the fresh gas flow makes the wait shorter.',
    },
    {
      text: 'Lower the power to 20 W and use argon plasma',
      why: 'Any spark can light a tube in rich oxygen, at any of these powers. The gas mixture has to change first.',
    },
  ],
  answer: 2,
}
