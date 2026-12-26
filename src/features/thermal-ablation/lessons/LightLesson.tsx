import { useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'

import { course } from '../content/course'
import { lightCheck, lightNotes } from '../content/light'
import { type LaserId, laserOf } from '../engine/lasers'
import { type TissueKind, tissues } from '../engine/optics'
import { fly } from '../engine/photons'
import { Bench, BenchFallback } from '../scene/Bench'
import { PhotonPaths } from '../scene/PhotonPaths'
import { Readout, useBench, useHand } from './benchKit'
import { SpectrumChart } from './SpectrumChart'

const TUMOR = 9
const small = (value: number) =>
  value < 0.1 ? 'under 0.1 mm' : value > 14.5 ? 'over 14 mm' : `${value.toFixed(1)} mm`

function LightStage() {
  const [id, setId] = useState<LaserId>('ndyag')
  const [kind, setKind] = useState<TissueKind>('mucosa')
  const laser = laserOf(id)
  const still = useReducedMotion()
  const bench = useBench({ tumor: TUMOR }, 'fiber')
  useHand(bench, { gap: 4, spot: 0.9, aim: laser.tint, color: laser.tint })
  const flight = useMemo(() => fly(laser.nm, kind), [kind, laser.nm])
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Bench
          rig={bench.rig}
          report={bench.report}
          guide={false}
          room={5}
          label={`Paths of photons from a ${laser.name} laser at ${laser.nm} nm in tumor. Half of the light that stays is absorbed within ${small(flight.half)}, and ${Math.round(flight.returned * 100)}% comes back out.`}
          fallback={
            <BenchFallback>
              The 3D view cannot run in this browser. The curves below show how strongly each laser
              is absorbed: the higher the curve, the shallower the light.
            </BenchFallback>
          }
        >
          <PhotonPaths flight={flight} tint={laser.tint} tumor={TUMOR} still={still} />
        </Bench>
        <Readout
          rows={[
            { label: `${laser.name}, wavelength`, value: `${laser.nm.toLocaleString('en-US')} nm` },
            { label: 'Half absorbed within', value: small(flight.half), strong: true },
            { label: 'Nine tenths within', value: small(flight.most), strong: true },
            { label: 'Sent back out', value: `${Math.round(flight.returned * 100)}%` },
          ]}
        />
        <p
          aria-live="polite"
          className="absolute inset-x-3 bottom-3 rounded-xl bg-slate-950/80 px-4 py-3 text-sm leading-5 text-white sm:bottom-auto sm:left-auto sm:top-3 sm:max-w-[17rem]"
        >
          {lightNotes[id]}
        </p>
      </div>
      <div className="border-t border-white/10 bg-slate-950/70 px-3 pt-2">
        <SpectrumChart laser={laser} onChange={setId} />
      </div>
      <ControlBar className="flex flex-wrap items-center gap-x-6 gap-y-2 !border-t-0 !pt-1">
        <Segmented
          label="Tissue"
          value={kind}
          options={(Object.keys(tissues) as TissueKind[]).map((key) => ({
            id: key,
            label: `${tissues[key].label} tissue`,
          }))}
          onChange={setKind}
        />
        <p className="text-sm text-slate-300">Drag along the curves to change the laser.</p>
      </ControlBar>
    </>
  )
}

export function LightLesson() {
  return (
    <LessonFrame course={course} id="light" stage={<LightStage />}>
      <p>
        A laser does nothing until something in the tissue absorbs its light. In the airway that is
        water or blood, and the wavelength decides which.
      </p>
      <p>
        Each thread on the stage is one photon. It flies, bounces off cells and fibers, and ends as
        heat where a dot appears, or finds its way back out.
      </p>
      <h2>Absorbed strongly: it cuts</h2>
      <p>
        At 1,470 nm and beyond, water stops most of the light within half a millimeter. The energy
        lands in a thin layer, which vaporizes. CO₂, thulium and Ho:YAG lasers act within about 1
        mm, so they are precise. CO₂ closes only small vessels. Thulium and Ho:YAG leave a thin
        coagulated rim that stops bleeding at the surface. From the surface none of them reaches the
        vessels deep in a bulky tumor.
      </p>
      <h2>Absorbed weakly: it coagulates</h2>
      <p>
        At 980 and 1,064 nm most photons bounce many times before anything absorbs them. The light
        fills a volume several millimeters across and warms all of it. This is why the Nd:YAG laser
        stops bleeding deep in a tumor, and why you cannot see its depth from the surface.
      </p>
      <h2>Color changes the depth</h2>
      <p>
        Switch between pale and vascular tissue. Blood takes up near infrared light, so it goes
        deepest in pale tissue: scar, necrotic tumor, bloodless mucosa. Char is blacker still. It
        stops the beam at the surface, and the surface burns.
      </p>
      <Check {...lightCheck} />
    </LessonFrame>
  )
}
