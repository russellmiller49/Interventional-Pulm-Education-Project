import { layerAt, wallLayers } from '@/features/therapeutic-bronchoscopy/tissue/thermal'

import type { ModeId } from '../engine/generator'
import type { BlockOptions } from '../engine/heatBlock'
import type { TissueKind } from '../engine/optics'
import type { Finding } from './verdicts'

/** Everything a goal may look at. */
export interface LabState extends Finding {
  /** Longest single activation, s. */
  longest: number
  /** Share of the surface that is sealed, 0 to 1. */
  sealed: number
  /** Width of the dead zone at the surface, mm. */
  width: number
  gas: number
  /** Mode in use, and whether the generator has ended an activation by itself. */
  mode?: ModeId
  stopped?: boolean
}

export interface Goal {
  id: string
  title: string
  text: string
  tissue: BlockOptions
  kind: TissueKind
  met: (state: LabState) => boolean
  /** Lost for good on this piece of tissue, in the learner's words. */
  lost?: (state: LabState) => string | null
  done: string | ((state: LabState) => string)
}
/** Dead tissue ends above the cartilage. */
export const wallSafe = ({ depth, tumor }: Pick<Finding, 'depth' | 'tumor'>) =>
  depth <= tumor + wallLayers.cartilage
const wallLost = (state: LabState) =>
  wallSafe(state)
    ? null
    : layerAt(state.depth - 0.05, state.tumor) === 'cartilage'
      ? 'The cartilage is burned. Take new tissue and try again.'
      : 'The whole wall is dead here. Take new tissue and try again.'

export const laserGoals: Goal[] = [
  {
    id: 'bulk',
    title: 'Coagulate a bulky tumor',
    text: '4 mm deep, with no crater, no char and no pop.',
    tissue: { tumor: 8 },
    kind: 'pale',
    met: ({ depth, crater, char, popped }) => depth >= 4 && crater < 0.3 && char < 0.3 && !popped,
    lost: ({ crater, char, popped }) =>
      popped
        ? 'It popped. Move the beam sooner, on new tissue.'
        : crater >= 0.3 || char >= 0.3
          ? 'The surface is black or gone, and it now stops the light. Take new tissue and lower the power density.'
          : null,
    done: 'The light went deep because water, blood and char left it alone. Now this tumor can be cored out with little bleeding.',
  },
  {
    id: 'thin',
    title: 'Take off thin granulation',
    text: 'Vaporize 1 mm, and keep the cartilage alive.',
    tissue: { tumor: 1.5 },
    kind: 'mucosa',
    met: (state) => state.crater >= 1 && wallSafe(state),
    lost: wallLost,
    done: 'Water stopped the beam at the surface, so tissue left as steam and little heat went below.',
  },
  {
    id: 'bleed',
    title: 'Treat a tumor under blood',
    text: '2 mm deep, without char.',
    tissue: { tumor: 5, film: 0.35 },
    kind: 'vascular',
    met: ({ depth, char }) => depth >= 2 && char < 0.3,
    lost: ({ char }) =>
      char >= 0.3
        ? 'Blood took the beam and burned to a black crust. Take new tissue, and clear it before you fire.'
        : null,
    done: 'Rinse and suction first, then fire. Light enters tissue only where no blood lies on it.',
  },
  {
    id: 'pop',
    title: 'Make it pop',
    text: 'On purpose, once, to learn how long it takes.',
    tissue: { tumor: 8 },
    kind: 'pale',
    met: ({ popped }) => popped,
    done: 'You just heard what must never happen in a patient. Note the seconds, and stay far below them.',
  },
]

export const currentGoals: Goal[] = [
  {
    id: 'vessel',
    title: 'Close a vessel',
    text: 'White, at least 1 mm deep, and not black.',
    tissue: { tumor: 1 },
    kind: 'mucosa',
    met: (state) => state.depth >= 1 && state.char < 0.3 && state.crater < 0.3 && wallSafe(state),
    lost: (state) =>
      state.char >= 0.3
        ? 'The surface is black, and the probe will stick to it. Take new tissue.'
        : wallLost(state),
    done: ({ mode }) =>
      mode === 'softCOAG'
        ? 'Below 200 volts there are no sparks. The tissue dried slowly, right through, and let go of the probe.'
        : 'Closed, and just in time: this output sparks, and black follows within a second or two. Try the same with softCOAG and compare.',
  },
  {
    id: 'cut',
    title: 'Cut a scar',
    text: '2 mm deep and 5 mm long, with less than 0.8 mm of dead tissue beside the cut.',
    tissue: { tumor: 3 },
    kind: 'pale',
    met: ({ crater, depth, width }) => crater >= 2 && depth - crater < 0.8 && width >= 5,
    lost: ({ crater, depth }) =>
      crater < 2 && depth - crater >= 1.2
        ? 'The edge is already thicker than that. Take new tissue and a cutting output.'
        : null,
    done: 'A continuous wave above 200 volts, a thin wire and a moving hand. Any of the three missing would have cooked the edge.',
  },
  {
    id: 'ooze',
    title: 'Dry an oozing surface',
    text: 'Seal 80% of it, with the cartilage alive and no gas in the wall.',
    tissue: { tumor: 1.8, film: 0.7 },
    kind: 'vascular',
    met: (state) => state.sealed >= 0.8 && state.gas === 0 && wallSafe(state),
    lost: (state) =>
      state.gas > 0 ? 'Argon is in the wall. Take new tissue and stay off it.' : wallLost(state),
    done: 'The spark went to the wet spots by itself. You supplied the distance and the movement.',
  },
  {
    id: 'stop',
    title: 'Let the generator stop you',
    text: 'Soft coagulation until the tissue is dry and the output ends by itself.',
    tissue: { tumor: 2 },
    kind: 'mucosa',
    met: ({ stopped, mode }) => Boolean(stopped) && mode === 'softCOAG',
    done: 'Dry tissue conducts badly. The generator saw the current fall and ended the output. Your eye is still the better judge.',
  },
]
