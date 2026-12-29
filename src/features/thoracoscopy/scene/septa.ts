import { BufferAttribute, BufferGeometry } from 'three'

import { septumSheet } from '../engine/pockets'
import type { Session } from '../engine/session'
import { add, distance, type Vec3 } from '../engine/vec'

/** How far the fibrin spreads over the pleura where a septum joins it, mm. */
const SKIRT = [0, 2.5, 5.5, 9, 13]

/**
 * One septum as a mesh. `uv` runs in mm along the sheet and around it; red in `color` falls to 0
 * where the sheet thins out over the pleura, and green
 * runs from the lung to the wall. `keep` leaves out the parts that have gone.
 */
export function septumGeometry(session: Session, k: number, keep?: (p: Vec3) => boolean) {
  const { pockets, anatomy, open } = session
  const rows = pockets ? septumSheet(anatomy, pockets.septa[k], open) : []
  const position: number[] = []
  const uv: number[] = []
  const color: number[] = []
  const index: number[] = []
  /** Joins equal rows of points into a strip. */
  const strip = (
    lines: Vec3[][],
    along: (i: number, j: number) => number,
    solid: (j: number) => number,
    across: (j: number) => number,
  ) => {
    const first = position.length / 3
    const wide = lines[0]?.length ?? 0
    lines.forEach((line, i) =>
      line.forEach((p, j) => {
        position.push(...p)
        uv.push(along(i, j), (i / Math.max(lines.length - 1, 1)) * 440)
        color.push(solid(j), across(j), 1, 1)
        if (i + 1 >= lines.length || j + 1 >= wide || (keep && !keep(p))) return
        const at = first + i * wide + j
        index.push(at, at + 1, at + wide, at + 1, at + wide + 1, at + wide)
      }),
    )
  }
  const length = rows.map((line) => distance(line[0], line.at(-1)!))
  strip(
    rows,
    (i, j) => (length[i] * j) / (rows[i].length - 1),
    () => 1,
    (j) => j / (rows[0].length - 1),
  )
  if (!keep)
    for (const side of [1, -1])
      strip(
        rows.map((line) =>
          SKIRT.map((mm) => {
            const p = anatomy.onWall(add(line.at(-1)!, [0, side, 0], mm))
            return add(p, anatomy.inward(p), 1.1 * (1 - mm / 13) + 0.35)
          }),
        ),
        (i, j) => length[i] + SKIRT[j],
        (j) => 1 - j / (SKIRT.length - 1),
        () => 1,
      )
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(color), 4))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}
