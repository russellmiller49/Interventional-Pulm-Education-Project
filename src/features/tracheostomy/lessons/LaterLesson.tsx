'use client'

import { Html } from '@react-three/drei'
import { useState } from 'react'

import { cn } from '@/lib/cn'

import { lateProblems } from '../content/lateProblems'
import { PoseStore, withPose } from '../neck/pose'
import { CutawayScene } from '../neck/Stage'
import { useReducedMotion } from '../scene/useReducedMotion'
import { Check } from './Check'
import { ControlBar, StageButton } from './controls'
import { LessonFrame } from './LessonFrame'

const pose = withPose({
  ett: 0,
  scopeOut: 0,
  tubeOn: 1,
  tube: 83,
  tubeCuff: 1,
  loaderOn: 0,
  hold: 5.9,
})

export function LaterLesson() {
  const still = useReducedMotion()
  const [store] = useState(() => new PoseStore(pose))
  const [active, setActive] = useState<string>()
  const problem = lateProblems.find(({ id }) => id === active)
  return (
    <LessonFrame
      id="later"
      stage={
        <>
          <div className="relative min-h-0 flex-1">
            <CutawayScene store={store} still={still}>
              {lateProblems.map(({ id, site, at }, i) => (
                <Html key={id} position={at} center zIndexRange={[30, 20]}>
                  <button
                    type="button"
                    aria-label={site}
                    aria-pressed={id === active}
                    onClick={() => setActive(id)}
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-bold shadow-lg transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
                      id === active
                        ? 'scale-110 border-white bg-cyan-400 text-slate-950'
                        : 'border-white bg-slate-900 text-white',
                    )}
                  >
                    {i + 1}
                  </button>
                </Html>
              ))}
            </CutawayScene>
          </div>
          <ControlBar className="flex flex-wrap gap-2">
            {lateProblems.map(({ id, site }, i) => (
              <StageButton key={id} pressed={id === active} onClick={() => setActive(id)}>
                {i + 1}. {site}
              </StageButton>
            ))}
          </ControlBar>
        </>
      }
    >
      <p>
        Each late complication belongs to one place on the tube. If you know the place, you know
        what to ask and where to look. Pick a number.
      </p>
      <div
        aria-live="polite"
        className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm leading-6"
      >
        {problem ? (
          <>
            <h2>{problem.name}</h2>
            <p className="mt-1">
              <strong>Clue: </strong>
              {problem.clue}
            </p>
            <p className="mt-2">
              <strong>Why: </strong>
              {problem.cause}
            </p>
            <p className="mt-2">
              <strong>Do: </strong>
              {problem.action}
            </p>
          </>
        ) : (
          <p>
            <strong>Six places, six problems.</strong> Start at the top of the tube and work down.
          </p>
        )}
      </div>
      <h2>Getting the tube out</h2>
      <ol>
        <li>Off the ventilator, awake, and the reason for the tube has gone.</li>
        <li>Cuff down all day without trouble.</li>
        <li>Coughs secretions up to the tube or the mouth; suction is rarely needed.</li>
        <li>Swallow checked. Speech with a valve tolerated.</li>
        <li>
          Upper airway open: comfortable with the tube capped, or seen with a bronchoscope if not.
        </li>
        <li>Tube out, stoma covered with an airtight dressing, observed overnight.</li>
      </ol>
      <p>
        Suction frequency works as well as a capping trial. In 330 patients, using it with
        continuous high-flow oxygen shortened the time to decannulation from 13 to 6 days compared
        with 24 hours of capping.
      </p>
      <Check
        prompt="Cuff down, strong cough, little suction. With the tube capped the patient has stridor within a minute and is well as soon as the cap comes off. What next?"
        options={[
          {
            text: 'Repeat the capping trial tomorrow with nebulized bronchodilator',
            why: 'Stridor is upper-airway narrowing, and a bronchodilator does not open it.',
          },
          {
            text: 'Look at the larynx and the trachea above the stoma with a bronchoscope',
            why: 'Something stops the breath above the tube: granulation tissue, collapse above the stoma, a stenosis or immobile cords. All of them are visible.',
          },
          {
            text: 'Decannulate: the open tube proves that the lungs are fine',
            why: 'The lungs are. The path past the stoma is not, and after decannulation it is the only one.',
          },
          {
            text: 'Leave the tube in for good',
            why: 'Most of these causes can be treated. First find out which one it is.',
          },
        ]}
        answer={1}
      />
      <p className="border-t border-border pt-4 text-sm leading-6 text-muted-foreground">
        You have been through the whole course. Do your first procedures under supervision, with the
        instructions of the kit you use.
      </p>
    </LessonFrame>
  )
}
