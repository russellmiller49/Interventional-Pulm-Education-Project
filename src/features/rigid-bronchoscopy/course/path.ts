/** Landmarks in the order they appear, each with the barrel where it is seen best. */
export interface Landmark {
  id: string
  name: string
  text: string
  pose: { depth: number; angle: number; epiglottis: number; roll: number }
}

export const landmarks: Landmark[] = [
  {
    id: 'uvula',
    name: 'Uvula',
    text: 'Hangs into the lower half of the picture. It proves the midline.',
    pose: { depth: 57, angle: 33, epiglottis: -1, roll: 0 },
  },
  {
    id: 'epiglottis',
    name: 'Epiglottis',
    text: 'A pale curved edge at the top. The lip goes beneath it.',
    pose: { depth: 84, angle: 10, epiglottis: -1, roll: 0 },
  },
  {
    id: 'arytenoids',
    name: 'Arytenoids',
    text: 'Two mounds at the bottom, behind the cords. They are what the lip catches when it has not been turned.',
    pose: { depth: 100, angle: 4.5, epiglottis: 1, roll: 0 },
  },
  {
    id: 'cords',
    name: 'Vocal cords',
    text: 'Two white bands that meet at 12 o’clock. The opening is a slit from front to back.',
    pose: { depth: 118, angle: 1.3, epiglottis: 1, roll: 0 },
  },
  {
    id: 'trachea',
    name: 'Trachea',
    text: 'Rings in front and at the sides, a flat muscular wall behind. The rings tell you which way is front.',
    pose: { depth: 176, angle: 1.3, epiglottis: 1, roll: 180 },
  },
  {
    id: 'carina',
    name: 'Carina',
    text: 'A sharp ridge from front to back. In adults it lies about 26 cm from the upper teeth (20.5–29 cm), measured by endoscope.',
    pose: { depth: 236, angle: 1.3, epiglottis: 1, roll: 180 },
  },
]
