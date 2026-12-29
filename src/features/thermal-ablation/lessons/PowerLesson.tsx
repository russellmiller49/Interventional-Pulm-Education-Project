import { useCallback, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Slider, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'

import { course } from '../content/course'
import { powerCheck } from '../content/power'
import { laserVerdict } from '../content/verdicts'
import { laserOf } from '../engine/lasers'
import { density, lightOf, spotRadius } from '../engine/optics'
import type { Motion } from '../engine/rig'
import { Bench, BenchFallback } from '../scene/Bench'
import {
  findings,
  mm,
  MotionControl,
  PedalButton,
  Readout,
  useBench,
  useHand,
  Verdict,
} from './benchKit'
import { DensityGauge } from './DensityGauge'

const TUMOR = 6
const laser = laserOf('ndyag')

function PowerStage() {
  const [power, setPower] = useState(30)
  const [gap, setGap] = useState(10)
  const [motion, setMotion] = useState<Motion>('still')
  const bench = useBench({ tumor: TUMOR }, 'fiber')
  const { rig, report, fresh, move } = bench
  useHand(bench, { gap, spot: spotRadius(gap), color: laser.tint })
  const drive = useCallback(() => lightOf(laser.nm, power, gap, 'mucosa'), [gap, power])
  const found = findings(rig)
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Bench
          rig={rig}
          report={report}
          onGrab={move}
          room={17}
          label={`Laser fiber ${gap} mm above a tumor on the airway wall. Dead tissue reaches ${mm(found.depth)}.`}
          fallback={
            <BenchFallback>
              The 3D view cannot run in this browser. The scale above still shows how power and
              distance set the power density.
            </BenchFallback>
          }
        />
        <Readout
          rows={[
            { label: 'Spot', value: `${(2 * spotRadius(gap)).toFixed(1)} mm wide` },
            { label: 'Pedal down', value: `${rig.block.onTime.toFixed(1)} s` },
            { label: 'Dead tissue, deep', value: mm(found.depth), strong: true },
          ]}
        />
        <div className="absolute inset-x-3 top-24 rounded-xl bg-slate-950/80 px-5 pb-3 pt-2 sm:left-auto sm:top-3 sm:w-[min(60%,30rem)]">
          <DensityGauge value={density(power, gap)} />
        </div>
        <Verdict {...laserVerdict(found)} />
      </div>
      <ControlBar className="space-y-3">
        <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
          <Slider
            label="Fiber to tissue"
            value={gap}
            min={2}
            max={16}
            text={`${gap} mm`}
            onChange={setGap}
          />
          <Slider
            label="Power"
            value={power}
            min={10}
            max={40}
            step={5}
            text={`${power} W`}
            onChange={setPower}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <PedalButton bench={bench} drive={drive} />
          <MotionControl value={motion} onChange={setMotion} bench={bench} />
          <StageButton onClick={() => fresh({ tumor: TUMOR })}>New tissue</StageButton>
        </div>
      </ControlBar>
    </>
  )
}

export function PowerLesson() {
  return (
    <LessonFrame course={course} id="power" stage={<PowerStage />}>
      <p>
        The number on the console is not the dose. What the tissue feels is{' '}
        <strong>power density</strong>: the watts divided by the area they fall on.
      </p>
      <h2>Distance is a control</h2>
      <p>
        A bare fiber opens its beam by about 5.5° on each side. At 1 cm the spot is 2.5 mm wide, at
        3 mm it is 1.2 mm. The same 30 W goes from about 600 to 2,750 W/cm².
      </p>
      <ul>
        <li>
          <strong>About 1 cm, 30 to 40 W, 1 second:</strong> tumor blanches and shrinks. Use this to
          close vessels.
        </li>
        <li>
          <strong>About 3 mm, same settings:</strong> the surface chars and vaporizes.
        </li>
      </ul>
      <p>
        When a narrow bronchus forces the fiber close, turn the watts down instead. Try both
        distances on new tissue. Then hold the pedal at 1 cm and count.
      </p>
      <h2>Time is the other half</h2>
      <p>
        In dog trachea, 20 W of near infrared light reached 1.8 mm after 1 second and 2.6 mm after
        2, with most of the cartilage destroyed. After 3 seconds the wall was perforated.
      </p>
      <p>
        Your own tracheal wall is 1 to 3 mm thick. So give pulses of 1 second or less, and move the
        beam after one or two of them.
      </p>
      <h2>Hold still too long, and it pops</h2>
      <p>
        Below the surface, tissue can get hotter than the surface itself. Steam builds up and bursts
        out. You may hear it. Bleeding or a hole can follow.
      </p>
      <Check {...powerCheck} />
      <h2>Paint, do not drill</h2>
      <p>
        Set your hand to paint and hold the pedal. The same power now covers a wide surface, evenly,
        and nothing burns. A beam that moves is the best safeguard you have.
      </p>
    </LessonFrame>
  )
}
