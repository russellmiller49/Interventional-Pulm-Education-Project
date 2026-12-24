import type { ChestState } from '../engine/session'

const POSTEROBASAL = { posterior: 1, lateral: 0.45, recess: 1, diaphragm: 0.6 } as const
const STRAW = { colour: '#c79a45', clear: 0.03 }

/** The pleural spaces the module shows. Seeded, so each looks the same every time. */
export const chests = {
  healthy: {},
  effusion: { fluid: { ml: 1300, ...STRAW }, look: { redness: 0.25 } },
  metastases: {
    look: { redness: 0.45, carbon: 0.7 },
    lesions: [
      {
        kind: 'tumour',
        count: 170,
        size: [1.4, 9],
        clusters: 16,
        spread: 26,
        zones: POSTEROBASAL,
      },
    ],
    seed: 4,
  },
  mesothelioma: {
    look: { redness: 0.35, rind: 0.8, peel: 0.5, plaque: 0.3 },
    lesions: [
      {
        kind: 'tumour',
        count: 260,
        size: [2, 8],
        clusters: 10,
        spread: 22,
        zones: { posterior: 1, lateral: 0.6, recess: 1, diaphragm: 1 },
      },
    ],
    opensTo: 0.35,
    seed: 5,
  },
  tuberculosis: {
    look: { redness: 0.8, fibrin: 0.35 },
    lesions: [
      {
        kind: 'granuloma',
        count: 1500,
        size: [0.7, 1.6],
        clusters: 40,
        spread: 26,
        zones: { posterior: 1, lateral: 0.6, recess: 1, diaphragm: 0.4 },
      },
    ],
    adhesions: [{ at: 'posterior', weight: 0.2, width: 26, seed: 3 }],
    seed: 4,
  },
  plaques: { look: { plaque: 0.95 } },
  pleuritis: { look: { redness: 0.75, fibrin: 0.25 } },
  /** A few small deposits low at the back; the rest of the pleura looks only inflamed. */
  sparse: {
    look: { redness: 0.55 },
    lesions: [
      {
        kind: 'tumour',
        count: 16,
        size: [1.6, 5],
        clusters: 2,
        spread: 13,
        zones: { recess: 1, diaphragm: 0.35 },
      },
    ],
    seed: 11,
  },
  /** Fibrin sheets hold the fluid in three pockets. */
  septated: {
    look: { redness: 0.9, fibrin: 0.95 },
    pockets: {
      septa: [
        { y: 28, tilt: -0.12, bulge: 7, seed: 1.3 },
        { y: -62, tilt: 0.2, bulge: 6, seed: 4.1 },
      ],
      ml: [500, 840, 360],
    },
    opensTo: 0.9,
    seed: 6,
  },
} satisfies Record<string, ChestState>

export type ChestId = keyof typeof chests
