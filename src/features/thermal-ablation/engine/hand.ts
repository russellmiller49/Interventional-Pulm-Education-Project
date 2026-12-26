import type { Source } from './heatBlock'

/** The instrument over the bench. Read on every frame. */
export interface Hand {
  look: 'fiber' | 'probe' | 'knife' | 'argon'
  /** Place along the cut face, mm. */
  x: number
  /** Tip to tissue, mm. */
  gap: number
  /** Null while the pedal is up. */
  source: Source | null
  /** False when the pedal is down but the energy does not reach the tissue. */
  reachesTissue: boolean
  /** Color of the working beam, and of the aiming beam. */
  colour: string
  aim: string
  /** Radius of the beam on the tissue, mm. */
  spot: number
}

export const restHand: Hand = {
  look: 'fiber',
  x: 0,
  gap: 10,
  source: null,
  reachesTissue: true,
  colour: '#ff5a3c',
  aim: '#ff3a2c',
  spot: 1.4,
}
