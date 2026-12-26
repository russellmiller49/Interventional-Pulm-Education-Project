import { useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import type { View } from '@/features/procedure-course/stage/Stage'

import { course } from '../content/course'
import { devicesCheck, deviceVerdict } from '../content/devices'
import { type Currents, type PadSiteId, padSites, useCurrents } from '../engine/currents'
import { DeviceSim, type DeviceSetup, type DeviceState, deviceState } from '../engine/device'
import { BenchFallback } from '../scene/Bench'
import { BodyScene } from '../scene/BodyScene'
import { HoldButton, Verdict } from './benchKit'
import { DeviceStrip } from './DeviceStrip'

const FRONT: View = { position: [0.3, 0.12, 1], target: [10, 20, 0] }
const PATIENTS = [
  { id: 'pacemaker', label: 'Pacemaker' },
  { id: 'icd', label: 'Defibrillator' },
] as const

function Devices({ data }: { data: Currents }) {
  const [siteId, setSite] = useState<PadSiteId>('thigh-right')
  const [setup, setSetup] = useState<DeviceSetup>({ kind: 'icd', dependent: true, plan: 'none' })
  const [sim, setSim] = useState(() => new DeviceSim(setup))
  const [state, setState] = useState<DeviceState>(() => deviceState(sim))
  const [down, setDown] = useState(false)
  const still = useReducedMotion()
  const change = (next: Partial<DeviceSetup>) => {
    const made = { ...setup, ...next }
    const started = new DeviceSim(made)
    setSetup(made)
    setSim(started)
    setState(deviceState(started))
  }
  const site = data.sites[siteId]
  const most = useMemo(() => Math.max(...Object.values(data.sites).map((s) => s.near)), [data])
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <BodyScene
          data={data}
          site={site}
          contact="1.0"
          on={down}
          device
          view={FRONT}
          frame={{ width: 470, height: 400 }}
          still={still}
          labels={[
            {
              text: setup.kind === 'icd' ? 'Defibrillator' : 'Pacemaker',
              at: data.can,
              dx: 60,
              dy: -34,
            },
            { text: 'Probe', at: data.tumor, dx: -70, dy: -52, tone: 'target' },
            { text: 'Tip of the lead', at: data.lead[data.lead.length - 1], dx: 34, dy: 30 },
          ]}
          label={`Patient with a ${setup.kind === 'icd' ? 'defibrillator' : 'pacemaker'} on the left chest and a pad on the ${padSites[siteId].toLowerCase()}. Current from the left main bronchus passes the lead in the right ventricle.`}
          fallback={
            <BenchFallback>
              The 3D view cannot run in this browser. The monitor below still shows what cautery
              does to the device.
            </BenchFallback>
          }
        />
        <div className="absolute left-3 top-3 w-48 rounded-xl bg-slate-950/80 px-3 py-2 text-xs text-slate-200 sm:w-60 sm:px-4 sm:py-3 sm:text-sm">
          <p className="font-semibold text-white">Calculated noise on the lead</p>
          <ul className="mt-1.5 space-y-1 sm:mt-2 sm:space-y-1.5">
            {(Object.keys(padSites) as PadSiteId[]).map((id) => (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={id === siteId}
                  onClick={() => setSite(id)}
                  className="flex w-full items-center gap-2 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <span className={id === siteId ? 'w-24 font-semibold text-cyan-200' : 'w-24'}>
                    {padSites[id]}
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                    <span
                      className={`block h-full rounded-full ${id === siteId ? 'bg-cyan-300' : 'bg-slate-400'}`}
                      style={{ width: `${(data.sites[id].near / most) * 100}%` }}
                    />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <Verdict {...deviceVerdict(setup, state, down)} />
      </div>
      <div className="border-t border-white/10 bg-slate-950/70">
        <DeviceStrip sim={sim} down={down} onState={setState} />
      </div>
      <ControlBar className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <HoldButton onChange={setDown}>Hold the pedal</HoldButton>
        <Segmented
          label="Device"
          value={setup.kind}
          options={[...PATIENTS]}
          onChange={(kind) => change({ kind })}
        />
        <Segmented
          label="Own rhythm"
          value={setup.dependent ? 'paced' : 'own'}
          options={[
            { id: 'paced', label: 'Needs every paced beat' },
            { id: 'own', label: 'Own heartbeat' },
          ]}
          onChange={(id) => change({ dependent: id === 'paced' })}
        />
        <Segmented
          label="Your plan"
          value={setup.plan}
          options={[
            { id: 'none', label: 'No plan' },
            { id: 'magnet', label: 'Magnet' },
            { id: 'program', label: 'Reprogram' },
          ]}
          onChange={(plan) => change({ plan })}
        />
      </ControlBar>
    </>
  )
}

export function DevicesLesson() {
  const { data, failed } = useCurrents()
  return (
    <LessonFrame
      course={course}
      id="devices"
      stage={
        data ? (
          <Devices data={data} />
        ) : (
          <p className="grid h-full place-items-center text-sm text-slate-300">
            {failed ? 'The current paths did not load. Reload the page.' : 'Loading the patient…'}
          </p>
        )
      }
    >
      <p>
        A pacing lead is an antenna in the heart. Monopolar current in a main bronchus passes a few
        centimeters from it, and the device cannot tell that noise from a heartbeat.
      </p>
      <h2>Two different hazards</h2>
      <ul>
        <li>
          <strong>It stops pacing.</strong> Noise looks like heartbeats, so the device waits. A
          patient without a rhythm of their own has no pulse until you let go.
        </li>
        <li>
          <strong>It shocks.</strong> To a defibrillator, noise that goes on looks like
          fibrillation.
        </li>
      </ul>
      <p>Hold the pedal in each patient. Then try the magnet, and then reprogramming.</p>
      <h2>What a magnet does</h2>
      <ul>
        <li>
          <strong>On a pacemaker:</strong> usually pacing at a fixed rate, as long as it stays
          there.
        </li>
        <li>
          <strong>On a defibrillator:</strong> no shocks. Pacing does <em>not</em> change.
        </li>
      </ul>
      <h2>What each patient needs</h2>
      <ul>
        <li>
          <strong>Any defibrillator:</strong> shocks off for every case with current in the airway,
          by programming or by a magnet that stays on. Short bursts are no substitute.
        </li>
        <li>
          <strong>Needs every paced beat:</strong> asynchronous pacing. A magnet does that on most
          pacemakers. On a defibrillator only programming does it, and no magnet replaces that.
        </li>
        <li>
          <strong>Pacemaker, but own rhythm:</strong> no change. Short bursts, a magnet within
          reach, and an eye on the pulse.
        </li>
      </ul>
      <h2>Plan it before the day</h2>
      <ol>
        <li>
          Which device, which model, when was it last checked, and does the patient depend on it?
        </li>
        <li>
          Can laser, cold, steel or a bipolar instrument do the job? None of them sends current
          through the chest.
        </li>
        <li>
          Pad where the path stays clear of generator and lead, more than 15 cm from the generator.
          A thigh is the usual choice. Try the right back here: the current then leaves away from
          the lead.
        </li>
        <li>External defibrillator in the room, pulse waveform on the screen.</li>
        <li>Bursts of 5 seconds or less, with several seconds between them.</li>
        <li>Check the device and restore its settings before monitoring ends.</li>
      </ol>
      <p>
        The bars show why the pad alone is not a plan. In a main bronchus you work so close to the
        heart that some noise reaches the lead from almost every pad site. In thoracic surgery, 45%
        of patients with a device had interference.
      </p>
      <Check {...devicesCheck} />
    </LessonFrame>
  )
}
