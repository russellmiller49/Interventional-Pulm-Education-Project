import { useCallback, useEffect, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import {
  ControlBar,
  Segmented,
  Slider,
  StageButton,
} from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'

import { argonCheck } from '../content/argon'
import { course } from '../content/course'
import { argonVerdict } from '../content/verdicts'
import { electrodes, modeOf, output } from '../engine/generator'
import { type Drive, type Motion, SWEEP } from '../engine/rig'
import { Bench, BenchFallback } from '../scene/Bench'
import { GasInWall } from '../scene/GasInWall'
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

const TUMOR = 1.8
const TISSUE = { tumor: TUMOR, film: 0.7 }

function ArgonStage() {
  const [gap, setGap] = useState(3)
  const [flow, setFlow] = useState(0.8)
  const [precise, setPrecise] = useState(false)
  const [motion, setMotion] = useState<Motion>('slow')
  const mode = modeOf(precise ? 'preciseAPC' : 'forcedAPC')
  const bench = useBench(TISSUE, 'argon')
  const { rig, report, fresh, move } = bench
  const out = output(mode, 3, electrodes.argon, { ...rig.hand, gap }, rig.block, 0)
  useHand(bench, { gap, reachesTissue: out.idle === null })
  useEffect(() => rig.feed(flow), [flow, rig])
  const drive = useCallback<Drive>(
    (hand, block, on) =>
      output(modeOf(precise ? 'preciseAPC' : 'forcedAPC'), 3, electrodes.argon, hand, block, on)
        .source,
    [precise],
  )
  const found = findings(rig)
  const dry = rig.block.covered(-SWEEP + 0.5, SWEEP - 0.5) > 0.9
  const restart = () => {
    fresh(TISSUE)
    rig.pace(motion)
    report()
  }
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Bench
          rig={rig}
          report={report}
          onGrab={move}
          room={11}
          label={`Argon probe ${gap} mm above a bleeding tumor surface. Dead tissue reaches ${mm(found.depth)}.${rig.gas > 0 ? ' Bubbles of gas lie in the wall.' : ''}`}
          fallback={
            <BenchFallback>
              The 3D view cannot run in this browser. The message above the controls still tells you
              what the beam and the gas do.
            </BenchFallback>
          }
        >
          <GasInWall rig={rig} amount={rig.gas} at={rig.gasAt} />
        </Bench>
        <Readout
          rows={[
            { label: 'This burst', value: `${rig.on.toFixed(1)} s` },
            {
              label: 'Surface sealed',
              value: `${Math.round(100 * rig.block.covered(-SWEEP, SWEEP))}%`,
            },
            { label: 'Dead tissue, deep', value: mm(found.depth), strong: true },
          ]}
        />
        <Verdict
          {...argonVerdict(found, { gas: rig.gas, idle: out.idle, dry, lit: rig.pressed })}
        />
      </div>
      <ControlBar className="space-y-3">
        <div className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
          <Slider
            label="Tip to tissue"
            value={gap}
            min={0}
            max={12}
            step={0.5}
            text={gap === 0 ? 'touching' : `${gap} mm`}
            onChange={setGap}
          />
          <Slider
            label="Argon flow"
            value={flow}
            min={0.3}
            max={2}
            step={0.1}
            text={`${flow.toFixed(1)} L/min`}
            onChange={setFlow}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <PedalButton bench={bench} drive={drive} tone="blue">
            Hold the blue pedal
          </PedalButton>
          <MotionControl value={motion} onChange={setMotion} bench={bench} />
          <Segmented
            label="Beam"
            value={precise ? 'precise' : 'forced'}
            options={[
              { id: 'forced', label: 'Forced' },
              { id: 'precise', label: 'Precise' },
            ]}
            onChange={(id) => setPrecise(id === 'precise')}
          />
          <StageButton onClick={restart}>New tissue</StageButton>
        </div>
      </ControlBar>
    </>
  )
}

export function ArgonLesson() {
  return (
    <LessonFrame course={course} id="argon" stage={<ArgonStage />}>
      <p>
        Argon gas carries the current across a gap. High voltage turns the gas into plasma, and the
        spark finds the tissue without metal ever touching it.
      </p>
      <h2>It goes to the nearest wet tissue</h2>
      <p>
        Ahead, sideways, or around a corner. As a spot dries it conducts less, and the beam jumps to
        the next moist one. That makes argon the tool for a surface that oozes all over.
      </p>
      <p>
        It also means the beam does not always go where you point. Look at what lies closest to the
        tip.
      </p>
      <p>
        <strong>Forced</strong> is the standard beam. <strong>Precise</strong> stays shallower and
        changes little with distance, so it suits a thin wall.
      </p>
      <h2>Set it up</h2>
      <ul>
        <li>
          <strong>Tip 1 to 5 mm from the tissue,</strong> never on it.
        </li>
        <li>
          <strong>Tip at least 1 cm out of the bronchoscope:</strong> one full black ring in view.
        </li>
        <li>
          <strong>30 W to start,</strong> 20 to 40 W as a range.
        </li>
        <li>
          <strong>Lowest flow that lights,</strong> below 1 L/min.
        </li>
        <li>
          <strong>Bursts of 1 to 3 seconds.</strong> Fire while you draw back, never while you push
          forward.
        </li>
      </ul>
      <h2>Shallow is not the same as safe</h2>
      <p>
        Depth is usually given as 1 to 3 mm. The wall of a main bronchus is no thicker than that. In
        dogs, 30 W on the trachea already injured cartilage. Your safeguards are movement and short
        bursts.
      </p>
      <h2>Now touch the wall</h2>
      <p>
        Bring the tip to zero and press the pedal. No plasma lights, but the gas still flows, and it
        has only one way to go. In pig airways gas entered the wall at every flow once the probe
        touched, and never when it did not.
      </p>
      <Check {...argonCheck} />
    </LessonFrame>
  )
}
