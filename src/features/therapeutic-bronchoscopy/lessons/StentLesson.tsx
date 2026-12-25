import { useEffect, useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Slider } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { cn } from '@/lib/cn'

import type { SceneSpec } from '../airway/scene'
import { YStent } from '../airway/Stents'
import { createStore } from '../airway/store'
import {
  airwayDiameter,
  judgeStent,
  lesionLength,
  metalRest,
  metalSteps,
  siliconeRest,
  siliconeSteps,
  stentCheck,
  yRest,
  ySteps,
} from '../content/stents'
import { course } from '../course'
import { AirwayLab, TwinView } from './AirwayLab'
import { metalStent, siliconeStent, yStent } from './scenes'
import { StageTabs } from './StageTabs'
import { StepText } from './StepText'
import { LessonTable } from './LessonTable'

type Mode = 'size' | 'metal' | 'silicone' | 'y'

const placed = { ...metalRest, stent: 1, squeeze: 1.6, cam: -34, camLeft: 0 }

function SizeStage() {
  const still = useReducedMotion()
  const [length, setLength] = useState(28)
  const [diameter, setDiameter] = useState(9)
  const { ends, fit, ratio } = judgeStent(length, diameter)
  const loose = ratio < 0.8
  const [store] = useState(() => createStore(placed))
  const spec = useMemo<SceneSpec>(
    () => ({ ...metalStent.spec, stent: { kind: 'covered', length, diameter, middle: 1 } }),
    [diameter, length],
  )
  useEffect(() => {
    store.set({ ...placed, slip: loose ? -7 : 0 })
  }, [loose, store])
  return (
    <>
      <TwinView
        store={store}
        spec={spec}
        framing={metalStent.framing}
        still={still}
        scope={`Tumor ${lesionLength} mm long in a bronchus about ${Math.round(airwayDiameter)} mm wide.`}
      >
        <ul aria-live="polite" className="absolute bottom-9 left-3 w-[min(56%,24rem)] space-y-2">
          {[ends, fit].map(({ good, text }) => (
            <li
              key={text}
              className={cn(
                'rounded-xl border-l-4 bg-slate-950/85 px-3 py-2 text-sm leading-5 text-white',
                good ? 'border-emerald-400' : 'border-rose-400',
              )}
            >
              {text}
            </li>
          ))}
        </ul>
      </TwinView>
      <ControlBar className="grid gap-4 sm:grid-cols-2">
        <Slider
          label="Stent length"
          min={20}
          max={50}
          step={2}
          value={length}
          text={`${length} mm`}
          onChange={setLength}
        />
        <Slider
          label="Stent diameter"
          min={8}
          max={16}
          value={diameter}
          text={`${diameter} mm`}
          onChange={setDiameter}
        />
      </ControlBar>
    </>
  )
}

const labs = {
  metal: { rest: metalRest, steps: metalSteps, scene: metalStent },
  silicone: { rest: siliconeRest, steps: siliconeSteps, scene: siliconeStent },
  y: { rest: yRest, steps: ySteps, scene: yStent },
}

export function StentLesson() {
  const [mode, setMode] = useState<Mode>('size')
  const [step, setStep] = useState(0)
  const lab = mode === 'size' ? null : labs[mode]
  return (
    <LessonFrame
      course={course}
      id="stents"
      stage={
        <>
          <StageTabs
            label="Stent"
            value={mode}
            options={[
              { id: 'size', label: 'Choose the size' },
              { id: 'metal', label: 'Metal, over a wire' },
              { id: 'silicone', label: 'Silicone' },
              { id: 'y', label: 'Y stent' },
            ]}
            onChange={(next) => {
              setMode(next)
              setStep(0)
            }}
          />
          {lab ? (
            <AirwayLab
              key={mode}
              rest={lab.rest}
              steps={lab.steps}
              step={step}
              onStep={setStep}
              {...lab.scene}
              extras={mode === 'y' ? ({ store }) => <YStent store={store} /> : undefined}
            />
          ) : (
            <SizeStage />
          )}
        </>
      }
    >
      <p>
        A stent holds an airway open and brings its own disease with it: mucus, infection,
        granulation tissue and migration. Place one when the airway will not stay open without it.
      </p>
      {lab ? (
        <StepText steps={lab.steps} step={step} />
      ) : (
        <>
          <h2>Who needs one</h2>
          <LessonTable>
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Hold off</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Compression from outside, with symptoms</td>
                <td>Tumor in the lumen, now open, first cancer treatment about to start</td>
              </tr>
              <tr>
                <td>Airway that falls under half open after clearing and dilation</td>
                <td>Narrowing without symptoms</td>
              </tr>
              <tr>
                <td>Fistula to the esophagus</td>
                <td>Benign stenosis that a surgeon can resect</td>
              </tr>
            </tbody>
          </LessonTable>
          <h2>Size it</h2>
          <p>
            Move the sliders until both messages turn green. The stent must pass the tumor by at
            least 5 mm at each end, and fill the healthy airway next to it.
          </p>
        </>
      )}
      {!lab && (
        <p>
          Too narrow, and it migrates. Too wide, and it presses on the wall and brings granulation
          tissue. In one series of silicone stents for benign stenosis, 15% migrated when the stent
          was under 80% of the airway, and granulation rose above about 90%. The best ratio is not
          known. In a fistula or a floppy airway nothing grips the stent, so go slightly wider.
          Follow the sizing chart of the stent you use.
        </p>
      )}
      <h2>Which material</h2>
      <ul>
        <li>
          <strong>Silicone</strong> can be moved, trimmed and removed. It is the choice in benign
          disease and needs a rigid bronchoscope.
        </li>
        <li>
          <strong>Covered metal</strong> goes in over a wire with a flexible bronchoscope and seals
          a fistula. It covers side branches, and its cover burns.
        </li>
        <li>
          <strong>Bare metal</strong> lets side branches breathe, but tumor and granulation grow
          through it and it cannot be taken out easily after a few weeks.
        </li>
      </ul>
      <p>
        In benign disease the FDA advises against any metal stent, covered or not, until surgery and
        silicone have been considered. It also advises against using one as a bridge.
      </p>
      <Check {...stentCheck} />
      <h2>Fistula</h2>
      <p>
        Suspect it when a patient with esophageal or lung cancer coughs with every swallow or has
        one pneumonia after another. Stop everything by mouth and raise the head at once, then find
        the hole with bronchoscopy and endoscopy of the esophagus.
      </p>
      <p>
        In cancer the treatment is a covered stent that reaches at least 2 cm beyond the hole at
        each end. With a wide airway and a hole in the middle or lower esophagus, start with the
        esophageal stent alone. If the airway is narrow, or would be pressed shut, place the airway
        stent first: an expanding esophageal stent can close an unprotected airway. A benign fistula
        in a patient who is fit belongs to the surgeon.
      </p>
      <h2>Afterward</h2>
      <ul>
        <li>Saline nebulizer two or three times a day, for as long as the stent is in.</li>
        <li>
          Treat an airway infection early: granulation tissue grows where stents get infected.
        </li>
        <li>
          Bronchoscopy at 4 to 6 weeks, then by risk, and at once for new breathlessness, bleeding
          or fever. Early complications often cause no symptoms.
        </li>
        <li>A card with type, size and position, for anyone who may have to intubate.</li>
        <li>Take it out when the tumor has shrunk and the airway holds.</li>
      </ul>
    </LessonFrame>
  )
}
