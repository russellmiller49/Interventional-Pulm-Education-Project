import { useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import type { SceneLabel } from '@/features/procedure-course/stage/label'
import type { View } from '@/features/procedure-course/stage/Stage'

import { circuitCheck, padState, type PadType } from '../content/circuit'
import { course } from '../content/course'
import {
  type Contact,
  type Currents,
  type PadSiteId,
  padSites,
  underPad,
  useCurrents,
} from '../engine/currents'
import { BenchFallback } from '../scene/Bench'
import { BodyScene } from '../scene/BodyScene'
import { HoldButton, Readout, Verdict } from './benchKit'

const LOOKS = [
  { id: 'patient', label: 'Whole patient' },
  { id: 'pad', label: 'The pad' },
] as const
type Look = (typeof LOOKS)[number]['id']

const times = (value: number) => (value === 1 ? '1 ×' : `${value} ×`)

function Circuit({ data }: { data: Currents }) {
  const [siteId, setSite] = useState<PadSiteId>('thigh-left')
  const [contact, setContact] = useState<Contact>('1.0')
  const [type, setType] = useState<PadType>('split')
  const [look, setLook] = useState<Look>('patient')
  const [down, setDown] = useState(false)
  const still = useReducedMotion()
  const site = data.sites[siteId]
  const state = padState(type, contact)
  const on = down && state.allowed
  const { density, heat } = underPad(contact)
  const view = useMemo<View>(() => {
    const behind = site.out[2] < -0.5
    if (look === 'pad')
      return {
        position: [site.out[0] * 1.2 + 0.35, site.out[1] + 0.42, site.out[2]],
        target: site.middle,
      }
    return { position: [behind ? 0.75 : 0.18, 0.12, behind ? -1 : 1], target: [0, -190, 0] }
  }, [look, site])
  const labels: SceneLabel[] =
    look === 'pad'
      ? []
      : [
          { text: 'Probe on the tumor', at: data.tumor, dx: 40, dy: -56, tone: 'target' },
          { text: 'Return pad', at: site.middle, dx: site.middle[0] > 0 ? 70 : -70, dy: 24 },
        ]
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <BodyScene
          data={data}
          site={site}
          contact={contact}
          on={on}
          view={view}
          frame={look === 'pad' ? { width: 330, height: 260 } : { width: 700, height: 1420 }}
          labels={labels}
          still={still}
          label={`Patient with a return pad on the ${padSites[siteId].toLowerCase()}. Current ${on ? 'flows' : 'does not flow'} between a probe in the left main bronchus and the pad.`}
          fallback={
            <BenchFallback>
              The 3D view cannot run in this browser. The readings still show how the density under
              the pad rises when it comes loose.
            </BenchFallback>
          }
        />
        <Readout
          rows={[
            { label: 'Pad in contact', value: `${Number(contact) * 100}%` },
            { label: 'Current density under it', value: times(density) },
            { label: 'Heat in the skin', value: times(heat), strong: true },
            { label: 'Density at the probe tip', value: 'about 6,000 ×' },
          ]}
        />
        <p
          className={`absolute left-3 top-[6.5rem] flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-semibold sm:left-auto sm:right-3 sm:top-3 sm:px-4 sm:py-2 ${
            type === 'split' && contact !== '1.0'
              ? 'bg-rose-950/90 text-rose-100'
              : 'bg-emerald-950/90 text-emerald-100'
          }`}
        >
          <span
            aria-hidden
            className={`size-3 rounded-full ${type === 'split' && contact !== '1.0' ? 'bg-rose-400' : 'bg-emerald-400'}`}
          />
          {type === 'split' && contact !== '1.0' ? 'Pad light red' : 'Pad light green'}
        </p>
        <Verdict text={state.text} tone={state.tone} />
      </div>
      <ControlBar className="space-y-2">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <HoldButton onChange={setDown}>Hold the pedal</HoldButton>
          <Segmented label="Look at" value={look} options={[...LOOKS]} onChange={setLook} />
          <Segmented
            label="Pad"
            value={type}
            options={[
              { id: 'split', label: 'Split pad' },
              { id: 'single', label: 'Single plate' },
            ]}
            onChange={setType}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Segmented
            label="Pad site"
            value={siteId}
            options={(Object.keys(padSites) as PadSiteId[]).map((id) => ({
              id,
              label: padSites[id],
            }))}
            onChange={setSite}
          />
          <Segmented
            label="Contact"
            value={contact}
            options={[
              { id: '1.0', label: 'Flat' },
              { id: '0.5', label: 'Half off' },
              { id: '0.25', label: 'Three quarters off' },
            ]}
            onChange={(id) => {
              setContact(id)
              if (id !== '1.0') setLook('pad')
            }}
          />
        </div>
      </ControlBar>
    </>
  )
}

export function CircuitLesson() {
  const { data, failed } = useCurrents()
  return (
    <LessonFrame
      course={course}
      id="circuit"
      stage={
        data ? (
          <Circuit data={data} />
        ) : (
          <p className="grid h-full place-items-center text-sm text-slate-300">
            {failed ? 'The current paths did not load. Reload the page.' : 'Loading the patient…'}
          </p>
        )
      }
    >
      <p>
        Monopolar current makes a round trip: generator, probe, patient, pad, generator. The same
        current passes the probe and the pad. Only the area differs.
      </p>
      <h2>Small area, big heat</h2>
      <p>
        Heat follows the <strong>square</strong> of current density. Halve the width of the contact
        and the density rises 4 times, the heat 16 times. That is why a 2 mm probe kills tissue and
        a pad as large as your hand does not.
      </p>
      <h2>Then let the pad come loose</h2>
      <p>
        Take half of the pad off the skin and watch the color of what is left. The density doubles,
        the heat is four times higher, and it gathers along the edge that faces the chest.
      </p>
      <ul>
        <li>
          <strong>Use a split pad.</strong> The generator compares the two halves and stops when
          they differ. A single plate cannot be checked.
        </li>
        <li>
          <strong>Long edge toward the chest,</strong> flat on muscle with good blood flow. Dry
          skin, no hair, no creases, no scar.
        </li>
        <li>
          <strong>Look again after every turn of the patient.</strong> A green light can carry a
          message: read it.
        </li>
      </ul>
      <h2>Current takes every path</h2>
      <p>
        It spreads through the whole chest, and most of it passes through blood and muscle rather
        than lung. Move the pad and see which organs lie on the way.
      </p>
      <p>
        Metal is a shortcut. Keep a rigid probe at least 1 to 2 cm beyond the barrel, and never
        touch a metal stent with it.
      </p>
      <h2>Bipolar: both poles at the tip</h2>
      <p>
        Here the current only crosses the tissue between two electrodes on one instrument. It needs
        no pad and stays out of the chest. Most instruments for the bronchoscope, argon included,
        are monopolar, so ask what you have before you count on it.
      </p>
      <h2>Why it does not stimulate the heart</h2>
      <p>
        Household current turns 50 or 60 times a second and makes muscle contract. A generator turns
        about 350,000 times a second, too fast for nerve and muscle to follow. If a muscle twitches,
        look for a loose or broken connection.
      </p>
      <Check {...circuitCheck} />
    </LessonFrame>
  )
}
