export type LaserId = 'ktp' | 'd980' | 'ndyag' | 'ndyap' | 'd1470' | 'thulium' | 'hoyag' | 'co2'
export interface Laser {
  id: LaserId
  name: string
  nm: number
  /** Working beam as drawn. Only KTP can be seen. */
  tint: string
  visible: boolean
  /** Usual power, and the range of the control, W. */
  usual: string
  power: number
  /** Depth of coagulation in textbooks. */
  depth: string
  use: string
  /** Part of the eye at risk. */
  eye: 'retina' | 'cornea'
}
export const lasers: readonly Laser[] = [
  {
    id: 'ktp',
    name: 'KTP',
    nm: 532,
    tint: '#46ff6a',
    visible: true,
    usual: '15 to 35 W',
    power: 20,
    depth: 'under 1 mm',
    use: 'Vascular lesions on the surface',
    eye: 'retina',
  },
  {
    id: 'd980',
    name: 'Diode 980',
    nm: 980,
    tint: '#ff6b4a',
    visible: false,
    usual: 'about 20 W',
    power: 20,
    depth: '2 to 4 mm',
    use: 'Coagulation and cutting',
    eye: 'retina',
  },
  {
    id: 'ndyag',
    name: 'Nd:YAG',
    nm: 1064,
    tint: '#ff5a3c',
    visible: false,
    usual: '20 to 40 W',
    power: 30,
    depth: '5 to 15 mm',
    use: 'Deep coagulation of a bulky tumor before coring',
    eye: 'retina',
  },
  {
    id: 'ndyap',
    name: 'Nd:YAP',
    nm: 1340,
    tint: '#ff7d3c',
    visible: false,
    usual: 'about 20 W',
    power: 20,
    depth: '3 to 10 mm',
    use: 'Coagulation of a bleeding tumor',
    eye: 'retina',
  },
  {
    id: 'd1470',
    name: 'Diode 1470',
    nm: 1470,
    tint: '#ff9b5a',
    visible: false,
    usual: 'about 10 W',
    power: 10,
    depth: '2 to 3 mm',
    use: 'Shallow ablation and cutting',
    eye: 'cornea',
  },
  {
    id: 'thulium',
    name: 'Thulium',
    nm: 1940,
    tint: '#ffb46b',
    visible: false,
    usual: '5 to 20 W',
    power: 10,
    depth: 'a fraction of a mm',
    use: 'Granulation and thin tumor',
    eye: 'cornea',
  },
  {
    id: 'hoyag',
    name: 'Ho:YAG',
    nm: 2100,
    tint: '#ffc27d',
    visible: false,
    usual: 'about 10 W',
    power: 10,
    depth: 'under 1 mm',
    use: 'Webs and granulation, in pulses',
    eye: 'cornea',
  },
  {
    id: 'co2',
    name: 'CO₂',
    nm: 10600,
    tint: '#ffd9a0',
    visible: false,
    usual: '4 to 8 W',
    power: 6,
    depth: 'under 1 mm',
    use: 'Precise cutting. It seals vessels poorly',
    eye: 'cornea',
  },
]
export const laserOf = (id: LaserId) => lasers.find((laser) => laser.id === id) as Laser
