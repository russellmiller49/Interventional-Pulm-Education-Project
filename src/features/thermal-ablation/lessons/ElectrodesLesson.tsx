import { useCallback, useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import type { SceneSpec } from '@/features/therapeutic-bronchoscopy/airway/scene'
import { type Site, sideOf, sites } from '@/features/therapeutic-bronchoscopy/airway/site'
import { add, clamp, pathTo, type Vec3 } from '@/features/therapeutic-bronchoscopy/airway/space'
import { tumorOf } from '@/features/therapeutic-bronchoscopy/airway/Stage'
import { TumorPiece } from '@/features/therapeutic-bronchoscopy/airway/TumorMesh'
import { AirwayLab } from '@/features/therapeutic-bronchoscopy/lessons/AirwayLab'
import { LessonTable } from '@/features/therapeutic-bronchoscopy/lessons/LessonTable'
import { StageTabs } from '@/features/therapeutic-bronchoscopy/lessons/StageTabs'
import { StepText } from '@/features/therapeutic-bronchoscopy/lessons/StepText'
import type { TissueEdit } from '@/features/therapeutic-bronchoscopy/tissue/tumor'

import { course } from '../content/course'
import { electrodeCheck, electrodeUses, snareRest, snareSteps } from '../content/snare'
import { contactVerdict } from '../content/verdicts'
import { electrodes, modeOf, output } from '../engine/generator'
import { Bench, BenchFallback } from '../scene/Bench'
import { SnareLoop } from '../scene/SnareLoop'
import { findings, mm, PedalButton, Readout, useBench, useHand, Verdict } from './benchKit'

const site: Site = { ...sites.trachea, id: 'trachea-stalk', side: -90 }
const TUMOR = { kind: 'polyp', half: 12, seed: 3 } as const
const framing = {
  target: [0, 38, 0] as Vec3,
  width: 62,
  height: 66,
  from: [0.66, 0.2, 0.8] as Vec3,
}

/** Everything on the lumen side of the wire comes away; what is left is the foot of the stalk. */
function plan() {
  const tumor = tumorOf({ ...TUMOR, site })
  const frame = pathTo(site.path).at(site.at)
  const toward = sideOf(frame, site.side)
  const at = add(frame.at, toward, -22)
  const radius = 22 + frame.radius * 0.6
  const stalk = add(frame.at, toward, frame.radius * 0.72)
  const cooked = (burn: number) => [{ at: stalk, radius: 4.4 * clamp(burn) }]
  const spec: SceneSpec = {
    site,
    half: 14,
    tumor: TUMOR,
    tool: 'snare',
    edit: (pose): TissueEdit => ({
      grow: pose.grow,
      blanched: cooked(pose.burn),
      removed: pose.bites > 0.5 ? [{ at, radius }] : undefined,
    }),
  }
  const inside = (p: Vec3) => Math.hypot(...add(p, at, -1)) - radius + 0.3
  const done = { grow: 0.74, blanched: cooked(1) }
  return { spec, cut: tumor.piece(inside, true, done), whole: tumor.piece(inside, false, done) }
}

function SnareStage({ step, onStep }: { step: number; onStep: (step: number) => void }) {
  const { spec, cut, whole } = useMemo(() => plan(), [])
  const path = pathTo(site.path)
  return (
    <AirwayLab
      rest={snareRest}
      steps={snareSteps}
      step={step}
      onStep={onStep}
      spec={spec}
      framing={framing}
      extras={({ store, uniforms, cut: section }) => (
        <>
          <SnareLoop store={store} site={site} />
          <TumorPiece
            shape={section ? cut : whole}
            store={store}
            uniforms={uniforms}
            inside={!section}
            place={({ bites, drawn }) =>
              bites > 0.5 && drawn < 150
                ? add(path.at(site.at - drawn).at, path.at(site.at).at, -1)
                : null
            }
          />
        </>
      )}
    />
  )
}

const TUMOR_DEPTH = 1.5
const mode = modeOf('forcedCOAG')

function ProbeStage() {
  const bench = useBench({ tumor: TUMOR_DEPTH }, 'probe')
  const { rig, report, move, fresh } = bench
  useHand(bench, { gap: 0 })
  const drive = useCallback<Parameters<typeof PedalButton>[0]['drive']>(
    (hand, block, on) => output(mode, 1.2, electrodes.probe, hand, block, on).source,
    [],
  )
  const found = findings(rig)
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Bench
          rig={rig}
          report={report}
          onGrab={move}
          room={8}
          label={`Blunt probe on the base of a tumor. Dead tissue reaches ${mm(found.depth)} after ${rig.block.onTime.toFixed(1)} s.`}
          fallback={
            <BenchFallback>
              The 3D view cannot run in this browser. The text gives the depth of a contact probe
              after 1, 2, 3 and 5 seconds.
            </BenchFallback>
          }
        />
        <Readout
          rows={[
            { label: 'This touch', value: `${rig.on.toFixed(1)} s` },
            { label: 'Dead tissue, deep', value: mm(found.depth), strong: true },
          ]}
        />
        <Verdict {...contactVerdict(found)} />
      </div>
      <ControlBar className="flex flex-wrap items-center gap-3">
        <PedalButton bench={bench} drive={drive} tone="blue">
          Hold the coagulation pedal
        </PedalButton>
        <StageButton onClick={() => fresh({ tumor: TUMOR_DEPTH })}>New tissue</StageButton>
        <p className="text-sm text-slate-300">Drag the probe to a new place.</p>
      </ControlBar>
    </>
  )
}

export function ElectrodesLesson() {
  const [view, setView] = useState<'snare' | 'probe'>('snare')
  const [step, setStep] = useState(0)
  return (
    <LessonFrame
      course={course}
      id="electrodes"
      stage={
        <>
          <StageTabs
            label="Electrode"
            value={view}
            options={[
              { id: 'snare', label: 'Snare a stalk' },
              { id: 'probe', label: 'Touch with a probe' },
            ]}
            onChange={setView}
          />
          {view === 'snare' ? <SnareStage step={step} onStep={setStep} /> : <ProbeStage />}
        </>
      }
    >
      <p>
        The generator makes the current. The electrode decides where it is dense enough to do
        something. Match its shape to the lesion.
      </p>
      {view === 'snare' ? (
        <StepText steps={snareSteps} step={step} />
      ) : (
        <p>
          Touch first, then press. One or two seconds, look, and move on. With contact cautery the
          white you see matches the depth well, unlike the Nd:YAG laser.
        </p>
      )}
      <h2>Four electrodes</h2>
      <LessonTable>
        <thead>
          <tr>
            <th>Tool</th>
            <th>Lesion</th>
            <th>How</th>
            <th>Watch for</th>
          </tr>
        </thead>
        <tbody>
          {electrodeUses.map(({ name, lesion, how, care }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{lesion}</td>
              <td>{how}</td>
              <td>{care}</td>
            </tr>
          ))}
        </tbody>
      </LessonTable>
      <h2>Before every burst</h2>
      <ul>
        <li>Clear blood and mucus. They carry the current away from the target.</li>
        <li>Keep the metal clear of the bronchoscope, the barrel and any stent.</li>
        <li>Start at 20 to 40 W and adjust to what you see.</li>
      </ul>
      <Check {...electrodeCheck} />
    </LessonFrame>
  )
}
