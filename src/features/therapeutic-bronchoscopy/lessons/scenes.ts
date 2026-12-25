import type { Pose } from '../airway/pose'
import { HIDDEN } from '../airway/pose'
import { barrelRoute } from '../airway/route'
import { sites, sideOf, type Site } from '../airway/site'
import { add, clamp, pathTo, type Vec3 } from '../airway/space'
import type { Framing, SceneSpec } from '../airway/Stage'
import { BARREL_BORE } from '../airway/sizes'
import type { Ball, TissueEdit } from '../tissue/tumor'

/** The cylinder a barrel cuts, seen from the middle of the lesion. */
export function coreOf(site: Site, depth: number) {
  const { at, along } = barrelRoute(site, { barrel: 0, barrelLeft: 0 } as Pose)(0)
  return { from: at, along, radius: BARREL_BORE, depth }
}

/** Points on the wall under a lesion, mm along from its middle and degrees from its side. */
export function wallPoint(site: Site, along: number, turn = 0, inward = 2): Vec3 {
  const frame = pathTo(site.path).at(site.at + along)
  return add(frame.at, sideOf(frame, site.side + turn), frame.radius - inward)
}

/** Bites taken in order; a fraction is a bite being closed. */
export const bitesOf = (at: Vec3[], taken: number, radius = 3.6): Ball[] =>
  at.map((p, i) => ({ at: p, radius: radius * clamp((taken - i - 0.6) * 2.5) }))

const trachea = sites.trachea
const trims = [wallPoint(trachea, -8), wallPoint(trachea, 0), wallPoint(trachea, 8)]

export const coring: { spec: SceneSpec; framing: Framing } = {
  spec: {
    site: trachea,
    half: 20,
    tumor: { kind: 'polyp', half: 17, seed: 7 },
    tool: 'forceps',
    toolSize: 1.7,
    edit: (pose): TissueEdit => ({
      grow: pose.grow,
      core: pose.core > HIDDEN + 20 ? coreOf(trachea, pose.core) : undefined,
      removed: pose.bites > 0 ? bitesOf(trims, pose.bites, 5) : undefined,
    }),
  },
  framing: { target: [0, 34, 0], width: 96, height: 118 },
}

export const web: { spec: SceneSpec; framing: Framing } = {
  spec: { site: { ...sites.trachea, id: 'trachea-front', side: 0 }, half: 9, tool: 'cautery' },
  framing: { target: [0, 40, 0], width: 84, height: 88 },
}

export const complexScar: { spec: SceneSpec; framing: Framing } = {
  spec: { site: { ...sites.trachea, id: 'trachea-front', side: 0 }, half: 24 },
  framing: web.framing,
}

/** Subcarinal mass pressing on the left main bronchus. */
export const leftMain: Site = { ...sites['left-main'], id: 'left-main-low', side: -90 }

export const metalStent: { spec: SceneSpec; framing: Framing } = {
  spec: {
    site: leftMain,
    half: 17,
    tumor: { kind: 'extrinsic', half: 13, seed: 31 },
    stent: { kind: 'covered', length: 36, diameter: 12, middle: 1 },
  },
  framing: { target: [14, 2, 0], width: 96, height: 92 },
}

export const siliconeStent: { spec: SceneSpec; framing: Framing } = {
  spec: {
    site: sites.trachea,
    half: 24,
    tumor: { kind: 'extrinsic', half: 18, seed: 12 },
    tool: 'forceps',
    toolSize: 1.7,
    stent: { kind: 'silicone', length: 50, diameter: 16 },
  },
  framing: { target: [0, 38, 0], width: 96, height: 108 },
}
