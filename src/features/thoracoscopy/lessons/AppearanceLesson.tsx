'use client'

import { useState } from 'react'

import { Check } from '@/features/tracheostomy/lessons/Check'

import { Console } from '../console/Console'
import { WithSession } from '../console/Stage'
import { useSession } from '../console/useSession'
import { type ChestId, chests } from '../content/chests'
import { THORACOSCOPY_NUMBERS as N } from '../content/teachingNumbers'
import { Choices } from './Choices'
import { LessonFrame } from './LessonFrame'

type LookId = Extract<
  ChestId,
  'healthy' | 'metastases' | 'mesothelioma' | 'tuberculosis' | 'plaques' | 'pleuritis'
>

const LOOKS: { id: LookId; title: string; body: string }[] = [
  {
    id: 'healthy',
    title: 'Healthy pleura',
    body: 'Thin and clear. You see ribs, muscle, fat and fine vessels straight through it. The fallen lung is dusky, with a network of black carbon.',
  },
  {
    id: 'metastases',
    title: 'Metastatic deposits',
    body: `Pale lumps of every size, thickest low down at the back. Nodules were seen in ${N.value('nodules-malignant')} of malignant effusions, redness and adhesions in fewer.`,
  },
  {
    id: 'mesothelioma',
    title: 'Mesothelioma',
    body: 'Often a thick rind that hides the ribs, with lumps on it and plaques nearby. It can also look like metastases, or like plain inflammation. The eye cannot separate them.',
  },
  {
    id: 'tuberculosis',
    title: 'Tuberculous pleuritis',
    body: 'Beefy red pleura sown with tiny pale granules, like sago, with fibrin and strands. Send tissue for culture and PCR as well as histology.',
  },
  {
    id: 'plaques',
    title: 'Asbestos plaques',
    body: 'Smooth, hard, ivory patches over the ribs and the diaphragm. They mark exposure. They are benign and give no diagnosis, so biopsy the pleura between them.',
  },
  {
    id: 'pleuritis',
    title: 'Inflamed, nothing to see',
    body: `Red and a little thick, with no nodules. In one series ${N.value('eye-misses')} of pleura that looked benign proved malignant.`,
  },
]

export function AppearanceLesson() {
  const state = useSession('appearances', chests.healthy, { kind: 'rigid-30' })
  const [current, setCurrent] = useState<LookId>('healthy')
  const { session } = state
  const pick = (id: LookId) => {
    setCurrent(id)
    if (!session) return
    session.load(chests[id])
    const pose = session.showcase()
    if (pose) session.place(pose)
  }
  return (
    <LessonFrame
      id="appearances"
      stage={<WithSession state={state}>{(s) => <Console session={s} />}</WithSession>}
    >
      <p>Six patients, the same view. Open each one, then drive around it.</p>
      <Choices items={LOOKS} current={current} onPick={pick} />
      <h2>What the eye is good for</h2>
      <p>
        It finds the best place to biopsy. It does not make the diagnosis. Sample every chest,
        however benign or malignant it looks.
      </p>
      <Check
        prompt="The pleura is red all over with no nodules. The fluid is an exudate rich in lymphocytes. What do you do?"
        options={[
          {
            text: 'Take one sample from the reddest area to confirm inflammation, then finish',
            why: 'Early mesothelioma can look exactly like this, and one shallow sample will not find it.',
          },
          {
            text: 'Take several deep samples from separate sites, low and posterior ones included',
            why: 'Inflamed-looking pleura can hide cancer or tuberculosis. Depth and number are what find them.',
          },
          {
            text: 'Leave the pleura alone and repeat the cytology',
            why: 'A further fluid sample adds little, and you have the pleura in front of you now.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
