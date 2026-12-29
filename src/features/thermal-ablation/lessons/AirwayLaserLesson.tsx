import { useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { HIDDEN, type Pose } from '@/features/therapeutic-bronchoscopy/airway/pose'
import { toolRoute } from '@/features/therapeutic-bronchoscopy/airway/route'
import type { SceneSpec } from '@/features/therapeutic-bronchoscopy/airway/scene'
import { sites } from '@/features/therapeutic-bronchoscopy/airway/site'
import { add, clamp, dot, type Vec3 } from '@/features/therapeutic-bronchoscopy/airway/space'
import { tumorOf } from '@/features/therapeutic-bronchoscopy/airway/Stage'
import { TumorPiece } from '@/features/therapeutic-bronchoscopy/airway/TumorMesh'
import { AirwayLab } from '@/features/therapeutic-bronchoscopy/lessons/AirwayLab'
import { coreOf, wallPoint } from '@/features/therapeutic-bronchoscopy/lessons/scenes'
import { StepText } from '@/features/therapeutic-bronchoscopy/lessons/StepText'
import type { TissueEdit } from '@/features/therapeutic-bronchoscopy/tissue/tumor'

import { laserAirwayCheck, laserRest, laserSteps } from '../content/airwayLaser'
import { course } from '../content/course'

const site = sites.trachea
const TUMOR = { kind: 'polyp', half: 15, seed: 7 } as const
const CORE = 19

/** Where each pulse lands: the first tumor that the fiber points at. */
const SHOTS = [
  { reach: 5, aim: 0 },
  { reach: 4.4, aim: 75 },
  { reach: 1.6, aim: 0 },
  { reach: 4.4, aim: -75 },
  { reach: 2.5, aim: -150 },
]
function plan() {
  const tumor = tumorOf({ ...TUMOR, site })
  const face = SHOTS.map((shot): Vec3 => {
    const pose: Pose = { ...laserRest, cam: -35, tool: -24, ...shot }
    const { at, along } = toolRoute(site, pose)(0)
    return tumor.meet(at, along) ?? add(at, along, 10)
  })
  const base = [-7, 0, 7].map((along) => wallPoint(site, along, 0, 1))
  const marks = [...face.map((at) => ({ at, full: 5.4 })), ...base.map((at) => ({ at, full: 5 }))]
  const spec: SceneSpec = {
    site,
    half: 18,
    tumor: TUMOR,
    tool: 'laser',
    edit: (pose): TissueEdit => ({
      grow: pose.grow,
      blanched: marks.map(({ at, full }, i) => ({ at, radius: full * clamp(pose.burn - i) })),
      core: pose.core > HIDDEN + 20 ? coreOf(site, pose.core) : undefined,
    }),
  }
  const { from, along, radius, depth } = coreOf(site, CORE)
  const inside = (p: Vec3) => {
    const q = add(p, from, -1)
    const s = dot(q, along)
    return Math.max(Math.hypot(...add(q, along, -s)) - radius + 0.3, s - depth)
  }
  const cooked: TissueEdit = {
    grow: 1,
    blanched: marks.slice(0, 5).map(({ at, full }) => ({ at, radius: full })),
  }
  return {
    spec,
    along,
    cut: tumor.piece(inside, true, cooked),
    whole: tumor.piece(inside, false, cooked),
  }
}
const framing = { target: [0, 34, 0] as Vec3, width: 96, height: 112 }

export function AirwayLaserLesson() {
  const [step, setStep] = useState(0)
  const { spec, along, cut, whole } = useMemo(() => plan(), [])
  return (
    <LessonFrame
      course={course}
      id="airway-laser"
      stage={
        <AirwayLab
          rest={laserRest}
          steps={laserSteps}
          step={step}
          onStep={setStep}
          spec={spec}
          framing={framing}
          extras={({ store, uniforms, cut: section }) => (
            <TumorPiece
              shape={section ? cut : whole}
              store={store}
              uniforms={uniforms}
              inside={!section}
              place={({ core, lift }) =>
                core > HIDDEN + 20 && lift < 99 ? add([0, 0, 0], along, -lift) : null
              }
            />
          )}
        />
      }
    >
      <p>
        A tracheal tumor through a rigid bronchoscope, with an Nd:YAG laser. The order is always the
        same: see, coagulate, remove, then treat the base gently.
      </p>
      <StepText steps={laserSteps} step={step} />
      <h2>If yours is another laser</h2>
      <p>
        These rules come from the Nd:YAG laser, which has become hard to find in the United States.
      </p>
      <ul>
        <li>
          <strong>Diode, 980 nm:</strong> the same steps at about 20 W. It reaches 2 to 4 mm, and
          red tissue chars sooner.
        </li>
        <li>
          <strong>Thulium, Ho:YAG, CO₂:</strong> 4 to 20 W, and within about 1 mm. Use them for
          webs, granulation and thin tumor, with the fiber close to the tissue. They do not dry out
          a bulky tumor before you core it.
        </li>
        <li>
          <strong>Fiber touching the tissue:</strong> it cuts and burns more than it coagulates, and
          the tip has to be cleaned often.
        </li>
      </ul>
      <h2>When not to use it</h2>
      <ul>
        <li>
          <strong>Compression from outside.</strong> There is no tumor in the lumen to burn, only
          wall. Dilate and stent.
        </li>
        <li>
          <strong>No lumen you can find beyond the tumor.</strong>
        </li>
        <li>
          <strong>Oxygen that cannot come down to 40%.</strong> Use steel or cold.
        </li>
      </ul>
      <p>
        In 5,049 laser procedures, mostly through a rigid bronchoscope, 34 bled more than 250 mL and
        25 had a pneumothorax. Mortality was 0.3%.
      </p>
      <Check {...laserAirwayCheck} />
    </LessonFrame>
  )
}
