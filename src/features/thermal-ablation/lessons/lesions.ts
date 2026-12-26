import { type Pose, restPose } from '@/features/therapeutic-bronchoscopy/airway/pose'
import type { Framing, SceneSpec } from '@/features/therapeutic-bronchoscopy/airway/scene'
import { type Site, sites } from '@/features/therapeutic-bronchoscopy/airway/site'
import { metalStent, web } from '@/features/therapeutic-bronchoscopy/lessons/scenes'
import type { TissueEdit } from '@/features/therapeutic-bronchoscopy/tissue/tumor'

import type { LesionId } from '../content/choose'

export interface LesionScene {
  spec: SceneSpec
  framing: Framing
  before: Pose
  /** What the right tool leaves behind. */
  after: Partial<Pose>
}
const edit = (pose: Pose): TissueEdit => ({ grow: pose.grow })
const at = (pose: Partial<Pose>): Pose => ({ ...restPose, ...pose })
const trachea: Framing = { target: [0, 36, 0], width: 84, height: 100 }
const left: Framing = { target: [14, -2, 0], width: 90, height: 88 }
const leftSite: Site = sites['left-main']

export const scenes: Record<LesionId, LesionScene> = {
  stalk: {
    spec: { site: sites.trachea, half: 14, tumor: { kind: 'polyp', half: 12, seed: 3 }, edit },
    framing: trachea,
    before: at({ grow: 0.74, cam: -32 }),
    after: { grow: 0.06, white: 0.3 },
  },
  bulk: {
    spec: { site: sites.trachea, half: 20, tumor: { kind: 'sessile', half: 17, seed: 7 }, edit },
    framing: trachea,
    before: at({ grow: 1, cam: -36, barrel: -44, blood: 0.35, angry: 0.5 }),
    after: { grow: 0.12, blood: 0, white: 0.35 },
  },
  ooze: {
    spec: {
      site: sites['right-main'],
      half: 14,
      tumor: { kind: 'sessile', half: 12, seed: 17 },
      edit,
    },
    framing: { target: [-6, 4, 0], width: 90, height: 88 },
    before: at({ grow: 0.22, cam: -28, blood: 0.8, angry: 0.7 }),
    after: { blood: 0, white: 0.6, angry: 0.2 },
  },
  web: {
    spec: web.spec,
    framing: web.framing,
    before: at({ ring: 0.62, scar: 1, cam: -34 }),
    after: { cuts: 3, ring: 0.14 },
  },
  stent: {
    spec: {
      site: leftSite,
      half: 9,
      tumor: { kind: 'sessile', half: 7, seed: 12 },
      stent: { kind: 'covered', length: 26, diameter: 12, middle: 15 },
      edit,
    },
    framing: left,
    before: at({ grow: 0.75, cam: -26, stent: 1, angry: 0.8 }),
    after: { grow: 0.05, angry: 0.3 },
  },
  outside: {
    spec: metalStent.spec,
    framing: metalStent.framing,
    before: at({ squeeze: 9, cam: -34, camLeft: 2 }),
    after: { squeeze: 1.6, stent: 1, camLeft: 0 },
  },
  oxygen: {
    spec: { site: sites.trachea, half: 20, tumor: { kind: 'polyp', half: 17, seed: 9 }, edit },
    framing: trachea,
    before: at({ grow: 1, cam: -38, oxygen: 0.6 }),
    after: { grow: 0.1, barrel: -24, oxygen: 0.35 },
  },
  artery: {
    spec: {
      site: leftSite,
      half: 14,
      tumor: { kind: 'sessile', half: 13, channel: 4.5, seed: 21 },
      stent: { kind: 'covered', length: 34, diameter: 12, middle: 0 },
      edit,
    },
    framing: left,
    before: at({ grow: 1, cam: -28, blood: 0.3, angry: 1 }),
    after: { grow: 0.15, blood: 0, stent: 1 },
  },
}
