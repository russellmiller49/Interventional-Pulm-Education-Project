import {
  clamp,
  LUMEN_BACK,
  LUMEN_FRONT,
  LUMEN_HALF_WIDTH,
  RING_HALF_HEIGHT,
  RING_PITCH,
  ringY,
  skinZ,
  type Vec3,
} from './space'

/** What the learner sets with the four needle controls, in millimetres and degrees. */
export interface NeedleSetup {
  /** Height of the skin puncture (y) and its distance to the patient's left of the midline (x). */
  entry: number
  side: number
  /** Tilt toward the feet, and toward the patient's left. */
  tilt: number
  lean: number
  /** Distance from the skin to the tip. */
  depth: number
  /** Height of the endotracheal tube tip. */
  ettTip: number
}

export type TipPlace = 'tissue' | 'lumen' | 'back-wall' | 'esophagus' | 'beside'
export type Gap =
  | { kind: 'space'; ring: number }
  | { kind: 'ring'; ring: number }
  | { kind: 'cricoid' }
  | { kind: 'membrane' }

export interface NeedlePass {
  skin: Vec3
  direction: Vec3
  tip: Vec3
  /** Depth at which the line meets the front wall of the lumen; undefined if it misses. */
  wallDepth?: number
  /** Where it crosses the wall. */
  crossing?: Vec3
  gap?: Gap
  /** Clock face on the bronchoscope, 12 = front; between -6 and 6 hours from 12. */
  hours?: number
  place: TipPlace
  /** The endotracheal tube or its cuff lies across the puncture level. */
  hitsTube: boolean
}

const RAD = Math.PI / 180

/** Cross-section of the lumen: rounded in front, flat behind. */
export function inLumen(x: number, z: number) {
  const wide = x / LUMEN_HALF_WIDTH
  if (z >= 0) return wide ** 2 + (z / LUMEN_FRONT) ** 2 < 1
  return z > -LUMEN_BACK && wide ** 2 + (z / (LUMEN_BACK * 1.5)) ** 2 < 1
}

export function gapAt(y: number): Gap {
  if (y > 6.4) return { kind: 'membrane' }
  if (y > ringY(1) + RING_HALF_HEIGHT) return { kind: 'cricoid' }
  const ring = Math.max(1, Math.round((ringY(1) - y) / RING_PITCH) + 1)
  if (Math.abs(y - ringY(ring)) < RING_HALF_HEIGHT) return { kind: 'ring', ring }
  return { kind: 'space', ring: y > ringY(ring) ? ring - 1 : ring }
}

/** Front view is a mirror of the clock on the screen: the patient's left is on the image left. */
export const clockHours = (x: number, z: number) => Math.atan2(-x, z) / (30 * RAD)

export function clockLabel(hours: number) {
  const half = Math.round(hours * 2) / 2
  const hour = Math.floor(half)
  const face = ((hour + 11) % 12) + 1
  return half === hour ? `${face} o'clock` : `half past ${face}`
}

export function needlePass(setup: NeedleSetup): NeedlePass {
  const skin: Vec3 = [setup.side, setup.entry, skinZ(setup.entry)]
  const down = setup.tilt * RAD
  const across = setup.lean * RAD
  const direction: Vec3 = [
    Math.sin(across) * Math.cos(down),
    -Math.sin(down),
    -Math.cos(across) * Math.cos(down),
  ]
  const at = (l: number): Vec3 => [
    skin[0] + direction[0] * l,
    skin[1] + direction[1] * l,
    skin[2] + direction[2] * l,
  ]
  let wallDepth: number | undefined
  for (let l = 0; l < 70; l += 0.1) {
    const [x, , z] = at(l)
    if (inLumen(x, z)) {
      wallDepth = l
      break
    }
    if (z < -LUMEN_BACK) break
  }
  const tip = at(setup.depth)
  const crossing = wallDepth === undefined ? undefined : at(wallDepth)
  let place: TipPlace = 'tissue'
  if (tip[2] < -LUMEN_BACK) place = tip[2] < -LUMEN_BACK - 2.4 ? 'esophagus' : 'back-wall'
  else if (wallDepth === undefined) place = tip[2] < LUMEN_FRONT - 2 ? 'beside' : 'tissue'
  else if (setup.depth >= wallDepth) place = 'lumen'
  if (wallDepth === undefined && place !== 'tissue') place = 'beside'
  return {
    skin,
    direction,
    tip,
    wallDepth,
    crossing,
    gap: crossing && gapAt(crossing[1]),
    hours: crossing && clockHours(crossing[0], crossing[2]),
    place,
    hitsTube: Boolean(
      crossing &&
      wallDepth !== undefined &&
      setup.depth > wallDepth + 1 &&
      setup.ettTip < crossing[1] + 1.5,
    ),
  }
}

