import { useCallback, useState } from 'react'

import { ControlBar, Slider, StageButton } from '@/features/procedure-course/lesson/controls'
import { cn } from '@/lib/cn'

import { laserGoals } from '../content/labs'
import { laserVerdict } from '../content/verdicts'
import { type LaserId, laserOf, lasers } from '../engine/lasers'
import { density, lightOf, reach, spotRadius, tissues } from '../engine/optics'
import type { Motion } from '../engine/rig'
import {
  mm,
  MotionControl,
  PedalButton,
  Readout,
  useBench,
  useHand,
  Verdict,
} from '../lessons/benchKit'
import { DensityGauge } from '../lessons/DensityGauge'
import { Bench, BenchFallback } from '../scene/Bench'
import { GoalList, Group, LabFrame, useGoals } from './LabFrame'

const NONE = {}

export function LaserLab() {
  const [id, setId] = useState<LaserId>('ndyag')
  const laser = laserOf(id)
  const [power, setPower] = useState(laser.power)
  const [gap, setGap] = useState(10)
  const [motion, setMotion] = useState<Motion>('still')
  const bench = useBench(laserGoals[0].tissue, 'fiber')
  const { rig, move } = bench
  const { goal, index, done, state, said, report, renew } = useGoals(laserGoals, bench, NONE)
  useHand(bench, { gap, spot: spotRadius(gap), color: laser.tint })
  const drive = useCallback(
    () => lightOf(laser.nm, power, gap, goal.kind),
    [gap, goal.kind, laser.nm, power],
  )
  const light = reach(laser.nm, tissues[goal.kind].blood)
  const bloody = rig.block.film.some((film) => film > 0.02)
  return (
    <LabFrame
      stage={
        <>
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <Bench
              rig={rig}
              report={report}
              onGrab={move}
              room={17}
              label={`${laser.name} fiber ${gap} mm above the tissue. Dead tissue reaches ${mm(state.depth)}, and the crater is ${mm(state.crater)} deep.`}
              fallback={
                <BenchFallback>
                  The 3D view cannot run in this browser. The readings and the message still show
                  what each laser does.
                </BenchFallback>
              }
            />
            <Readout
              rows={[
                { label: 'Pedal down', value: `${state.onTime.toFixed(1)} s` },
                { label: 'Crater', value: mm(state.crater) },
                { label: 'Dead tissue, deep', value: mm(state.depth), strong: true },
              ]}
            />
            <div className="absolute right-3 top-3 hidden w-[min(56%,28rem)] rounded-xl bg-slate-950/80 px-5 pb-3 pt-2 sm:block">
              <DensityGauge value={density(power, gap)} />
            </div>
            <Verdict {...(said ?? laserVerdict(state))} />
          </div>
          <ControlBar className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <PedalButton bench={bench} drive={drive} />
            <MotionControl value={motion} onChange={setMotion} bench={bench} />
            {bloody && (
              <StageButton
                onClick={() => {
                  rig.rinse()
                  report()
                }}
              >
                Rinse and suction
              </StageButton>
            )}
            <StageButton strong={Boolean(said)} onClick={() => renew()}>
              New tissue
            </StageButton>
          </ControlBar>
        </>
      }
      panel={
        <>
          <GoalList goals={laserGoals} index={index} done={done} onPick={renew} />
          <Group title="Laser">
            <div className="grid grid-cols-4 gap-1.5">
              {lasers.map(({ id: key, name, nm, power: usual }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={key === id}
                  onClick={() => {
                    setId(key)
                    setPower(usual)
                  }}
                  className={cn(
                    'rounded-lg border px-1 py-1.5 text-center text-xs font-semibold leading-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                    key === id
                      ? 'border-cyan-300 bg-cyan-300/15 text-white'
                      : 'border-white/15 text-slate-200 hover:border-white/40',
                  )}
                >
                  {name.replace(' 980', '').replace(' 1470', '')}
                  <span className="block font-normal tabular-nums text-slate-400">
                    {nm.toLocaleString('en-US')} nm
                  </span>
                </button>
              ))}
            </div>
          </Group>
          <div className="space-y-2">
            <Slider
              label="Power"
              value={power}
              min={2}
              max={40}
              text={`${power} W`}
              onChange={setPower}
            />
            <Slider
              label="Fiber to tissue"
              value={gap}
              min={2}
              max={16}
              text={`${gap} mm`}
              onChange={setGap}
            />
            <p className="text-xs leading-4 text-slate-300">
              Here the beam points straight at the wall, the worst case. In the airway you fire
              along it.
            </p>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm leading-5 text-slate-300">
            {[
              ['Usual power', laser.usual],
              ['Reaches, pulse after pulse', laser.depth],
              ['Used for', laser.use],
              [
                'Light in this tissue',
                `down to a third at ${light < 0.095 ? light.toFixed(2) : light.toFixed(1)} mm`,
              ],
              ['Eye at risk', laser.eye],
            ].map(([name, value]) => (
              <div key={name} className="contents">
                <dt>{name}</dt>
                <dd className="font-medium text-white">{value}</dd>
              </div>
            ))}
          </dl>
        </>
      }
    />
  )
}
