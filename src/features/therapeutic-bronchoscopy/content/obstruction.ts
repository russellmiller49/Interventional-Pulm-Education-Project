import type { DecisionOption } from '@/features/procedure-course/course'

export type PatternId = 'endoluminal' | 'extrinsic' | 'mixed' | 'dynamic'

export const patterns: Record<PatternId, { label: string; scope: string; teach: string }> = {
  endoluminal: {
    label: 'Endoluminal',
    scope: 'A lobulated mass fills the lumen. The rings above and below it are normal.',
    teach:
      'Tumor grows inside the lumen and the wall behind it still holds. It can be removed, and these patients do best.',
  },
  extrinsic: {
    label: 'Extrinsic',
    scope: 'The right wall bulges in. The mucosa over it is smooth and normal.',
    teach:
      'A mass outside pushes the wall in. There is nothing in the lumen to burn or freeze. Dilate, then hold it open with a stent.',
  },
  mixed: {
    label: 'Mixed',
    scope: 'The wall bulges, and tumor breaks through it into the lumen.',
    teach:
      'Tumor crosses the wall. Remove what is inside, dilate, then look again: many need a stent.',
  },
  dynamic: {
    label: 'Dynamic',
    scope: 'On each breath out, the soft back wall bulges forward and almost meets the rings.',
    teach:
      'The wall itself moves: weak cartilage, or a back wall that is too loose. This is not a debulking problem. Start with positive airway pressure and assess for a stent trial and surgery.',
  },
}

export const obstructionCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'The bronchus intermedius is a slit between two bulging walls. The mucosa is smooth and pink. Which treatment can open it today?',
  options: [
    {
      text: 'Nd:YAG laser along the bulging wall',
      why: 'The light would pass through healthy mucosa and cartilage into the mass and the vessels beside it. The lumen would not gain anything.',
    },
    {
      text: 'Balloon dilation, then a stent',
      why: 'The narrowing comes from outside. A balloon pushes the wall back, and a stent keeps it there while the cancer is treated.',
    },
    {
      text: 'Argon plasma coagulation of the surface',
      why: 'Argon plasma treats the first few millimeters of a surface. Here that surface is normal mucosa.',
    },
    {
      text: 'Contact cryotherapy with a second look in a week',
      why: 'Freeze and thaw works on tumor in the lumen, and only after days. This patient has none in the lumen.',
    },
  ],
  answer: 1,
}