/** Dent in the front wall while the tip pushes on it, mm. */
export function tenting(setup: NeedleSetup, pass = needlePass(setup)) {
  if (pass.wallDepth === undefined) return 0
  const past = setup.depth - pass.wallDepth
  return past > 2.4 || past < -6 ? 0 : 3.6 * clamp((past + 6) / 6)
}

export interface Finding {
  ok: boolean
  title: string
  text: string
}

const spaceName = (ring: number) => `between rings ${ring} and ${ring + 1}`

/** Marks a pass on the things that decide whether a wire may follow it. */
export function judge(setup: NeedleSetup): Finding[] {
  const pass = needlePass(setup)
  const findings: Finding[] = []
  if (!pass.gap || pass.hours === undefined) {
    return [
      {
        ok: false,
        title: 'Path',
        text: `This line passes to the patient's ${setup.side + setup.lean > 0 ? 'left' : 'right'} of the trachea, toward the carotid. No air will ever come back. Take the needle out and find the midline again.`,
      },
    ]
  }
  const { gap, hours } = pass
  const right = gap.kind === 'space' && (gap.ring === 1 || gap.ring === 2)
  findings.push({
    ok: right,
    title: 'Level',
    text:
      gap.kind === 'membrane'
        ? 'Through the cricothyroid membrane, above the cricoid. That is an emergency airway site, not a tracheostomy.'
        : gap.kind === 'cricoid'
          ? 'Against the cricoid. A tube here risks subglottic stenosis.'
          : gap.kind === 'ring'
            ? `Through ring ${gap.ring} itself. The dilator would break it. Move half a ring up or down.`
            : right
              ? `Clean, ${spaceName(gap.ring)}${gap.ring === 2 ? ', the preferred level' : ', the usual alternative'}.`
              : `Between rings ${gap.ring} and ${gap.ring + 1}: too low. The trachea is deeper here and the innominate artery is closer.`,
  })
  findings.push({
    ok: Math.abs(hours) <= 1.02,
    title: 'Midline',
    text:
      Math.abs(hours) <= 1.02
        ? `Enters at ${clockLabel(hours)}, inside the 11 to 1 o'clock window.`
        : `Enters at ${clockLabel(hours)}, toward the patient's ${hours < 0 ? 'left' : 'right'}. The tube would lean on the side wall and split rings. Take it out and start again.`,
  })
  findings.push({
    ok: !pass.hitsTube && setup.ettTip > (pass.crossing?.[1] ?? 0) + 1.5,
    title: 'Endotracheal tube',
    text:
      setup.ettTip > (pass.crossing?.[1] ?? 0) + 1.5
        ? 'Its tip is above the puncture.'
        : 'It is still at the puncture level, so the needle meets the tube or its cuff. Pull it back under vision first.',
  })
  const overshoot = pass.place === 'back-wall' || pass.place === 'esophagus'
  findings.push({
    ok: pass.place === 'lumen',
    title: 'Depth',
    text:
      pass.place === 'lumen'
        ? 'The tip is free in the lumen.'
        : overshoot
          ? pass.place === 'esophagus'
            ? 'The tip has crossed the back wall into the esophagus.'
            : 'The tip is in the back wall. Stop at the first bubbles.'
          : 'The tip has not reached the lumen yet. Keep aspirating and advance.',
  })
  findings.push({
    ok: setup.tilt >= 5 && setup.tilt <= 45,
    title: 'Angle',
    text:
      setup.tilt < 5
        ? 'Pointing straight back or toward the head. The wire may run up into the larynx, and the tip aims at the back wall.'
        : setup.tilt > 45
          ? 'So flat that it runs a long way under the skin and crosses the wall lower than planned.'
          : 'Tilted toward the feet, so the wire will run to the carina.',
  })
  return findings
}
