import type { Vec3 } from '../neck/space'

export interface LateProblem {
  id: string
  site: string
  at: Vec3
  name: string
  clue: string
  cause: string
  action: string
}

export const lateProblems: LateProblem[] = [
  {
    id: 'above',
    site: 'Above the tube',
    at: [0, -5, 7],
    name: 'Granulation or collapse above the stoma',
    clue: 'The patient cannot tolerate a valve or a cap, although the cuff is down. Breathing through the open tube is easy.',
    cause:
      'The tube presses the front wall inward just above the stoma, or pushed a broken ring in when it was placed. Granulation tissue grows on the edge.',
    action:
      'Look from above with a bronchoscope before any more capping trials. Remove the tissue, or change the tube, and try again.',
  },
  {
    id: 'stoma',
    site: 'At the stoma',
    at: [0, -9, 12],
    name: 'Stomal stenosis',
    clue: 'Stridor or exertional breathlessness weeks to months after the tube is out, often called asthma at first.',
    cause:
      'The front wall heals inward in an A shape. Fractured rings, infection and a high or oversized stoma make it more likely.',
    action:
      'Flow-volume loop, CT of the neck and bronchoscopy. Dilation or stenting can buy time; a short fixed stenosis is best resected.',
  },
  {
    id: 'cuff',
    site: 'At the cuff',
    at: [0, -45, 7],
    name: 'Cuff stenosis or tracheomalacia',
    clue: 'The cuff needs more and more air for the same seal. After decannulation: a narrowing or a floppy segment several centimeters below the stoma.',
    cause:
      'Cuff pressure above mucosal capillary pressure. The mucosa dies, then the cartilage softens.',
    action:
      'Measure the pressure, stop adding air, and look. A longer tube can move the cuff off the damaged segment.',
  },
  {
    id: 'tip',
    site: 'At the tip',
    at: [0, -70, -3],
    name: 'Tip against the wall',
    clue: 'High pressure and a catheter that stops at the tip, better when the head or the tube is moved.',
    cause:
      'The tube is too short or too curved for the neck, so the tip points into the back wall. Granulation tissue follows.',
    action:
      'Look down the tube. Change to a different length or an adjustable flange; suctioning will not solve it.',
  },
  {
    id: 'behind',
    site: 'Behind the cuff',
    at: [0, -48, -8],
    name: 'Tracheoesophageal fistula',
    clue: 'Feed in the tracheal secretions, a distended stomach on the ventilator, or a cuff leak that keeps coming back.',
    cause:
      'The cuff in front and a feeding tube behind squeeze the shared wall. An unnoticed back-wall injury during placement can also do it.',
    action:
      'Stop feeding by mouth and stomach, place the cuff below the hole, and confirm with bronchoscopy. Repair comes after the ventilator, not before.',
  },
  {
    id: 'front',
    site: 'In front of the tube',
    at: [0, -58, 16],
    name: 'Tracheoinnominate fistula',
    clue: 'A brisk bright bleed that stops by itself, or a tube that moves with the pulse.',
    cause: 'A low stoma, a high artery, or a cuff or tip that wears through the front wall.',
    action: 'Treat the small bleed as the warning. The last lesson shows the hands-on sequence.',
  },
]
