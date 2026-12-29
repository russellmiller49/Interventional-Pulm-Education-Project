'use client'

import { Pause, Play } from 'lucide-react'
import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'

import { CompareLink } from '../components/CompareLink'
import { course } from '../content/course'
import { energyStories } from '../content/energies'
import type { Energy } from '../engine/solver'
import { CellStage } from '../scene/CellStage'
import { StageNotes, StageText } from './Reading'

const ORDER: Energy[] = ['rfa', 'mwa', 'cryo', 'pef']

export function EnergiesLesson() {
  const still = useReducedMotion()
  const [energy, setEnergy] = useState<Energy>('rfa')
  const player = usePlayer(energy, 16, still)
  const story = energyStories[energy]
  const phase = story.phases.filter(({ at }) => player.t >= at).pop() ?? story.phases[0]
  return (
    <LessonFrame
      course={course}
      id="energies"
      stage={
        <>
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div className="relative min-h-0 flex-1">
              <CellStage
                show={energy}
                t={player.t}
                label={`Tumor cells, stroma and a capillary beside the applicator: ${story.name}`}
              />
            </div>
            <StageNotes>
              <div aria-live="polite">
                <StageText title={phase.title}>{phase.text}</StageText>
              </div>
            </StageNotes>
          </div>
          <ControlBar className="space-y-3">
            <Segmented
              label="Energy"
              value={energy}
              options={ORDER.map((id) => ({ id, label: energyStories[id].name }))}
              onChange={setEnergy}
            />
            <div className="flex items-center gap-3">
              <StageButton strong onClick={player.toggle}>
                {player.playing ? (
                  <Pause className="h-4 w-4" aria-hidden />
                ) : (
                  <Play className="h-4 w-4" aria-hidden />
                )}
                {player.playing ? 'Pause' : player.t >= 1 ? 'Replay' : 'Play'}
              </StageButton>
              <input
                type="range"
                aria-label="Move through the treatment"
                min={0}
                max={1}
                step={0.005}
                value={player.t}
                onChange={(event) => player.seek(Number(event.target.value))}
                className="h-6 min-w-32 flex-1 cursor-pointer accent-cyan-300"
              />
            </div>
          </ControlBar>
        </>
      }
    >
      <p>
        All four end with dead tumor. They differ in how far they reach, what stops them and what
        they spare.
      </p>
      <CompareLink />
      <div aria-live="polite" className="rounded-xl border border-primary/30 bg-primary/5 p-4">
        <h2>{story.name}</h2>
        <ul className="mt-1 text-sm leading-6">
          {story.points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      </div>
      <h2>Why lung is a special case</h2>
      <p>
        Air blocks the current of radiofrequency and slows the spread of heat, so a solid tumor
        warms while the lung around it lags. Blood and airflow then carry heat away. Microwave
        fields cross air and char, which is why their zones are larger and quicker.
      </p>
      <h2>Beside a vessel over 3 mm</h2>
      <p>
        With <strong>radiofrequency</strong>, expect to spend more energy for the same zone: 23.5
        against 18.0 minutes in the largest bronchoscopic trial. With <strong>microwave</strong>,
        vessels did not shrink the zone in pigs or in a series of 30 nodules. Yet in lung metastases
        treated through the chest wall, tumor next to a vessel progressed more often. A good-sized
        zone can hide a thin living cuff on the vessel side, so read that side first.
      </p>
      <Check
        prompt="Saline-perfused bronchoscopic radiofrequency ablation of a 16 mm nodule. A 4 mm branch artery lies at the edge of the planned zone, and the tumor board has accepted that risk. What should you plan for?"
        options={[
          {
            text: 'A zone about one third smaller, whatever you do',
            why: 'In BRONC-RFII the final zones were the same size with and without a vessel, 32.4 and 32.5 mm.',
          },
          {
            text: 'More energy time to reach the same zone',
            why: 'Flow carries heat away while you treat. Zones near vessels over 3 mm needed 23.5 minutes against 18.0.',
          },
          {
            text: 'Stopping the saline, so that the tip runs hotter',
            why: 'A dry tip chars. Impedance climbs and current stops, which makes the zone smaller.',
          },
          {
            text: 'No change, because the artery will clot in the first minute',
            why: 'In pigs treated with microwave, no artery of 3 mm or more closed. Do not count on a clot.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
