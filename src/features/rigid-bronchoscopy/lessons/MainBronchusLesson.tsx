'use client'

import { useEffect, useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, Slider } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { cn } from '@/lib/cn'

import { rigidCourse } from '../course/course'
import { Gas } from '../scene/Gas'
import { workStore } from '../scene/workPose'
import { WorkScene, WorkTelescope } from '../scene/WorkScene'
import { barrelInBronchus, yawOf } from '../sim/bronchus'
import { DEFAULT_SETTINGS, DRIVES, RATES, type Settings } from '../sim/ventilation'
import { useLungs } from './useLungs'
import { LungReadings } from './VentilationLesson'

export function MainBronchusLesson() {
  const still = useReducedMotion()
  const [head, setHead] = useState(0)
  const [wanted, setWanted] = useState(-34)
  const [mode, setMode] = useState<'closed' | 'jet'>('closed')
  const [store] = useState(() => workStore({ depth: -34 }))
  const { depth, tip, blocked } = barrelInBronchus(head, wanted)

  const settings = useMemo<Settings>(
    () => ({
      ...DEFAULT_SETTINGS,
      mode,
      tip,
      capped: mode === 'closed',
      packed: mode === 'closed',
      rate: RATES[mode].start,
      drive: DRIVES.jet.start,
    }),
    [mode, tip],
  )
  const { reading, gas } = useLungs(settings, store, still)
  useEffect(() => {
    const yaw = yawOf(head)
    store.patch({ depth, yaw })
  }, [depth, head, store])

  const message = blocked
    ? {
        bad: true,
        title: 'The barrel meets the carina',
        text: 'It is straight and the bronchus is not in line with it. Withdraw a little and turn the head away from the side you want.',
      }
    : tip === 'trachea'
      ? Math.abs(head) < 12
        ? {
            bad: false,
            title: 'In the trachea',
            text: 'Carina ahead. Choose a side and turn the head to the other.',
          }
        : {
            bad: false,
            title: `Lined up with the ${head > 0 ? 'right' : 'left'} main bronchus`,
            text: 'Keep the lumen in the center and advance with small turning movements.',
          }
      : mode === 'jet'
        ? {
            bad: true,
            title: `In the ${tip} main bronchus, on a jet`,
            text: `The ${tip === 'right' ? 'left' : 'right'} lung gets almost nothing. Work briefly, then come back above the carina.`,
          }
        : {
            bad: false,
            title: `In the ${tip} main bronchus, closed circuit`,
            text: `The side holes lie in the trachea and ventilate the ${tip === 'right' ? 'left' : 'right'} lung.`,
          }

  return (
    <LessonFrame
      course={rigidCourse}
      id="main-bronchus"
      stage={
        <>
          <div className="flex min-h-0 flex-1 flex-col sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(15rem,37%)]">
            <div className="relative min-h-0 flex-1 overflow-hidden max-sm:min-h-60">
              <WorkScene store={store} view="chest" lungs still={still}>
                {!still && <Gas store={store} gas={gas} />}
              </WorkScene>
              <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
                Patient’s right
              </p>
              <p className="pointer-events-none absolute bottom-2 right-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
                Patient’s left
              </p>
            </div>
            <div className="flex min-h-0 items-center gap-3 border-white/10 bg-slate-950/45 p-3 max-sm:border-t sm:flex-col sm:items-stretch sm:overflow-y-auto sm:border-l">
              <div className="mx-auto w-36 shrink-0 sm:w-full sm:max-w-[min(100%,42vh)]">
                <WorkTelescope store={store} />
              </div>
              <div className="min-w-0 flex-1 space-y-3 self-stretch sm:flex-none">
                <div className="max-sm:hidden">
                  <LungReadings reading={reading} />
                </div>
                <p
                  aria-live="polite"
                  className={cn(
                    'rounded-xl border px-3 py-2 text-sm leading-5',
                    message.bad
                      ? 'border-rose-300/40 bg-rose-950/70 text-rose-50'
                      : 'border-cyan-300/30 bg-cyan-950/60 text-cyan-50',
                  )}
                >
                  <strong className="block">{message.title}</strong>
                  {message.text}
                </p>
              </div>
            </div>
          </div>
          <ControlBar className="space-y-2">
            <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
              <Slider
                label="Patient’s head"
                min={-60}
                max={60}
                step={5}
                value={head}
                text={
                  head === 0
                    ? 'Straight ahead'
                    : `Turned ${Math.abs(head)}° to the ${head > 0 ? 'left' : 'right'}`
                }
                onChange={setHead}
              />
              <Slider
                label="Depth of the tip"
                min={-50}
                max={30}
                value={wanted}
                text={
                  depth < 0
                    ? `${(-depth / 10).toFixed(1)} cm above the carina`
                    : `${(depth / 10).toFixed(1)} cm beyond the carina`
                }
                onChange={setWanted}
              />
            </div>
            <Segmented
              label="Ventilation"
              value={mode}
              options={[
                { id: 'closed', label: 'Closed circuit' },
                { id: 'jet', label: 'Manual jet' },
              ]}
              onChange={setMode}
            />
          </ControlBar>
        </>
      }
    >
      <p>
        Enter the right main bronchus, then the left. Switch between the closed circuit and the jet
        in each, and watch the other lung.
      </p>
      <h2>Turn the head, not the wrist</h2>
      <ol>
        <li>Find the carina first.</li>
        <li>
          Turn the head <strong>away</strong> from the target: left for the right main bronchus,
          right for the left. The handle goes with the head, so the tip swings the other way.
        </li>
        <li>
          Keep the lumen in the center, telescope inside the barrel, and advance with small turns.
        </li>
        <li>Check that the side holes are in the trachea.</li>
      </ol>
      <p>
        The left side needs more turn: its main bronchus leaves the trachea at the wider angle and
        is longer, about 5 cm. The right is short, about 1.5–2.5 cm to the upper lobe. A barrel
        pushed into the bronchus intermedius closes off the right upper lobe.
      </p>
      <h2>The other lung</h2>
      <ul>
        <li>
          <strong>Closed circuit:</strong> gas leaves through the side holes and fills it.
        </li>
        <li>
          <strong>Jet:</strong> gas runs down the axis and does not turn corners. Count this as
          one-lung ventilation.
        </li>
        <li>If saturation is marginal, go back to the trachea between maneuvers.</li>
      </ul>
      <h2>If the neck will not turn</h2>
      <p>
        Do not use the barrel to straighten the bronchus. Keep it in the trachea and pass the
        flexible scope, with its own tools, through it.
      </p>
      <Check
        prompt="Jet ventilation. You enter the left main bronchus to core a tumor. Two minutes later SpO₂ falls from 97 to 85%. What do you do first?"
        options={[
          {
            text: 'Raise the driving pressure',
            why: 'It drives more gas into the lung that is already ventilated.',
          },
          {
            text: 'Give a paralytic',
            why: 'Nothing here suggests that the patient is resisting the jet.',
          },
          {
            text: 'Withdraw the tip above the carina',
            why: 'The barrel’s position is the commonest cause and takes a second to change. Then suction, look at both sides, check gas delivery, and think of a pneumothorax.',
          },
          {
            text: 'Call for a chest radiograph',
            why: 'It costs minutes. You can see and change the likely cause now.',
          },
        ]}
        answer={2}
      />
    </LessonFrame>
  )
}
