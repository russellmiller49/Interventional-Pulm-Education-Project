import { KEPT, type Light, OPENS } from './heatBlock'
import { spectrum } from './spectrum'

/** Value of a curve at a wavelength, straight between points on log axes. */
function read(nm: number, column: 1 | 2) {
  const known = spectrum.filter((row) => row[column] !== null)
  const last = known.length - 1
  const at = known.findIndex((row) => row[0] >= nm)
  const pick = (i: number) => known[i][column] as number
  if (at === 0) return pick(0)
  if (at < 0) return pick(last)
  const [a, b] = [known[at - 1], known[at]]
  const t = Math.log(nm / a[0]) / Math.log(b[0] / a[0])
  return Math.exp(Math.log(pick(at - 1)) * (1 - t) + Math.log(pick(at)) * t)
}
/** Where the measured curve for blood ends, nm. Water stands in for it above. */
export const BLOOD_END = 1940
export const water = (nm: number) => read(nm, 1)
export const blood = (nm: number) => (nm > BLOOD_END ? 0.8 * water(nm) : read(nm, 2))
/** Reduced scattering of soft tissue, per cm (Jacques 2013). */
export const scattering = (nm: number) => 18.9 * (nm / 500) ** -1.286

export type TissueKind = 'pale' | 'mucosa' | 'vascular'
export const tissues: Record<TissueKind, { label: string; blood: number }> = {
  pale: { label: 'Pale', blood: 0.01 },
  mucosa: { label: 'Pink', blood: 0.05 },
  vascular: { label: 'Vascular', blood: 0.1 },
}
/** Absorption of tissue that is 80% water, per cm. */
export const absorption = (nm: number, share: number) => 0.8 * water(nm) + share * blood(nm)

/** Depth over which light falls to 37% once it has spread, mm. */
export function reach(nm: number, share: number) {
  const a = absorption(nm, share)
  return 10 / Math.sqrt(3 * a * (a + scattering(nm)))
}
/** Share of the light that tissue sends back (Flock 1989, tissue in air). */
export function reflected(nm: number, share: number) {
  const a = absorption(nm, share)
  const s = scattering(nm)
  const albedo = s / (a + s)
  const k = 3.25
  return albedo / (1 + 2 * k * (1 - albedo) + (1 + (2 * k) / 3) * Math.sqrt(3 * (1 - albedo)))
}

/** Radius of the beam of a bare 0.6 mm fiber, mm. It opens by 5.5° on each side. */
export const spotRadius = (gap: number) => 0.3 + gap * OPENS
/** Power density, W per cm². */
export const density = (power: number, gap: number) =>
  (power / (Math.PI * spotRadius(gap) ** 2)) * 100

/** What a beam does to the bench. */
export function lightOf(nm: number, power: number, gap: number, kind: TissueKind): Light {
  const share = tissues[kind].blood
  const a = absorption(nm, share)
  const s = scattering(nm)
  return {
    kind: 'light',
    power,
    spot: spotRadius(gap),
    enters: KEPT * (1 - reflected(nm, share)),
    reach: reach(nm, share),
    bloodReach: 10 / Math.sqrt(3 * blood(nm) * (blood(nm) + s)),
    // Light that scatters more than it is absorbed also spreads sideways.
    scatter: 0.42 * (s / (a + s)) ** 2,
  }
}
