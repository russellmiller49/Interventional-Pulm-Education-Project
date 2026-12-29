import type { Energy } from '../engine/solver'

interface Story {
  name: string
  points: string[]
  /** What the animation shows from each moment on. */
  phases: { at: number; title: string; text: string }[]
}

export const energyStories: Record<Energy, Story> = {
  rfa: {
    name: 'Radiofrequency',
    points: [
      'Alternating current near 400 kHz shakes ions beside the tip. Friction heats them, and heat then spreads by conduction.',
      'Cells die at 60 °C and above. Over 100 °C tissue dries and chars, impedance climbs and current stops.',
      'Saline through the tip keeps tissue wet: 20 W, 60 to 90 °C, 100 to 350 Ω.',
      'Needs a return electrode on the skin. Ask about pacemakers.',
    ],
    phases: [
      {
        at: 0,
        title: 'Current swings the ions',
        text: 'Sodium and chloride rush back and forth beside the electrode. Only the first cells feel it.',
      },
      {
        at: 0.22,
        title: 'Heat travels outward',
        text: 'Conduction carries heat from cell to cell. Protein sets: cells turn pale and stiff.',
      },
      {
        at: 0.6,
        title: 'The capillary cools the far side',
        text: 'Flowing blood removes heat until the vessel clots.',
      },
      {
        at: 0.82,
        title: 'Char at the tip',
        text: 'Dry, black tissue insulates the electrode. The zone stops growing.',
      },
    ],
  },
  mwa: {
    name: 'Microwave',
    points: [
      'A field at 915 or 2,450 MHz spins water molecules. Tissue heats through a volume at once, not only at the surface of the antenna.',
      'Air and char do not stop the field, so zones are larger and faster than with radiofrequency. No return electrode.',
      'The zone is an oval along the antenna and can run back along the shaft.',
      'Tissue shrinks as it dries: 0 to 43% in one bronchoscopic series.',
    ],
    phases: [
      {
        at: 0,
        title: 'The field spins water',
        text: 'Water molecules turn with each swing of the field, all across the picture.',
      },
      {
        at: 0.2,
        title: 'A whole volume heats together',
        text: 'Cells far from the antenna set almost as soon as the near ones.',
      },
      {
        at: 0.55,
        title: 'Small vessels clot',
        text: 'Capillaries close early. In pigs, no artery of 3 mm or more closed.',
      },
      {
        at: 0.8,
        title: 'Dead, dry and smaller',
        text: 'Tissue pulls in toward the antenna, and nearby vessels move with it.',
      },
    ],
  },
  cryo: {
    name: 'Cryoablation',
    points: [
      'Expanding gas cools the probe: about −80 °C with carbon dioxide, −150 °C with a nitrogen probe used in China.',
      'Two or three freezes with a thaw between them. −20 °C injures; −40 °C is the safer target.',
      'The edge of the ice is 0 °C. The −20 °C line lies about 5 mm inside it.',
      'Cartilage and collagen survive. More bleeding than with heat, less pain.',
    ],
    phases: [
      {
        at: 0,
        title: 'First freeze: ice between the cells',
        text: 'Ice outside pulls water out of the cells and they shrink. Beside the probe, ice also forms inside.',
      },
      {
        at: 0.34,
        title: 'Thaw',
        text: 'Water rushes back. Cells with ice inside swell and burst.',
      },
      {
        at: 0.5,
        title: 'Second freeze goes further',
        text: 'Tissue full of fluid conducts cold better than aerated lung.',
      },
      {
        at: 0.78,
        title: 'The capillary has clotted',
        text: 'Damaged lining and stopped flow kill cells that survived the ice. At the rim, some live.',
      },
    ],
  },
  pef: {
    name: 'Pulsed electric field',
    points: [
      'Very short pulses near 3,000 V open pores in cell membranes. Temperature hardly changes.',
      '100 packets, timed to the heartbeat, make one activation of about 5 minutes.',
      'Cells die over hours to days by programmed death. Collagen, airway wall and vessels keep their form.',
      'One standard activation covers about 14 × 11 mm by the maker’s figure, and less in pig lung. Most tumors need several that overlap.',
    ],
    phases: [
      {
        at: 0,
        title: 'Pulses open the membrane',
        text: 'Each packet of pulses stretches the membrane until pores form.',
      },
      {
        at: 0.4,
        title: 'The pores leak',
        text: 'Calcium enters and energy stores leave. Nothing has been cooked: the cells look alive.',
      },
      {
        at: 0.6,
        title: 'Hours to days later',
        text: 'Cells shrink and break into small, wrapped fragments.',
      },
      {
        at: 0.88,
        title: 'The scaffold stays',
        text: 'Collagen is intact and blood still flows. On a scan, little seems to have happened.',
      },
    ],
  },
}
