export interface EntryStep {
  id: string
  title: string
  text: string
  /** How deep the needle or trocar goes, mm below the skin. */
  depth: number
  tool: 'needle' | 'knife' | 'forceps' | 'trocar' | 'scope'
  label: string
}

/** Skin 0, fat, muscle 14, rib 20 to 32, pleura 34 mm. */
export const entrySteps: EntryStep[] = [
  {
    id: 'skin',
    title: 'Numb the skin and muscle',
    text: 'Raise a wheal, then infiltrate as you advance. Aspirate before each injection.',
    depth: 15,
    tool: 'needle',
    label: 'Skin, fat and muscle',
  },
  {
    id: 'rib',
    title: 'Numb the periosteum, then step over the rib',
    text: 'Touch the upper edge of the lower rib and inject. Bone and periosteum hurt.',
    depth: 24,
    tool: 'needle',
    label: 'Periosteum',
  },
  {
    id: 'pleura',
    title: 'Aspirate fluid, withdraw, numb the pleura',
    text: 'Fluid in the syringe confirms the space. Withdraw the needle until fluid stops coming, and leave the rest of the local anesthetic there: the parietal pleura is the most sensitive layer.',
    depth: 36,
    tool: 'needle',
    label: 'Parietal pleura',
  },
  {
    id: 'incise',
    title: 'Cut 1 cm along the interspace',
    text: 'Skin and fascia only, parallel to the rib. The blade stops there.',
    depth: 7,
    tool: 'knife',
    label: 'Skin and fascia',
  },
  {
    id: 'dissect',
    title: 'Spread the muscle with blunt forceps',
    text: 'Open the forceps along the fibers, down to the pleura, on top of the rib.',
    depth: 32,
    tool: 'forceps',
    label: 'Intercostal muscle',
  },
  {
    id: 'trocar',
    title: 'Turn the trocar in at a right angle',
    text: 'A gentle twist, with a finger on the shaft as a stop. You feel it give. Take out the obturator: a little air goes in and the lung starts to fall. It falls further as the fluid comes out. The pressure inside equals room air.',
    depth: 50,
    tool: 'trocar',
    label: 'Pleural space',
  },
]
