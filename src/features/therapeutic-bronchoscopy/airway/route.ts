import type { Pose } from './pose'
import { type Site, sideOf } from './site'
import { add, cross, dot, type PathPoint, pathTo, smoothstep, unit, type Vec3 } from './space'

export type Route = (behindTip: number) => PathPoint

/** Straight down the axis of the rigid barrel, tip at 0. */
export function barrelRoute(site: Site, pose: Pose): Route {
  const path = pathTo(site.path)
  const tip = path.at(site.at + pose.barrel)
  const at = add(tip.at, tip.left, pose.barrelLeft)
  // The barrel is straight: it runs from the middle of the upper trachea to where its tip lies.
  const top: Vec3 = [pose.barrelLeft * 0.2, 118, 0]
  const along = unit(add(at, top, -1))
  const left = unit([-along[1], along[0], 0])
  const front = cross(along, left)
  return (behind) => ({ at: add(at, along, -behind), along, left, front, radius: 6 })
}

/**
 * Course of an instrument: out of the working channel (or beside the telescope in a rigid barrel),
 * then across to a point `reach` mm off the axis, toward the side of the lesion.
 */
export function toolRoute(
  site: Site,
  pose: Pose,
  {
    tip = pose.tool,
    reach = pose.reach,
    park = 0,
  }: { tip?: number; reach?: number; park?: number } = {},
): Route {
  const path = pathTo(site.path)
  const toward = sideOf(path.at(site.at), site.side + pose.aim)
  const free = Math.max(tip - pose.cam, 8)
  // Just out of the channel the tip is still beside the lens, not in front of it.
  const loose = smoothstep(1, 14, tip - pose.cam)
  const parked = (behind: number) => smoothstep(0, free, behind)
  return (behind) => {
    const place = (s: number) => {
      const p = path.at(site.at + tip - s)
      const w = 1 - (1 - parked(s)) * loose
      const side = add(p.at, p.left, (pose.camLeft + park) * w)
      return add(add(side, p.front, pose.camFront * w), toward, reach * (1 - w))
    }
    const at = place(behind)
    const p = path.at(site.at + tip - behind)
    const along = unit(add(place(behind - 1), place(behind + 1), -1))
    const left = unit(add(p.left, along, -dot(p.left, along)))
    return { at, along, left, front: cross(along, left), radius: p.radius }
  }
}

/** Camera and shaft of the bronchoscope. */
export function scopeRoute(site: Site, pose: Pose): Route {
  const path = pathTo(site.path)
  return (behind) => {
    const p = path.at(site.at + pose.cam - behind)
    return {
      ...p,
      at: add(add(p.at, p.left, pose.camLeft), p.front, pose.camFront),
    }
  }
}
