import { absorption, scattering, type TissueKind, tissues } from './optics'

/** Refraction of tissue: light that leaves at a shallow angle is turned back at the surface. */
const N = 1.4

/** One photon: corners of its path as [across, depth] in mm, and how it ended. */
export interface Photon {
  path: [number, number][]
  end: 'absorbed' | 'returned' | 'deep'
}
export interface Flight {
  photons: Photon[]
  /** Share of the light that comes back out. */
  returned: number
  /** Depths above which half, and nine tenths, of the light that stays is taken up, mm. */
  half: number
  most: number
}

/** Same numbers every time, so that a picture can be compared with the last one. */
function random(seed: number) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Sends photons into tissue one by one: each flies, turns or is absorbed by chance. */
export function fly(nm: number, kind: TissueKind, count = 5000, radius = 0.8): Flight {
  const next = random(11)
  const a = absorption(nm, tissues[kind].blood) / 10
  const s = scattering(nm) / 10
  const photons: Photon[] = []
  const depths: number[] = []
  let returned = 0
  for (let n = 0; n < count; n += 1) {
    const at = [radius * Math.sqrt(-0.5 * Math.log(1 - next())), 0, 0]
    const angle = 2 * Math.PI * next()
    at[1] = at[0] * Math.sin(angle)
    at[0] *= Math.cos(angle)
    let way = [0, 0, 1]
    const path: [number, number][] = [[at[0], 0]]
    let end: Photon['end'] = 'deep'
    for (let step = 0; step < 4000; step += 1) {
      let left = -Math.log(1 - next()) / (a + s)
      if (way[2] < 0 && at[2] + way[2] * left < 0) {
        const up = -at[2] / way[2]
        for (let i = 0; i < 3; i += 1) at[i] += way[i] * up
        path.push([at[0], 0])
        const sine = N * Math.sqrt(1 - way[2] ** 2)
        // Schlick's estimate of the share that is reflected at the surface.
        const cosine = Math.sqrt(Math.max(0, 1 - sine * sine))
        const mirror = sine >= 1 ? 1 : 0.028 + 0.972 * (1 - cosine) ** 5
        if (next() > mirror) {
          end = 'returned'
          break
        }
        way = [way[0], way[1], -way[2]]
        left -= up
      }
      for (let i = 0; i < 3; i += 1) at[i] += way[i] * left
      path.push([at[0], at[2]])
      if (at[2] > 40) break
      if (next() < a / (a + s)) {
        end = 'absorbed'
        break
      }
      const z = 2 * next() - 1
      const turn = 2 * Math.PI * next()
      const flat = Math.sqrt(1 - z * z)
      way = [flat * Math.cos(turn), flat * Math.sin(turn), z]
    }
    if (end === 'returned') returned += 1
    else depths.push(at[2])
    photons.push({ path, end })
  }
  depths.sort((p, q) => p - q)
  const part = (share: number) => depths[Math.floor(share * (depths.length - 1))] ?? 0
  return { photons, returned: returned / count, half: part(0.5), most: part(0.9) }
}
