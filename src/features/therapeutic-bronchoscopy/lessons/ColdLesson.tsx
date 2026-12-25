import { useCallback, useMemo, useRef, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Slider, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { cn } from '@/lib/cn'

import { add, pathTo, type Vec3 } from '../airway/space'
import { tumorOf } from '../airway/Stage'
import { TumorPiece } from '../airway/TumorMesh'
import { usePedal } from '../block/usePedal'
import { type Firing, WallBlockStage } from '../block/WallBlock'
import { coldCheck, coldUses, cryoRest, cryoSteps, VENT_MINIMUM, ventArea } from '../content/cold'
import { course } from '../course'
import { layerAt, ThermalBlock } from '../tissue/thermal'
import { AirwayLab } from './AirwayLab'
import { BlockFallback } from './BlockFallback'
import { CRYO_PIECE, cryo, cryoHolds } from './scenes'
import { StageTabs } from './StageTabs'
import { StepText } from './StepText'
import { LessonTable } from './LessonTable'

type Mode = 'pull' | 'thaw' | 'spray'

function PullStage({ step, onStep }: { step: number; onStep: (step: number) => void }) {
  const pieces = useMemo(() => {
    const tumor = tumorOf({ ...cryo.spec.tumor!, site: cryo.spec.site })
    return cryoHolds.map((at, i) => {
      const inside = (p: Vec3) => {
        const ball = Math.hypot(...add(p, at, -1)) - CRYO_PIECE + 0.25
        // What an earlier pass has taken is not there any more.
        const before = cryoHolds
          .slice(0, i)
          .reduce((d, q) => Math.max(d, CRYO_PIECE - Math.hypot(...add(p, q, -1))), -99)
        return Math.max(ball, before)
      }
      const frozen = { grow: 1, frozen: [{ at, radius: CRYO_PIECE * 1.2 }] }
      return { cut: tumor.piece(inside, true, frozen), whole: tumor.piece(inside, false, frozen) }
    })
  }, [])
  const path = pathTo(cryo.spec.site.path)
  return (
    <AirwayLab
      rest={cryoRest}
      steps={cryoSteps}
      step={step}
      onStep={onStep}
      spec={cryo.spec}
      framing={cryo.framing}
      extras={({ store, uniforms, cut }) =>
        pieces.map((piece, i) => (
          <TumorPiece
            key={i}
            shape={cut ? piece.cut : piece.whole}
            store={store}
            uniforms={uniforms}
            inside={!cut}
            place={({ carry, bites, drawn }) =>
              carry > 0.5 && Math.round(bites) === i + 1
                ? add(path.at(cryo.spec.site.at - drawn).at, path.at(cryo.spec.site.at).at, -1)
                : null
            }
          />
        ))
      }
    />
  )
}

function ThawStage() {
  const [block, setBlock] = useState(() => new ThermalBlock({ tumor: 3 }))
  const [cycles, setCycles] = useState(0)
  const [, refresh] = useState(0)
  const firing = useRef<Firing>({ energy: 'cryo', power: 0 })
  const report = useCallback(() => refresh((n) => n + 1), [])
  const press = useCallback(
    (down: boolean) => {
      firing.current.power = down ? 1 : 0
      if (down) setCycles((n) => n + 1)
      report()
    },
    [report],
  )
  const pedal = usePedal(press)
  const run = (seconds: number) => {
    // A whole cycle at once: freeze, then a slow thaw.
    block.step(seconds, 'cryo', 1)
    setCycles((n) => n + 1)
    report()
  }
  const layer = layerAt(Math.max(0, block.deadDepth - 0.05), 3)
  const text =
    block.onTime < 0.1
      ? 'Freeze 30 seconds, let it thaw, and repeat. Watch the blue edge of the ice and the yellow line of dead tissue behind it.'
      : block.deadDepth < 0.1
        ? 'Ice has formed, but the tissue is not cold enough for long enough to die.'
        : layer === 'cartilage' || layer === 'outside'
          ? 'Ice has reached the cartilage. It has few cells and little water, so it survives cold that kills tumor.'
          : block.coldest > -1
            ? 'Thawed. The dead tissue will loosen over the next days. Freeze again to reach deeper.'
            : 'The ice edge is only 0 °C. Cells die where the tissue reaches −20 to −40 °C, so the dead zone stays inside the ice.'
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <WallBlockStage
          block={block}
          firing={firing}
          report={report}
          label={`Cryoprobe on 3 mm of tumor over the airway wall. Ice reaches ${block.iceDepth.toFixed(1)} mm, dead tissue ${block.deadDepth.toFixed(1)} mm.`}
          fallback={
            <BlockFallback>
              The 3D view cannot run in this browser. Ice reaches about 3 mm, and cells die where
              the tissue is at −20 to −40 °C.
            </BlockFallback>
          }
        />
        <dl className="pointer-events-none absolute left-3 top-3 grid grid-cols-[auto_auto] gap-x-4 gap-y-1 rounded-xl bg-slate-950/80 px-4 py-3 text-sm text-slate-200">
          <dt>Freezing time</dt>
          <dd className="text-right font-semibold tabular-nums text-white">
            {block.onTime.toFixed(0)} s
          </dd>
          <dt>Freezes</dt>
          <dd className="text-right font-semibold tabular-nums text-white">{cycles}</dd>
          <dt>Ice, deep</dt>
          <dd className="text-right font-semibold tabular-nums text-sky-200">
            {block.iceDepth.toFixed(1)} mm
          </dd>
          <dt>Dead tissue, deep</dt>
          <dd className="text-right font-semibold tabular-nums text-amber-200">
            {block.deadDepth.toFixed(1)} mm
          </dd>
        </dl>
        <p
          aria-live="polite"
          className="absolute inset-x-3 bottom-3 rounded-xl bg-slate-950/80 px-4 py-2.5 text-sm leading-5 text-white"
        >
          {text}
        </p>
      </div>
      <ControlBar className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-pressed={pedal.down}
          {...pedal.props}
          className={cn(
            'touch-none select-none rounded-lg px-5 py-2 text-sm font-bold text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
            pedal.down ? 'bg-sky-100' : 'bg-cyan-300 hover:bg-cyan-200',
          )}
        >
          {pedal.down ? 'Freezing' : 'Hold to freeze'}
        </button>
        <StageButton onClick={() => run(30)}>Freeze 30 s</StageButton>
        <StageButton
          onClick={() => {
            block.step(75, 'cryo', 0)
            report()
          }}
        >
          Thaw
        </StageButton>
        <StageButton
          onClick={() => {
            setBlock(new ThermalBlock({ tumor: 3 }))
            setCycles(0)
          }}
        >
          New spot
        </StageButton>
      </ControlBar>
    </>
  )
}

