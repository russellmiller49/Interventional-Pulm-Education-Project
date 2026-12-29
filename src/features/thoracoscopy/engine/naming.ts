import type { Anatomy, Hit, Open, Zone } from './anatomy'
import { distance, type Vec3 } from './vec'

export type StructureId =
  | 'rib'
  | 'interspace'
  | 'bundle'
  | 'sympathetic'
  | 'internal-thoracic'
  | 'phrenic'
  | 'azygos'
  | 'svc'
  | 'ivc'
  | 'subclavian'
  | 'esophagus'
  | 'trachea'
  | 'spine'
  | 'heart'
  | 'hilum'
  | 'fat'
  | 'pad'
  | 'tendon'
  | 'muscle'
  | 'lung-upper'
  | 'lung-middle'
  | 'lung-lower'
  | 'fluid'
  | 'adhesion'
  | 'septum'

export interface Named {
  id: StructureId
  name: string
  zone: Zone
}

export const ZONE_NAMES: Record<Zone, string> = {
  posterior: 'Posterior chest wall',
  lateral: 'Lateral chest wall',
  anterior: 'Anterior chest wall',
  apex: 'Apex',
  recess: 'Costophrenic recess',
  diaphragm: 'Diaphragm',
  mediastinum: 'Mediastinum',
  'lung-upper': 'Upper lobe',
  'lung-middle': 'Middle lobe',
  'lung-lower': 'Lower lobe',
}

const NAMES: Record<
  Exclude<StructureId, 'rib' | 'interspace' | 'fluid' | 'adhesion' | 'septum'>,
  string
> = {
  bundle: 'Intercostal vessels',
  sympathetic: 'Sympathetic chain',
  'internal-thoracic': 'Internal thoracic vessels',
  phrenic: 'Phrenic nerve',
  azygos: 'Azygos vein',
  svc: 'Superior vena cava',
  ivc: 'Inferior vena cava',
  subclavian: 'Subclavian artery',
  esophagus: 'Esophagus',
  trachea: 'Trachea',
  spine: 'Vertebral bodies',
  heart: 'Pericardium',
  hilum: 'Lung root',
  fat: 'Mediastinal pleura',
  pad: 'Pericardial fat',
  tendon: 'Central tendon of the diaphragm',
  muscle: 'Diaphragm muscle',
  'lung-upper': 'Upper lobe',
  'lung-middle': 'Middle lobe',
  'lung-lower': 'Lower lobe',
}

const ORDINAL = ['', '1st', '2nd', '3rd', ...Array.from({ length: 9 }, (_, i) => `${i + 4}th`)]
export const ordinal = (n: number) => ORDINAL[n] ?? `${n}th`

export function nearLine(line: Vec3[], p: Vec3) {
  let best = Infinity
  for (let i = 0; i + 1 < line.length; i += 1) {
    const [a, b] = [line[i], line[i + 1]]
    const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const l2 = v[0] ** 2 + v[1] ** 2 + v[2] ** 2
    const t = Math.min(
      1,
      Math.max(
        0,
        ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1] + (p[2] - a[2]) * v[2]) / Math.max(l2, 1e-6),
      ),
    )
    best = Math.min(best, distance(p, [a[0] + v[0] * t, a[1] + v[1] * t, a[2] + v[2] * t]))
  }
  return best
}

/** Name of what lies under a point of the surface. */
/** Chest wall behind this lies within about 6 cm of the side of the spine. */
export const BARE = 0.23

export function nameAt(anatomy: Anatomy, hit: Pick<Hit, 'p' | 'part'>, open: Open): Named {
  const { data } = anatomy
  const zone = anatomy.zoneAt(hit.part, hit.p, open)
  const plain = (id: keyof typeof NAMES): Named => ({ id, name: NAMES[id], zone })
  if (hit.part === 'lung') return plain(zone as 'lung-upper')
  if (hit.part === 'diaphragm') {
    const { centre, radii } = data.dome
    const r = Math.hypot((hit.p[0] - centre[0]) / radii[0], (hit.p[2] - centre[2]) / radii[2])
    return plain(r < 0.48 ? 'tendon' : 'muscle')
  }
  if (nearLine(data.lines.phrenic, hit.p) < 4.5) return plain('phrenic')
  if (nearLine(data.lines.sympathetic, hit.p) < 3.5) return plain('sympathetic')
  if (hit.part === 'wall') {
    if (nearLine(data.lines['internal-thoracic'], hit.p) < 5.5) return plain('internal-thoracic')
    const t = anatomy.wallT(hit.p)
    // The bundle lies bare near the spine; further out the rib covers it.
    if (t < BARE && data.bundles.some((line) => nearLine(line, hit.p) < 3.6)) return plain('bundle')
    const s = anatomy.ribNumber(hit.p)
    if (anatomy.overRib(hit.p)) {
      const n = Math.max(1, Math.round(s))
      return { id: 'rib', name: `${ordinal(n)} rib`, zone }
    }
    const n = Math.min(11, Math.max(1, Math.floor(s)))
    return { id: 'interspace', name: `${ordinal(n)} interspace`, zone }
  }
  const map = data.mediastinum
  const row = map.rows[Math.round((hit.p[1] - map.y0) / map.step)]
  const letter = row?.charCodeAt(Math.round((hit.p[2] - map.z0) / map.step)) ?? 97
  return plain((map.names[letter - 97] ?? 'fat') as 'fat')
}

/** Distance from a biopsy to the vessels under the rib above it, mm. */
export function bundleGap(anatomy: Anatomy, p: Vec3) {
  return Math.min(...anatomy.data.bundles.map((line) => nearLine(line, p)))
}
