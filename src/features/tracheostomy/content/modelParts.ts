export type TracheostomyPartId =
  | 'whole'
  | 'outer-cannula'
  | 'inner-cannula'
  | 'cuff'
  | 'flange'
  | 'connector'
  | 'obturator'
  | 'pilot-balloon'

export type TracheostomySetupMode = 'in-use' | 'insertion'

export interface TracheostomyPartDefinition {
  id: TracheostomyPartId
  label: string
  shortLabel: string
  description: string
  safety?: string
}

export const tracheostomyModelParts: readonly TracheostomyPartDefinition[] = [
  {
    id: 'whole',
    label: 'Tube in place',
    shortLabel: 'Whole tube',
    description:
      'The connector and flange stay outside. The shaft bends down the trachea and the cuff lies several rings below the stoma. Click a part, or take it apart.',
  },
  {
    id: 'outer-cannula',
    label: 'Outer cannula',
    shortLabel: 'Outer cannula',
    description:
      'It holds the tract open. Its outer diameter has to fit the trachea, its length has to reach past the front wall, and its curve decides where the tip points.',
    safety: 'Too short: the tip sits in front of the trachea or against its back wall.',
  },
  {
    id: 'inner-cannula',
    label: 'Inner cannula',
    shortLabel: 'Inner cannula',
    description:
      'A liner that catches secretions and comes out in seconds. It narrows the lumen by 1 to 2 mm, which adds resistance.',
    safety: 'Patient in distress: this comes out before anything else in the tube is touched.',
  },
  {
    id: 'cuff',
    label: 'Cuff',
    shortLabel: 'Cuff',
    description:
      'It seals the trachea so that a ventilator breath goes to the lungs. Deflated, it lets air pass up to the larynx.',
    safety:
      'Secretions still seep past an inflated cuff. A speaking valve on an inflated cuff lets the patient breathe in and not out.',
  },
  {
    id: 'flange',
    label: 'Flange',
    shortLabel: 'Flange',
    description:
      'It rests on the skin and takes the ties. Read it first: brand, size, inner and outer diameter are printed here.',
    safety: 'One finger should fit under the ties. A loose flange is how a tube comes out.',
  },
  {
    id: 'connector',
    label: '15 mm connector',
    shortLabel: 'Connector',
    description:
      'It takes a circuit, a bag, a filter or a speaking valve. On some tubes it belongs to the inner cannula, so with the cannula out there is nothing to connect a bag to.',
    safety: 'Keep a spare inner cannula at the bedside for exactly that reason.',
  },
  {
    id: 'obturator',
    label: 'Obturator',
    shortLabel: 'Obturator',
    description:
      'A solid rod with a rounded tip that guides the tube in without scraping the wall. It comes out the moment the tube is seated.',
    safety: 'With the obturator in, the tube is closed: no gas passes.',
  },
  {
    id: 'pilot-balloon',
    label: 'Pilot balloon and valve',
    shortLabel: 'Pilot balloon',
    description:
      'A thin channel runs from this valve down the wall of the tube to the cuff. Syringe and manometer connect here.',
    safety: 'A firm balloon says only that there is some air. Measure the pressure.',
  },
]

export const tracheostomyPartColors: Record<TracheostomyPartId, string> = {
  whole: '#dbeafe',
  'outer-cannula': '#8dd8f8',
  'inner-cannula': '#f8fafc',
  cuff: '#5eead4',
  flange: '#dbeafe',
  connector: '#93c5fd',
  obturator: '#fbbf24',
  'pilot-balloon': '#38bdf8',
}

export function getTracheostomyPart(id: TracheostomyPartId) {
  return tracheostomyModelParts.find((part) => part.id === id) ?? tracheostomyModelParts[0]
}
