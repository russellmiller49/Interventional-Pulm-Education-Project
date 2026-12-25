import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, Slider } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { cn } from '@/lib/cn'

import { restPose } from '../airway/pose'
import { DiffuserFiber, DoseField, wallDose } from '../airway/Radiation'
import type { SceneSpec } from '../airway/Stage'
import { createStore } from '../airway/store'
import {
  delayedCheck,
  dose,
  judgeDwell,
  pdtDays,
  pdtRest,
  pdtSteps,
  TUMOR_HALF,
} from '../content/delayed'
import { course } from '../course'
import { AirwayLab, TwinView } from './AirwayLab'
import { brachytherapy, photodynamic } from './scenes'
import { StageTabs } from './StageTabs'
import { StepText } from './StepText'
import { LessonTable } from './LessonTable'

type Mode = 'brachy' | 'pdt'

function DoseStage() {
  const still = useReducedMotion()
  const [length, setLength] = useState(20)
  const [off, setOff] = useState(0)
  const [store] = useState(() => createStore({ ...restPose, cam: -34, grow: 0.95 }))
  const { good, text } = judgeDwell(length)
  const { site } = brachytherapy.spec
  const wall = wallDose(site, length, off)
  return (
    <>
      <TwinView
        store={store}
        {...brachytherapy}
        still={still}
        scope="A thin catheter runs past the tumor. The source steps back through it, then leaves."
        extras={({ cut }) => (
          <DoseField store={store} site={site} length={length} off={off} cut={cut} still={still} />
        )}
      >
        <dl className="pointer-events-none absolute left-3 top-3 grid grid-cols-[auto_auto] gap-x-4 gap-y-1 rounded-xl bg-slate-950/85 px-4 py-3 text-sm text-slate-200">
          <dt>Nearest wall</dt>
          <dd className="text-right font-semibold tabular-nums text-amber-200">
            {Math.round(wall * 100)}%
          </dd>
          <dt>10 mm away</dt>
          <dd className="text-right font-semibold tabular-nums text-white">100%</dd>
          <dt>20 mm away</dt>
          <dd className="text-right font-semibold tabular-nums text-sky-200">
            {Math.round(dose(length, 0, 20) * 100)}%
          </dd>
        </dl>
        <p
          aria-live="polite"
          className={cn(
            'absolute bottom-9 left-3 max-w-[19rem] rounded-xl border-l-4 bg-slate-950/85 px-4 py-2.5 text-sm leading-5 text-white',
            good && off === 0 ? 'border-emerald-400' : 'border-amber-400',
          )}
        >
          {good && off !== 0
            ? `The catheter lies on the wall, which now gets ${Math.round(wall)} times the prescribed dose. An artery behind it can give way.`
            : text}
        </p>
      </TwinView>
      <ControlBar className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <div className="min-w-48 flex-1">
          <Slider
            label={`Length the source covers (tumor ${2 * TUMOR_HALF} mm)`}
            min={10}
            max={90}
            step={5}
            value={length}
            text={`${length} mm`}
            onChange={setLength}
          />
        </div>
        <Segmented
          label="Position of the catheter"
          value={off === 0 ? 'middle' : 'wall'}
          options={[
            { id: 'middle', label: 'Catheter centered' },
            { id: 'wall', label: 'On the wall' },
          ]}
          onChange={(id) => setOff(id === 'middle' ? 0 : -3.2)}
        />
      </ControlBar>
    </>
  )
}

const DAY = (day: number) => (day <= 5 ? (day / 5) * 46 : 46 + ((day - 5) / 27) * 54)

