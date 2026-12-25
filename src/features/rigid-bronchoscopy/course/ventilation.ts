import type { Finding, Settings } from '../sim/ventilation'

export const modes: { id: Settings['mode']; label: string; text: string }[] = [
  {
    id: 'closed',
    label: 'Closed circuit',
    text: 'Ventilator or bag at the side port. Caps on, mouth packed.',
  },
  {
    id: 'jet',
    label: 'Manual jet',
    text: 'Oxygen at 50 psi through a needle, one breath at a time. Top open.',
  },
  {
    id: 'high-frequency',
    label: 'High-frequency jet',
    text: 'Small jets, 60–150 a minute, from a ventilator that measures pressure. Top open.',
  },
]

/** What the learner should notice about the present settings, and what to do about it. */
export const findings: Record<Finding, { title: string; text: string; tone: 'good' | 'bad' }> = {
  both: {
    title: 'Both lungs fill and empty',
    text: 'Gas gets in, and it has a way out.',
    tone: 'good',
  },
  'leak-top': {
    title: 'The breath leaves through the open top',
    text: 'A closed circuit needs its caps. Put them on, or change to a jet.',
    tone: 'bad',
  },
  'leak-throat': {
    title: 'Part of each breath escapes around the barrel',
    text: 'Pack the mouth, and count the packs. Even then, the volumes on the ventilator are not exact.',
    tone: 'bad',
  },
  'leak-holes': {
    title: 'The side holes are above the cords',
    text: 'The breath goes into the pharynx. Advance the barrel; nothing on the ventilator will fix this.',
    tone: 'bad',
  },
  'one-lung': {
    title: 'The jet fills only the lung it points into',
    text: 'A jet runs straight down the barrel. The side holes hardly help. Withdraw above the carina.',
    tone: 'bad',
  },
  'one-lung-shared': {
    title: 'The side holes serve the other lung',
    text: 'With a closed circuit, pressure in the barrel pushes gas out of the holes and into the other lung. Good enough to work, as long as they stay clear.',
    tone: 'good',
  },
  stacking: {
    title: 'The chest is full and does not fall',
    text: 'Stop the jet first. Then open the top and empty the barrel. Look for a pneumothorax.',
    tone: 'bad',
  },
  'slow-exit': {
    title: 'Gas goes in faster than it comes out',
    text: 'Something narrows the way out. Open the top, take instruments out, and slow the rate.',
    tone: 'bad',
  },
  'small-breaths': {
    title: 'Oxygen holds, CO₂ climbs',
    text: 'The breaths are too small. Raise the driving pressure and lower the rate.',
    tone: 'bad',
  },
}

export const ventilationTasks: {
  id: string
  text: string
  finding: Finding
  mode?: Settings['mode']
}[] = [
  {
    id: 'closed',
    text: 'Ventilate both lungs with a closed circuit',
    finding: 'both',
    mode: 'closed',
  },
  { id: 'jet', text: 'Ventilate both lungs with the manual jet', finding: 'both', mode: 'jet' },
  { id: 'stack', text: 'Trap gas in the chest with a jet, then let it out', finding: 'stacking' },
  {
    id: 'one',
    text: 'Take the jet into the right main bronchus',
    finding: 'one-lung',
    mode: 'jet',
  },
  {
    id: 'share',
    text: 'Ventilate both lungs with the tip in the right main bronchus',
    finding: 'one-lung-shared',
    mode: 'closed',
  },
]
