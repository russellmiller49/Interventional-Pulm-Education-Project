import { useCallback, useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import {
  ControlBar,
  Segmented,
  Slider,
  StageButton,
} from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'

import { course } from '../content/course'
import { contactVerdict } from '../content/verdicts'
import { waveCheck, waveModes } from '../content/waveforms'
import { electrodes, type ModeId, modeOf, output, peakVolts } from '../engine/generator'
import type { Drive, Motion } from '../engine/rig'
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
import { Oscilloscope } from './Oscilloscope'

const TUMOR = 6

function WaveformStage() {
  const [id, setId] = useState<ModeId>('softCOAG')
  const [effect, setEffect] = useState(5)
  const [motion, setMotion] = useState<Motion>('still')
  const mode = modeOf(id)
  const cutting = mode.pedal === 'cut'
  const tool = cutting ? 'knife' : 'probe'
  const bench = useBench({ tumor: TUMOR }, 'probe')
  const { rig, report, fresh, move } = bench
  useHand(bench, { gap: 0, look: tool })
  const drive = useCallback<Drive>(
    (hand, block, on) => output(mode, effect, electrodes[tool], hand, block, on).source,
    [effect, mode, tool],
  )
  const found = findings(rig)
  const peak = peakVolts(mode, effect)
  const note = useMemo(() => waveModes.find((m) => m.id === id)?.note, [id])
  const pick = (next: ModeId) => {
    const to = waveModes.find((m) => m.id === next)
    setId(next)
    setEffect(to?.effect ?? 3)
    const pace = modeOf(next).pedal === 'cut' ? 'slow' : 'still'
    fresh({ tumor: TUMOR })
    setMotion(pace)
    rig.pace(pace)
    if (pace === 'still') move(0)
  }
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Bench
          rig={rig}
          report={report}
          onGrab={move}
          room={7}
          label={`${cutting ? 'Wire knife' : 'Blunt probe'} on tumor. Dead tissue reaches ${mm(found.depth)}, and the cut is ${mm(found.crater)} deep.`}
          fallback={
            <BenchFallback>
              The 3D view cannot run in this browser. The wave below still shows how voltage and
              pauses differ between the modes.
            </BenchFallback>
          }
        />
        <Readout
          rows={[
            { label: 'Peak voltage', value: `${Math.round(peak / 10) * 10} V` },
            {
              label: 'Effective voltage',
              value: `${Math.round(peak / mode.crest / 5) * 5} V`,
            },
            { label: 'Peak ÷ effective', value: mode.crest.toFixed(1), strong: true },
            { label: 'Cut', value: mm(found.crater) },
            {
              label: 'Dead tissue beside it',
              value: mm(Math.max(0, found.depth - found.crater)),
              strong: true,
            },
          ]}
        />
        <p
          aria-live="polite"
          className="absolute right-3 top-3 hidden max-w-[17rem] rounded-xl bg-slate-950/80 px-4 py-3 text-sm leading-5 text-white sm:block"
        >
          {note}
        </p>
        <Verdict {...contactVerdict(found)} />
      </div>
      <div className="border-t border-white/10 bg-slate-950/70 px-3 pt-1">
        <p aria-live="polite" className="px-1 py-1 text-sm leading-5 text-slate-100 sm:hidden">
          {note}
        </p>
        <Oscilloscope mode={mode} effect={effect} live={rig.pressed} />
      </div>
      <ControlBar className="space-y-2 !border-t-0 !pt-1">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Segmented
            label="Output"
            value={id}
            options={waveModes.map(({ id: key, label }) => ({ id: key, label }))}
            onChange={pick}
          />
          <div className="min-w-48 flex-1">
            <Slider
              label="Effect"
              value={effect}
              min={0.5}
              max={10}
              step={0.5}
              text={effect.toFixed(1)}
              onChange={setEffect}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <PedalButton bench={bench} drive={drive} tone={cutting ? 'yellow' : 'blue'}>
            {cutting ? 'Hold the yellow pedal' : 'Hold the blue pedal'}
          </PedalButton>
          <MotionControl value={motion} onChange={setMotion} bench={bench} />
          <StageButton onClick={() => fresh({ tumor: TUMOR })}>New tissue</StageButton>
        </div>
      </ControlBar>
    </>
  )
}

export function WaveformsLesson() {
  return (
    <LessonFrame course={course} id="waveforms" stage={<WaveformStage />}>
      <p>
        Yellow pedal cuts, blue pedal coagulates. Behind both is the same current. What differs is
        how high the voltage peaks, and how much of the time it is on.
      </p>
      <h2>200 volts is the border</h2>
      <p>
        Above about 200 V peak, sparks jump from metal to tissue. Each one boils a few cells. Below
        it no spark can form, and tissue only warms.
      </p>
      <h2>Continuous or interrupted</h2>
      <ul>
        <li>
          <strong>Continuous, above 200 V:</strong> it cuts. The wire glides, the edge stays thin
          and may bleed.
        </li>
        <li>
          <strong>Interrupted, with high peaks:</strong> it coagulates. The wave is on for only a
          small part of the time, and heat spreads in the pauses.
        </li>
        <li>
          <strong>Continuous, below 200 V:</strong> it coagulates too, without sparks or char. It
          goes deep while the surface stays white: in pig liver 1.8 mm in 1 second and 3.4 mm in 5.
          At the wall, count seconds.
        </li>
      </ul>
      <p>
        The <strong>crest factor</strong>, peak divided by effective voltage, tells them apart. A
        cutting wave has about 1.6. Coagulation with sparks has about 6 to 8.
      </p>
      <h2>Effect, not watts</h2>
      <p>
        Older generators and most airway texts use watts: 20 to 40 W to start. Some newer ones, such
        as the Erbe VIO 3, are set by <strong>effect</strong>, which holds the voltage. The
        generator then gives as many watts as the tissue takes. So never carry a watt number over to
        an effect scale.
      </p>
      <h2>Try this</h2>
      <ol>
        <li>Soft coagulation: hold still until the current has done its work. Look for char.</li>
        <li>Cut: paint slowly, then fast. Compare the rim beside the cut.</li>
        <li>Dry cut at the same pace: the rim is thicker.</li>
        <li>Forced coagulation: count how soon the surface turns black.</li>
      </ol>
      <Check {...waveCheck} />
    </LessonFrame>
  )
}
