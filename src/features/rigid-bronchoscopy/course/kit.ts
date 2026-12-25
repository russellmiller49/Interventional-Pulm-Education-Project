export type KitView = 'whole' | 'head' | 'tip'

export interface KitPart {
  id: string
  name: string
  view: KitView
  text: string
}

/** Tour of the instrument. The stage lights up the part the learner picks. */
export const kitParts: KitPart[] = [
  {
    id: 'barrel',
    name: 'Barrel',
    view: 'whole',
    text: 'A straight steel tube, open at both ends. Adult barrels are 8–14 mm outside and about 7–13 mm inside, so the wall is only about a millimeter thick. It is airway, retractor and tool at once.',
  },
  {
    id: 'lip',
    name: 'Lip',
    view: 'tip',
    text: 'The tip is cut at a slant. The longer edge, the lip, lifts the epiglottis, passes between the cords, and shears tumor off the wall. Everything in this module depends on knowing where it points.',
  },
  {
    id: 'holes',
    name: 'Side holes',
    view: 'tip',
    text: 'Only the long bronchoscope has them, in its lower third. When the tip is in one main bronchus they lie in the trachea and ventilate the other lung.',
  },
  {
    id: 'side-port',
    name: 'Side port',
    view: 'head',
    text: 'At about 90° to the barrel. The breathing circuit connects here.',
  },
  {
    id: 'oblique-port',
    name: 'Oblique port',
    view: 'head',
    text: 'For suction, a laser fiber or the jet, without opening the top.',
  },
  {
    id: 'axial',
    name: 'Axial opening',
    view: 'head',
    text: 'Straight down the barrel: telescope, forceps, flexible bronchoscope, stent loader. A silicone cap closes it for a closed circuit. On a jet it stays open, because it is the way out for the gas.',
  },
  {
    id: 'telescope',
    name: 'Telescope and camera',
    view: 'whole',
    text: 'A straight-ahead (0°) rod-lens telescope with light and camera. Its tip stays just inside the barrel, so that you always see the metal rim. It never leads.',
  },
]
