import {
  add,
  type BranchId,
  dot,
  type PathId,
  type PathPoint,
  pathTo,
  smoothstep,
  type Vec3,
} from './space'

/** Where a lesion sits. Everything in a scene is placed in mm along the airway from its middle. */
export interface Site {
  id: string
  /** The route the bronchoscope takes to it. */
  path: PathId
  /** Middle of the lesion along that route, mm from the top of the drawn trachea. */
  at: number
  /** Side of the wall it grows from: 0 front, 90 patient's left, 180 back, -90 right. */
  side: number
  /** Branches near enough to matter when its shape is worked out. */
  near: BranchId[]
}

const at = (path: PathId, p: Vec3) => pathTo(path).nearest(p)

export const sites = {
  trachea: {
    id: 'trachea',
    path: 'right-lower',
    at: at('right-lower', [0, 42, 0]),
    side: -90,
    near: ['trachea'],
  },
  'right-main': {
    id: 'right-main',
    path: 'right-lower',
    at: at('right-lower', [-10, -7, 0]),
    side: 100,
    near: ['trachea', 'right-main', 'left-main', 'right-upper', 'intermedius'],
  },
  intermedius: {
    id: 'intermedius',
    path: 'right-lower',
    at: at('right-lower', [-20, -27, 0]),
    side: -90,
    near: ['right-main', 'intermedius', 'right-upper', 'middle'],
  },
  'left-main': {
    id: 'left-main',
    path: 'left-lower',
    at: at('left-lower', [18, -14, 0]),
    side: 90,
    near: ['trachea', 'left-main', 'right-main'],
  },
} satisfies Record<string, Site>
export type SiteId = keyof typeof sites

/** Direction from the middle of the lumen toward an angle on the wall (0 front, 90 left). */
export function sideOf(frame: PathPoint, degrees: number): Vec3 {
  const a = (degrees * Math.PI) / 180
  return add(
    frame.front.map((v) => v * Math.cos(a)) as Vec3,
    frame.left.map((v) => v * Math.sin(a)) as Vec3,
  )
}

/** How the wall is narrowed or stretched around a lesion. */
export interface Narrowing {
  center: Vec3
  axis: Vec3
  side: Vec3
  radius: number
  /** Half of the length affected, mm. */
  half: number
  /** Wall pushed in from one side, mm. */
  squeeze: number
  /** Fraction of the radius lost all round; negative stretches. */
  ring: number
}

export function narrowingAt(site: Site, half: number, squeeze = 0, ring = 0): Narrowing {
  const frame = pathTo(site.path).at(site.at)
  return {
    center: frame.at,
    axis: frame.along,
    side: sideOf(frame, site.side),
    radius: frame.radius,
    half,
    squeeze,
    ring,
  }
}

/** Moves a point of the resting airway to where the narrowed airway has it. Mirrors NARROW_GLSL. */
export function narrow(p: Vec3, n: Narrowing): Vec3 {
  const q = add(p, n.center, -1)
  const s = dot(q, n.axis)
  const radial = add(q, n.axis, -s)
  const rho = Math.hypot(...radial)
  const window = 1 - smoothstep(0.25 * n.half, n.half, Math.abs(s))
  if (window <= 0) return p
  const out = Math.exp(-Math.max(rho - n.radius, 0) / 9)
  const facing = dot(radial, n.side) / Math.max(rho, n.radius * 0.6)
  const pushed = add(p, n.side, -n.squeeze * window * out * smoothstep(-0.55, 0.85, facing))
  const shrink = (n.ring * window * out * Math.min(rho, n.radius)) / Math.max(rho, 1e-3)
  return add(pushed, radial, -shrink)
}

export const NARROW_GLSL = /* glsl */ `
uniform vec3 uCenter;
uniform vec3 uAxis;
uniform vec3 uSide;
uniform vec4 uNarrow; // radius, half length, squeeze (mm), ring (fraction)
vec3 narrowAirway(vec3 p) {
  vec3 q = p - uCenter;
  float s = dot(q, uAxis);
  vec3 radial = q - uAxis * s;
  float rho = length(radial);
  float window = 1.0 - smoothstep(0.25 * uNarrow.y, uNarrow.y, abs(s));
  if (window <= 0.0) return p;
  float outer = exp(-max(rho - uNarrow.x, 0.0) / 9.0);
  float facing = dot(radial, uSide) / max(rho, uNarrow.x * 0.6);
  p -= uSide * (uNarrow.z * window * outer * smoothstep(-0.55, 0.85, facing));
  p -= radial * (uNarrow.w * window * outer * min(rho, uNarrow.x) / max(rho, 0.001));
  return p;
}
`
