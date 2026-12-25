export interface ImmuneStep {
  title: string
  text: string
  /** What has been measured at this step. */
  seen: string
}

export const immuneSteps: ImmuneStep[] = [
  {
    title: 'Antigen is released',
    text: 'Dying cells spill tumor proteins and danger signals. Cold and pulsed field are thought to keep proteins closer to their natural form than heat does.',
    seen: 'No study has compared the energies in people.',
  },
  {
    title: 'Dendritic cells collect it',
    text: 'They take up antigen at the living edge and carry it to a lymph node.',
    seen: 'Not shown directly in patients. After vapor, PD-L1 rose from 0% to 20, 30 and 50% in injured tumor of 3 of 5, a sign of local immune activity.',
  },
  {
    title: 'Lymphoid follicles form',
    text: 'B cells and T cells gather beside the vessel in a tertiary lymphoid structure.',
    seen: 'Mature follicles in 47% of ablated tumors and 24% of tumors that were only biopsied, in a study run with the maker of the device.',
  },
  {
    title: 'T cells spread',
    text: 'Effector cells travel in the blood, leave the vessel and search for tumor, here and elsewhere.',
    seen: 'After freezes of up to 30 seconds, far less than an ablation, interferon-γ, IL-2 and effector memory T cells rose in the blood. 12 to 14 patients were tested, with no control group.',
  },
]

/** What was measured, and in whom. */
export const immuneStudies: { what: string; who: string; result: string; limit: string }[] = [
  {
    what: 'Pulsed field, blood',
    who: '28 patients, stage IV',
    result: 'New tumor antibodies in 3 of 9 tested',
    limit: 'No control group',
  },
  {
    what: 'Pulsed field, stage IV after drugs had failed',
    who: '41, against 50 matched',
    result: '1-year survival 74.3 against 33%',
    limit: 'Looking back; the fitter patient gets ablated',
  },
  {
    what: 'Pulsed field before surgery',
    who: '5 patients, 4 resected',
    result: '3 complete pathologic responses',
    limit: 'All had chemo-immunotherapy too',
  },
  {
    what: 'Cryo, checkpoint inhibitor or not',
    who: '14 patients',
    result: 'Longer local control, p = 0.115',
    limit: 'Could be chance',
  },
]