function SprayStage() {
  const [tube, setTube] = useState(7.5)
  const [scope, setScope] = useState(5.9)
  const area = ventArea(tube, scope)
  const ok = area >= VENT_MINIMUM && tube >= 8.5
  const mm = 17
  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 p-6 md:flex-row md:gap-10">
        <svg
          viewBox="-110 -110 220 220"
          className="h-auto max-h-full w-full max-w-sm"
          role="img"
          aria-label={`Bronchoscope of ${scope} mm in a tube of ${tube} mm. ${area.toFixed(0)} square millimeters are left for gas to leave.`}
        >
          <defs>
            <radialGradient id="tb-scope" cx="38%" cy="32%">
              <stop offset="0" stopColor="#5b6874" />
              <stop offset="1" stopColor="#12181e" />
            </radialGradient>
            <linearGradient id="tb-tube" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#dff1f6" />
              <stop offset="1" stopColor="#8fb3c0" />
            </linearGradient>
          </defs>
          <circle r={(tube / 2 + 1.35) * mm} fill="url(#tb-tube)" />
          <circle r={(tube / 2) * mm} fill={ok ? '#0f766e' : '#9f1239'} />
          <g
            transform={`translate(${((tube - scope) / 2) * mm * 0.8} ${((tube - scope) / 2) * mm * 0.5})`}
          >
            <circle r={(scope / 2) * mm} fill="url(#tb-scope)" />
            <circle cx={-9} cy={-14} r={12} fill="#a5d8f0" stroke="#e2f3fb" strokeWidth={2} />
            <circle cx={16} cy={-20} r={6} fill="#fff6d8" />
            <circle cx={-26} cy={10} r={6} fill="#fff6d8" />
            <circle cx={10} cy={16} r={15} fill="#05080b" stroke="#53606b" strokeWidth={2} />
            <circle cx={10} cy={16} r={10} fill="#e5e9ec" />
            <circle cx={10} cy={16} r={4} fill="#0b1015" />
          </g>
        </svg>
        <div className="max-w-xs space-y-3 text-slate-100">
          <p className="text-4xl font-bold tabular-nums">
            {area.toFixed(0)} mm²
            <span className="block text-sm font-normal text-slate-300">
              left for the gas to leave
            </span>
          </p>
          <p
            className={cn(
              'rounded-xl px-4 py-3 text-sm leading-6',
              ok ? 'bg-emerald-950' : 'bg-rose-950',
            )}
          >
            {area < VENT_MINIMUM
              ? 'Too tight. Gas would stay in the lung, stretch it and rupture it. Do not spray.'
              : tube < 8.5
                ? 'The area is enough on paper, but a tube of at least 8.5 mm leaves room for mucus and frost.'
                : 'Enough room, if the cuff is down, the circuit is open and mist can be seen leaving.'}
          </p>
        </div>
      </div>
      <ControlBar className="grid gap-4 sm:grid-cols-2">
        <Slider
          label="Tube, inner diameter"
          min={7}
          max={9}
          step={0.5}
          value={tube}
          text={`${tube.toFixed(1)} mm`}
          onChange={setTube}
        />
        <Slider
          label="Bronchoscope, outer diameter"
          min={4.1}
          max={6.3}
          step={0.2}
          value={scope}
          text={`${scope.toFixed(1)} mm`}
          onChange={setScope}
        />
      </ControlBar>
    </>
  )
}

