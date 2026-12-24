import type { Scan } from '../console/Ultrasound'

export interface ScanPatient {
  id: string
  tab: string
  story: string
  scan: Scan
  /** Said once a workable site is chosen. */
  good: string
}

export const scanPatients: ScanPatient[] = [
  {
    id: 'large',
    tab: 'Large effusion',
    story: 'A 68-year-old with a right effusion to the mid-chest. Cytology was negative twice.',
    scan: { open: 0.42 },
    good: 'Deep fluid, clear of the diaphragm. In a large effusion several sites work, and the 5th or 6th space near the mid-axillary line gives the easiest swing to both ends of the chest.',
  },
  {
    id: 'stuck',
    tab: 'Lung stuck at the side',
    story: 'A 59-year-old who had a chest tube on this side three years ago.',
    scan: {
      open: 0.36,
      stuck: [
        { space: 5, line: 'mid-axillary', radius: 34 },
        { space: 7, line: 'mid-axillary', radius: 34 },
        { space: 6, line: 'anterior axillary', radius: 30 },
      ],
      strands: true,
    },
    good: 'Free fluid away from the patch. The usual site would have put the trocar into lung: only the scan could tell you.',
  },
  {
    id: 'small',
    tab: 'Small effusion',
    story: 'A 74-year-old with a thin effusion, drained four days ago for breathlessness.',
    scan: { open: 0.86 },
    good: '',
  },
]
