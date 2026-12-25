import { useCallback, useRef, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import {
  ControlBar,
  Segmented,
  Slider,
  StageButton,
} from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { cn } from '@/lib/cn'

import { usePedal } from '../block/usePedal'
import { type Firing, WallBlockStage } from '../block/WallBlock'
import { heatCheck, heatTools, type HeatId, verdict } from '../content/heat'
import { course } from '../course'
import { layerAt, ThermalBlock } from '../tissue/thermal'
import { BlockFallback } from './BlockFallback'

const targets = [
  { id: '0', label: 'Bare wall' },
  { id: '3', label: '3 mm of tumor' },
  { id: '8', label: '8 mm of tumor' },
] as const
type Target = (typeof targets)[number]['id']

function HeatLab() {
  const [tool, setTool] = useState<HeatId>('cautery')
  const [power, setPower] = useState(30)
  const [target, setTarget] = useState<Target>('0')
  const [block, setBlock] = useState(() => new ThermalBlock({ tumor: 0 }))
  const [, refresh] = useState(0)
  const firing = useRef<Firing>({ energy: 'cautery', power: 0 })
  const report = useCallback(() => refresh((n) => n + 1), [])
  const press = useCallback(
    (down: boolean) => {
      firing.current.power = down ? power : 0
      report()
    },
    [power, report],
  )
  const pedal = usePedal(press)
  const fresh = (next: { tool?: HeatId; target?: Target }) => {
    const id = next.tool ?? tool
    const on = next.target ?? target
    firing.current = { energy: id, power: 0 }
    setTool(id)
    setTarget(on)
    if (next.tool) setPower(heatTools[id].start)
    setBlock(new ThermalBlock({ tumor: Number(on) }))
  }
  const depth = block.deadDepth
  const tumor = Number(target)
  const layer = layerAt(Math.max(0, depth - 0.05), tumor)
  const { text, tone } = verdict({
    tool,
    depth,
    layer,
    popped: block.popped,
    tumor,
    onTime: block.onTime,
  })
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <WallBlockStage
          key={target}
          block={block}
          firing={firing}
          report={report}
          label={`Block of airway wall under ${heatTools[tool].label}, cut through the middle. Dead tissue reaches ${depth.toFixed(1)} mm.`}
          fallback={
            <BlockFallback>
              The 3D view cannot run in this browser. The table beside it gives the depth of each
              tool.
            </BlockFallback>
          }
        />
        <dl className="pointer-events-none absolute left-3 top-3 grid grid-cols-[auto_auto] gap-x-4 gap-y-1 rounded-xl bg-slate-950/80 px-4 py-3 text-sm text-slate-200">
          <dt>Pedal down</dt>
          <dd className="text-right font-semibold tabular-nums text-white">
            {block.onTime.toFixed(1)} s
          </dd>
          <dt>Dead tissue, deep</dt>
          <dd className="text-right font-semibold tabular-nums text-amber-200">
            {depth.toFixed(1)} mm
          </dd>
          <dt>Dead tissue, across</dt>
          <dd className="text-right font-semibold tabular-nums text-white">
            {block.deadWidth.toFixed(1)} mm
          </dd>
        </dl>
        <p
          aria-live="polite"
          className={cn(
            'absolute inset-x-3 bottom-3 rounded-xl px-4 py-2.5 text-sm leading-5 text-white',
            tone === 'bad'
              ? 'bg-rose-950/90'
              : tone === 'good'
                ? 'bg-emerald-950/90'
                : 'bg-slate-950/80',
          )}
        >
          {text}
        </p>
      </div>
      <ControlBar className="space-y-3">
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Segmented
            label="Tool"
            value={tool}
            options={(Object.keys(heatTools) as HeatId[]).map((id) => ({
              id,
              label: heatTools[id].label,
            }))}
            onChange={(id) => fresh({ tool: id })}
          />
          <Segmented
            label="Target"
            value={target}
            options={[...targets]}
            onChange={(id) => fresh({ target: id })}
          />
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="min-w-44 flex-1">
            <Slider
              label="Power"
              min={10}
              max={60}
              step={5}
              value={power}
              text={`${power} W`}
              onChange={setPower}
            />
          </div>
          <button
            type="button"
            aria-pressed={pedal.down}
            {...pedal.props}
            className={cn(
              'touch-none select-none rounded-lg px-5 py-2 text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
              pedal.down
                ? 'bg-amber-300 text-slate-950'
                : 'bg-cyan-300 text-slate-950 hover:bg-cyan-200',
            )}
          >
            {pedal.down ? 'Pedal down' : 'Hold the pedal'}
          </button>
          <StageButton onClick={() => fresh({})}>New spot</StageButton>
        </div>
      </ControlBar>
    </>
  )
}

export function HeatLesson() {
  return (
    <LessonFrame course={course} id="heat" stage={<HeatLab />}>
      <h2>Depth is the difference</h2>
      <p>
        Hold the pedal and watch the yellow line: everything above it will die. Cartilage starts
        about 1 mm under the surface, and in places an artery lies a few millimeters behind it.
      </p>
      <ul>
        {Object.values(heatTools).map(({ label, teach }) => (
          <li key={label}>
            <strong>{label}.</strong> {teach}
          </li>
        ))}
      </ul>
      <h2>Try these three</h2>
      <ol>
        <li>Cautery on the bare wall: 1 second, then 5 seconds on a new spot.</li>
        <li>Argon plasma for 5 seconds. The dry crust stops it from going deeper.</li>
        <li>
          Laser at 40 W on 3 mm of tumor. The damage passes under a surface that looks unchanged.
        </li>
      </ol>
      <Check {...heatCheck} />
      <h2>Rules that keep heat off the wall</h2>
      <ul>
        <li>Oxygen at 40% or less, waited out, before every activation.</li>
        <li>Fire along the wall, never straight at it.</li>
        <li>
          Short pulses: 1 to 2 seconds for contact, up to 1 second for laser, never above 40 W.
        </li>
        <li>
          Keep the tip out of tissue. Gas from an argon or gas-cooled laser probe that touches
          tissue can enter a vessel.
        </li>
        <li>Stay away from stents. Argon plasma damaged covered metal stents even in room air.</li>
        <li>
          Stop when the lumen is open. Remove dead tissue with forceps instead of burning it away.
        </li>
      </ul>
      <p>
        Everyone in the room, and the patient, wears goggles for the wavelength of the laser. For
        cautery and argon plasma, ask about a pacemaker or defibrillator first. A magnet makes a
        pacemaker pace at a fixed rate; on a defibrillator it only suspends the shocks.
      </p>
    </LessonFrame>
  )
}
