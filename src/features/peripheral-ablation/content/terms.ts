export interface Term {
  id: 'tumor' | 'zone' | 'margin' | 'success' | 'efficacy' | 'progression'
  name: string
  text: string
}

/** Terms of the International Working Group on Image-Guided Tumor Ablation. */
export const terms: Term[] = [
  {
    id: 'tumor',
    name: 'Index tumor',
    text: 'The tumor as it was before treatment. Keep its outline: every later measurement refers to it.',
  },
  {
    id: 'zone',
    name: 'Ablation zone',
    text: 'The area of treatment effect on imaging. It is not “the lesion”.',
  },
  {
    id: 'margin',
    name: 'Ablative margin',
    text: 'The shortest distance from the edge of the tumor to the edge of the zone, looked for on every side. At least 5 mm, ideally 10 mm.',
  },
  {
    id: 'success',
    name: 'Technical success',
    text: 'Treated as planned, and the zone covers the tumor plus its margin. Judged at the procedure.',
  },
  {
    id: 'efficacy',
    name: 'Technique efficacy',
    text: 'No visible living tumor at a time fixed in advance, such as 1 month. Tumor seen at the edge now is residual tumor.',
  },
  {
    id: 'progression',
    name: 'Local tumor progression',
    text: 'New tumor at the edge of the zone after an earlier scan had shown full coverage. The working group advises against “local recurrence”.',
  },
]
