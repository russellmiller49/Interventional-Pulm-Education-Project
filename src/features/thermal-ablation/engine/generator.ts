import type { Hand } from './hand'
import type { HeatBlock, Source } from './heatBlock'

export type ModeId =
  | 'autoCUT'
  | 'dryCUT'
  | 'endoCUT Q'
  | 'softCOAG'
  | 'forcedCOAG'
  | 'swiftCOAG'
  | 'sprayCOAG'
  | 'forcedAPC'
  | 'pulsedAPC'
  | 'preciseAPC'

/** One output of the VIO 3 generator. The electrical values are those of its user manual. */
export interface Mode {
  id: ModeId
  pedal: 'cut' | 'coag'
  /** How the tool reaches the tissue. */
  works: 'contact' | 'gap' | 'argon'
  wave: 'sine' | 'bursts' | 'phases'
  /** Peak voltage divided by effective voltage. */
  crest: number
  /** Highest peak voltage, V, and power, W: at the top effect, not at the effect in use. */
  volts: number
  watts: number
  effects: readonly [number, number]
  use: string
}
export const modes: readonly Mode[] = [
  {
    id: 'autoCUT',
    pedal: 'cut',
    works: 'contact',
    wave: 'sine',
    crest: 1.62,
    volts: 750,
    watts: 400,
    effects: [0.1, 10],
    use: 'Smooth cuts with little hemostasis',
  },
  {
    id: 'dryCUT',
    pedal: 'cut',
    works: 'contact',
    wave: 'bursts',
    crest: 3.4,
    volts: 1400,
    watts: 240,
    effects: [0.1, 10],
    use: 'Slower cuts with a thicker sealed edge',
  },
  {
    id: 'endoCUT Q',
    pedal: 'cut',
    works: 'contact',
    wave: 'phases',
    crest: 1.63,
    volts: 800,
    watts: 330,
    effects: [1, 4],
    use: 'Snare: cutting and coagulation take turns',
  },
  {
    id: 'softCOAG',
    pedal: 'coag',
    works: 'contact',
    wave: 'sine',
    crest: 1.52,
    volts: 200,
    watts: 240,
    effects: [0.1, 10],
    use: 'Slow, deep coagulation without sparks or char',
  },
  {
    id: 'forcedCOAG',
    pedal: 'coag',
    works: 'contact',
    wave: 'bursts',
    crest: 5.8,
    volts: 1800,
    watts: 144,
    effects: [0.1, 10],
    use: 'Fast contact coagulation',
  },
  {
    id: 'swiftCOAG',
    pedal: 'coag',
    works: 'contact',
    wave: 'bursts',
    crest: 6,
    volts: 2500,
    watts: 240,
    effects: [0.1, 10],
    use: 'Fast coagulation that also cuts a little',
  },
  {
    id: 'sprayCOAG',
    pedal: 'coag',
    works: 'gap',
    wave: 'bursts',
    crest: 7.74,
    volts: 4300,
    watts: 175,
    effects: [0.1, 10],
    use: 'Sparks across air onto a bleeding surface',
  },
  {
    id: 'forcedAPC',
    pedal: 'coag',
    works: 'argon',
    wave: 'bursts',
    crest: 7.65,
    volts: 4300,
    watts: 144,
    effects: [0.1, 10],
    use: 'Standard argon beam',
  },
  {
    id: 'pulsedAPC',
    pedal: 'coag',
    works: 'argon',
    wave: 'bursts',
    crest: 7.73,
    volts: 4950,
    watts: 144,
    effects: [0.1, 10],
    use: 'Argon in pulses: less energy, more control',
  },
  {
    id: 'preciseAPC',
    pedal: 'coag',
    works: 'argon',
    wave: 'bursts',
    crest: 7.76,
    volts: 4950,
    watts: 25,
    effects: [1, 10],
    use: 'The most superficial argon beam',
  },
]
export const modeOf = (id: ModeId) => modes.find((mode) => mode.id === id) as Mode

/** Below this peak voltage no spark can form, V. */
export const SPARK = 200

/** Peak voltage at an effect, V. The manual prints 500 V at effect 5.4 of autoCUT, of 750 V. */
export function peakVolts({ volts, effects }: Mode, effect: number) {
  return volts * (0.28 + 0.72 * (effect / effects[1]))
}