/** Days since the drug was given. */
function Calendar({ step }: { step: number }) {
  const now = pdtDays[Math.min(step, 3) === 3 ? 2 : Math.min(step, 2)].day
  return (
    <div className="absolute bottom-9 left-3 w-[17rem] rounded-xl bg-slate-950/85 px-4 pb-3 pt-2.5 text-xs text-slate-200">
      <p className="font-semibold">Days after the drug</p>
      <div className="relative mt-2 h-2 rounded-full bg-gradient-to-r from-amber-400 to-amber-300/70">
        {pdtDays.map(({ day, label }) => (
          <span
            key={day}
            className={cn(
              'absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-950',
              day === now ? 'bg-cyan-300 ring-2 ring-cyan-300' : 'bg-white',
            )}
            style={{ left: `${DAY(day) * 0.96 + 2}%` }}
          >
            <span className="absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap tabular-nums">
              {label}
            </span>
          </span>
        ))}
      </div>
      <p className="mt-6 leading-4">
        <strong className="text-amber-200">Out of sunlight</strong> for at least 30 days, often 6
        weeks or more
      </p>
    </div>
  )
}

export function DelayedLesson() {
  const [mode, setMode] = useState<Mode>('brachy')
  const [step, setStep] = useState(0)
  return (
    <LessonFrame
      course={course}
      id="delayed"
      stage={
        <>
          <StageTabs
            label="Treatment"
            value={mode}
            options={[
              { id: 'brachy', label: 'Brachytherapy' },
              { id: 'pdt', label: 'Photodynamic therapy' },
            ]}
            onChange={setMode}
          />
          {mode === 'brachy' ? (
            <DoseStage />
          ) : (
            <AirwayLab
              rest={pdtRest}
              steps={pdtSteps}
              step={step}
              onStep={setStep}
              spec={pdtSpecs[step === 3 ? 'clear' : 'light']}
              framing={photodynamic.framing}
              extras={
                step < 3
                  ? ({ store }) => <DiffuserFiber store={store} site={photodynamic.spec.site} />
                  : undefined
              }
              overlay={() => <Calendar step={step} />}
            />
          )}
        </>
      }
    >
      <p>
        These treatments take days to weeks. They are for a patient who breathes comfortably and has
        tumor in or near the airway wall. In distress, open the airway first.
      </p>
      {mode === 'brachy' ? (
        <>
          <h2>Brachytherapy: dose close to the catheter</h2>
          <p>
            A bronchoscope places a thin catheter past the tumor, 2 cm beyond its far end. A machine
            then steps an iridium-192 source through it. The dose is set 10 mm from the catheter and
            falls with the square of the distance. The thick white line marks it.
          </p>
          <p>
            In a series of 270 patients, bleeding improved in 92%, breathlessness in 76% and cough
            in 77%. The gain comes over weeks. In another series, of 342 patients, 7% died of
            bleeding. Fear it most where tumor already touches a large artery.
          </p>
          <p>
            Guidelines disagree on its place. It is not a routine first treatment. It is most useful
            when tumor grows back after external radiation.
          </p>
        </>
      ) : (
        <StepText steps={pdtSteps} step={step} />
      )}
      <Check {...delayedCheck} />
      <h2>Who should not have them</h2>
      <LessonTable>
        <thead>
          <tr>
            <th scope="col">Brachytherapy</th>
            <th scope="col">Photodynamic therapy</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Fistula, or tumor into a major vessel</td>
            <td>Fistula, or tumor into a major vessel</td>
          </tr>
          <tr>
            <td>Bronchus closed, so no catheter can pass</td>
            <td>Porphyria</td>
          </tr>
          <tr>
            <td>Life expectancy under 3 months</td>
            <td>Severe breathlessness now</td>
          </tr>
        </tbody>
      </LessonTable>
      <h2>Living with a light-sensitive skin</h2>
      <p>
        After porfimer the patient covers skin and eyes outdoors for at least 30 days. Sunscreen
        does not protect, because visible light does the damage. Ordinary indoor light is good for
        them: it uses the drug up slowly.
      </p>
      <h2>External radiation</h2>
      <p>
        It treats what lies outside the wall and takes weeks as well. Clear the airway first when
        the patient is short of breath, because radiation can make the tumor swell at the start.
      </p>
    </LessonFrame>
  )
}

const pdtSpecs: Record<'light' | 'clear', SceneSpec> = {
  light: { ...photodynamic.spec, tool: 'none' },
  clear: photodynamic.spec,
}