export function ColdLesson() {
  const [mode, setMode] = useState<Mode>('pull')
  const [step, setStep] = useState(0)
  return (
    <LessonFrame
      course={course}
      id="cold"
      stage={
        <>
          <StageTabs
            label="Use of cold"
            value={mode}
            options={[
              { id: 'pull', label: 'Freeze and pull' },
              { id: 'thaw', label: 'Freeze and thaw' },
              { id: 'spray', label: 'Spray' },
            ]}
            onChange={setMode}
          />
          {mode === 'pull' ? (
            <PullStage step={step} onStep={setStep} />
          ) : mode === 'thaw' ? (
            <ThawStage />
          ) : (
            <SprayStage />
          )}
        </>
      }
    >
      <p>
        Cold is used in three ways. They share a name and little else: one opens the airway at once,
        two work over days.
      </p>
      <LessonTable>
        <thead>
          <tr>
            <th scope="col">Use</th>
            <th scope="col">Time</th>
            <th scope="col">Works</th>
          </tr>
        </thead>
        <tbody>
          {coldUses.map(({ name, time, works }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td>{time}</td>
              <td>{works}</td>
            </tr>
          ))}
        </tbody>
      </LessonTable>
      {mode === 'pull' && <StepText steps={cryoSteps} step={step} />}
      {mode === 'thaw' && (
        <>
          <h2>Freeze fast, thaw slowly</h2>
          <p>
            Touch, freeze for about 30 seconds, let it thaw by itself, and repeat about three times
            at each spot. Keep the spots 3 to 5 mm apart, so that they overlap.
          </p>
          <p>
            Tumor, granulation tissue and mucosa die. Cartilage, fat and scar resist, which makes
            the wall forgiving. It also means that a fibrous stricture will not respond.
          </p>
          <p>
            Dead tissue swells and then sloughs. Plan a bronchoscopy to clear it: authors choose
            anything from 1 to 2 days up to 1 to 2 weeks, most often 5 to 10 days, and at once for
            new breathlessness.
          </p>
        </>
      )}
      {mode === 'spray' && (
        <>
          <h2>Let the gas out</h2>
          <p>
            Liquid nitrogen turns to gas and takes up about 700 times the space. In the first
            registry, 80 patients had 114 treatments. There were 21 events during the procedures,
            and two patients died during them.
          </p>
          <ol>
            <li>Tube of 8.5 mm or larger, or a rigid barrel of 9 mm or larger.</li>
            <li>Cuff down, circuit open, jet ventilation stopped.</li>
            <li>One person watches the mist leave and the chest stay still.</li>
            <li>Spray 5 to 10 seconds, never when wedged and never past a tight stenosis.</li>
            <li>Bronchoscope out between sprays. If the mist stops, you stop.</li>
          </ol>
        </>
      )}
      <Check {...coldCheck} />
      <h2>Where cold is safer than heat</h2>
      <p>
        Cold cannot start a fire and does not disturb a pacemaker. It is the first choice when a
        patient cannot do without oxygen above 40%, and near stents. It does little against active
        bleeding.
      </p>
    </LessonFrame>
  )
}