export interface Electrode {
  id: 'probe' | 'knife' | 'argon'
  /** Radius that touches the tissue, mm. */
  radius: number
}
export const electrodes: Record<Electrode['id'], Electrode> = {
  probe: { id: 'probe', radius: 1 },
  knife: { id: 'knife', radius: 0.3 },
  argon: { id: 'argon', radius: 0.6 },
}

/**
 * Resistance of tissue under a contact, Ω. It falls as tissue warms and soars as it dries. Sparks
 * jump the dry crust, so a high voltage goes on delivering where a low one stops.
 */
export function resistance(radius: number, celsius: number, dryness: number, sparks: boolean) {
  const cold = 390 / radius
  const crust = sparks ? 3 * dryness : 30 * dryness ** 1.5
  return (cold / (1 + 0.02 * (Math.min(celsius, 100) - 37))) * (1 + crust)
}

export interface Output {
  /** Average power reaching the tissue, W. */
  watts: number
  /** Peak voltage in use, V. */
  volts: number
  ohms: number
  sparks: boolean
  source: Source | null
  /** Why nothing happens. */
  idle: 'far' | 'touching' | 'dry' | null
}

/** Shares of the electrical power that stay in the block as heat, fitted to measured depths. */
const DEEP = 0.09
const SKIN = 0.06
const PLASMA = 0.12

/** What the generator delivers to the tissue at this moment. */
export function output(
  mode: Mode,
  effect: number,
  electrode: Electrode,
  hand: Pick<Hand, 'x' | 'gap'>,
  block: HeatBlock,
  /** Length of this activation, s. */
  on: number,
  autoStop = false,
): Output {
  const volts = peakVolts(mode, effect)
  const rms = volts / mode.crest
  const dry = block.dryness(hand.x, Math.max(0.6, electrode.radius))
  const sparks = volts > SPARK * 1.02
  const ohms = resistance(Math.max(electrode.radius, 0.5), block.surfaceAt(hand.x), dry, sparks)
  const wet = block.film[block.column(hand.x)] > 0.15 ? 0.45 : 1
  const none = { watts: 0, volts, ohms, sparks: false, source: null }
  if (mode.works === 'argon') {
    if (hand.gap < 0.6) return { ...none, idle: 'touching' }
    if (hand.gap > 8) return { ...none, idle: 'far' }
    const base = mode.watts * (0.16 + 0.5 * (effect / 10))
    const beat = mode.id === 'pulsedAPC' ? (on * 1.6) % 1 < 0.55 : true
    const watts = beat ? base * (mode.id === 'preciseAPC' ? 1 : 1 - 0.05 * hand.gap) : 0
    return {
      watts,
      volts,
      ohms,
      sparks: beat,
      idle: null,
      source: beat
        ? { kind: 'plasma', power: watts * PLASMA, spread: 1.1 + 0.28 * hand.gap }
        : null,
    }
  }
  if (mode.works === 'gap') {
    if (hand.gap > 4) return { ...none, idle: 'far' }
    const watts = Math.min(mode.watts, rms ** 2 / 500) * 0.45
    return {
      watts,
      volts,
      ohms: 500,
      sparks: true,
      idle: null,
      source: { kind: 'plasma', power: watts * PLASMA, spread: 1.5 + 0.3 * hand.gap },
    }
  }
  if (hand.gap > 0.3) return { ...none, idle: 'far' }
  // Dry tissue ends the activation: a spark in the forced mode, a fall in current in the soft one.
  if (autoStop && dry > (sparks ? 0.5 : 0.12)) return { ...none, idle: 'dry' }
  const watts = Math.min(mode.watts, rms ** 2 / ohms, 90) * wet
  const cutting = mode.pedal === 'cut'
  // Cutting and coagulation take turns: a short cut, then a longer rest that seals.
  const slice = mode.wave !== 'phases' || (on * 1.4) % 1 < 0.3
  const heatUp = 0.35 + 0.65 * Math.min(1, on / 2.5)
  const skin = sparks && slice ? watts * (cutting ? 0.2 : SKIN) : 0
  const deep = watts * DEEP * heatUp * (cutting && slice ? 0.5 : 1)
  return {
    watts,
    volts,
    ohms,
    sparks: sparks && slice,
    idle: null,
    source: {
      kind: 'contact',
      current: deep,
      spark: skin,
      radius: electrode.radius * (cutting ? 1.1 : 0.85),
    },
  }
}
