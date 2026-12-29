import { useEffect, useState } from 'react'

import {
  ControlBar,
  Segmented,
  Slider,
  StageButton,
} from '@/features/procedure-course/lesson/controls'
import { cn } from '@/lib/cn'

import { currentGoals } from '../content/labs'
import { argonVerdict, contactVerdict, type Said } from '../content/verdicts'
import {
  type Electrode,
  electrodes,
  type Mode,
  type ModeId,
  modeOf,
  modes,
  output,
  peakVolts,
} from '../engine/generator'
import type { Drive, Motion } from '../engine/rig'
import {
  mm,
  MotionControl,
  PedalButton,
  Readout,
  useBench,
  useHand,
  Verdict,
} from '../lessons/benchKit'
import { Oscilloscope } from '../lessons/Oscilloscope'
import { Bench, BenchFallback } from '../scene/Bench'
import { GasInWall } from '../scene/GasInWall'
import { GoalList, LabFrame, useGoals } from './LabFrame'

type Pedal = Mode['pedal']
const TIPS: { id: Electrode['id']; label: string }[] = [
  { id: 'probe', label: 'Blunt probe' },
  { id: 'knife', label: 'Needle knife' },
  { id: 'argon', label: 'Argon probe' },
]
const cuts = modes.filter(({ pedal }) => pedal === 'cut')
const coags = modes.filter(({ pedal, works }) => pedal === 'coag' && works !== 'argon')
const argons = modes.filter(({ works }) => works === 'argon')
const stops = (id: ModeId) => id === 'softCOAG' || id === 'forcedCOAG'

/** One half of the generator's front: its outputs and the effect. */
function Half({
  pedal,
  options,
  mode,
  effect,
  active,
  onMode,
  onEffect,
}: {
  pedal: Pedal
  options: readonly Mode[]
  mode: Mode
  effect: number
  active: boolean
  onMode: (id: ModeId) => void
  onEffect: (effect: number) => void
}) {
  const cut = pedal === 'cut'
  return (
    <section
      aria-label={cut ? 'Yellow pedal' : 'Blue pedal'}
      className={cn(
        'rounded-xl border-l-4 bg-white/5 p-3',
        cut ? 'border-yellow-300' : 'border-sky-400',
        active && 'ring-1 ring-white/40',
      )}
    >
      <div className="flex flex-wrap gap-1.5">
        {options.map(({ id }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === mode.id}
            onClick={() => onMode(id)}
            className={cn(
              'rounded-md border px-2 py-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
              id === mode.id
                ? cut
                  ? 'border-yellow-300 bg-yellow-300 text-slate-950'
                  : 'border-sky-400 bg-sky-400 text-slate-950'
                : 'border-white/20 text-slate-200 hover:border-white/50',
            )}
          >
            {id}
          </button>
        ))}
      </div>
      <p className="mb-1.5 mt-2 text-xs leading-4 text-slate-300">{mode.use}</p>
      <Slider
        label="Effect"
        value={effect}
        min={mode.effects[0] < 1 ? 0.5 : mode.effects[0]}
        max={mode.effects[1]}
        step={0.5}
        text={effect.toFixed(1)}
        onChange={onEffect}
      />
    </section>
  )
}

export function ElectrosurgeryLab() {
  const [tip, setTip] = useState<Electrode['id']>('probe')
  const [cut, setCut] = useState<ModeId>('autoCUT')
  const [coag, setCoag] = useState<ModeId>('forcedCOAG')
  const [argon, setArgon] = useState<ModeId>('forcedAPC')
  const [effects, setEffects] = useState<Record<Pedal, number>>({ cut: 4, coag: 3 })
  const [pedal, setPedal] = useState<Pedal>('coag')
  const [motion, setMotion] = useState<Motion>('still')
  const [distance, setDistance] = useState(3)
  const [flow, setFlow] = useState(0.8)
  const [autoStop, setAutoStop] = useState(true)
  const [pad, setPad] = useState(true)

  const isArgon = tip === 'argon'
  const blue = modeOf(isArgon ? argon : coag)
  const yellow = modeOf(cut)
  const mode = pedal === 'cut' && !isArgon ? yellow : blue
  const clampTo = (m: Mode, effect: number) =>
    Math.min(m.effects[1], Math.max(m.effects[0], effect))
  const effect = clampTo(mode, effects[mode.pedal])
  const gap = mode.works === 'contact' ? 0 : distance

  const bench = useBench(currentGoals[0].tissue, 'probe')
  const { rig, move } = bench
  const { index, done, state, said, report, renew } = useGoals(currentGoals, bench, {
    mode: mode.id,
  })
  const now = output(mode, effect, electrodes[tip], { ...rig.hand, gap }, rig.block, rig.on)
  const flows = rig.pressed && !rig.stopped && pad && now.idle === null
  useHand(bench, { gap, look: tip, reachesTissue: pad && now.idle === null })
  useEffect(() => rig.feed(isArgon ? flow : 0), [flow, isArgon, rig])
  const driveOf =
    (used: Mode): Drive =>
    (hand, block, on) => {
      if (!pad) return null
      const level = clampTo(used, effects[used.pedal])
      const out = output(used, level, electrodes[tip], hand, block, on, autoStop && stops(used.id))
      return out.idle === 'dry' ? 'stop' : out.source
    }
  const verdict = (): Said => {
    if (!pad)
      return {
        text: 'The pad light is red, and the generator gives nothing. Look at the pad, its cable and the skin under it.',
        tone: rig.pressed ? 'bad' : 'plain',
      }
    if (isArgon && rig.pressed && now.idle === 'touching')
      return argonVerdict(state, { gas: rig.gas, idle: now.idle, dry: false, lit: true })
    if (said) return said
    if (rig.stopped)
      return {
        text: 'The tissue is dry, and AUTO STOP has ended the output. Lift the pedal and look.',
        tone: 'plain',
      }
    if (isArgon)
      return argonVerdict(state, {
        gas: rig.gas,
        idle: now.idle,
        dry: state.sealed > 0.8,
        lit: rig.pressed,
      })
    if (rig.pressed && now.idle === 'far')
      return { text: 'Too far away: the spark cannot cross the gap.', tone: 'plain' }
    return contactVerdict(state)
  }
  const setEffect = (which: Pedal) => (value: number) =>
    setEffects((old) => ({ ...old, [which]: value }))
  const press = (which: Pedal) => () => setPedal(which)
  return (
    <LabFrame
      stage={
        <>
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <Bench
              rig={rig}
              report={report}
              onGrab={move}
              room={isArgon || mode.works === 'gap' ? 11 : 7}
              label={`${TIPS.find(({ id }) => id === tip)?.label} on the tissue, ${mode.id} at effect ${effect}. Dead tissue reaches ${mm(state.depth)}, and the cut is ${mm(state.crater)} deep.`}
              fallback={
                <BenchFallback>
                  The 3D view cannot run in this browser. The readings and the message still show
                  what each output does.
                </BenchFallback>
              }
            >
              <GasInWall rig={rig} amount={rig.gas} at={rig.gasAt} />
            </Bench>
            <Readout
              rows={[
                {
                  label: 'Peak voltage',
                  value: `${Math.round(peakVolts(mode, effect) / 10) * 10} V`,
                },
                { label: 'Power now', value: `${flows ? Math.round(now.watts) : 0} W` },
                {
                  label: 'Tissue resistance',
                  value:
                    mode.works === 'contact'
                      ? `${Math.min(9990, Math.round(now.ohms / 10) * 10).toLocaleString('en-US')} Ω`
                      : 'across a gap',
                },
                ...(state.crater > 0.2 ? [{ label: 'Cut', value: mm(state.crater) }] : []),
                { label: 'Dead tissue, deep', value: mm(state.depth), strong: true },
              ]}
            />
            <div className="absolute right-3 top-3 flex items-center gap-2 rounded-xl bg-slate-950/80 px-3 py-2 text-xs sm:text-sm">
              <span
                className={cn(
                  'h-3 w-3 rounded-full',
                  pad ? 'bg-emerald-400' : 'animate-pulse bg-rose-500 motion-reduce:animate-none',
                )}
              />
              {pad ? 'Pad light green' : 'Pad light red'}
            </div>
            <Verdict {...verdict()} />
          </div>
          <div className="hidden border-t border-white/10 bg-slate-950/70 px-3 pt-1 sm:block">
            <Oscilloscope mode={mode} effect={effect} live={flows} />
          </div>
          <ControlBar className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {!isArgon && (
              <PedalButton
                bench={bench}
                drive={driveOf(yellow)}
                tone="yellow"
                onPress={press('cut')}
              >
                Cut
              </PedalButton>
            )}
            <PedalButton bench={bench} drive={driveOf(blue)} tone="blue" onPress={press('coag')}>
              Coagulate
            </PedalButton>
            <MotionControl value={motion} onChange={setMotion} bench={bench} />
            <StageButton strong={Boolean(said)} onClick={() => renew()}>
              New tissue
            </StageButton>
          </ControlBar>
        </>
      }
      panel={
        <>
          <GoalList goals={currentGoals} index={index} done={done} onPick={renew} />
          <Segmented label="Electrode" value={tip} options={TIPS} onChange={setTip} />
          {!isArgon && (
            <Half
              pedal="cut"
              options={cuts}
              mode={yellow}
              effect={clampTo(yellow, effects.cut)}
              active={pedal === 'cut'}
              onMode={setCut}
              onEffect={setEffect('cut')}
            />
          )}
          <Half
            pedal="coag"
            options={isArgon ? argons : coags}
            mode={blue}
            effect={clampTo(blue, effects.coag)}
            active={pedal === 'coag' || isArgon}
            onMode={(id) => (isArgon ? setArgon(id) : setCoag(id))}
            onEffect={setEffect('coag')}
          />
          {(isArgon || blue.works === 'gap') && (
            <Slider
              label="Tip to tissue"
              value={distance}
              min={0}
              max={12}
              step={0.5}
              text={distance === 0 ? 'touching' : `${distance} mm`}
              onChange={setDistance}
            />
          )}
          {isArgon && (
            <Slider
              label="Argon flow"
              value={flow}
              min={0.3}
              max={2}
              step={0.1}
              text={`${flow.toFixed(1)} L/min`}
              onChange={setFlow}
            />
          )}
          <div className="flex flex-wrap gap-2">
            {!isArgon && (
              <StageButton pressed={autoStop} onClick={() => setAutoStop(!autoStop)}>
                AUTO STOP {autoStop ? 'on' : 'off'}
              </StageButton>
            )}
            <StageButton pressed={!pad} onClick={() => setPad(!pad)}>
              {pad ? 'Peel the pad off' : 'Put on a new pad'}
            </StageButton>
          </div>
          <p className="text-xs leading-4 text-slate-400">
            Outputs and their voltages are those of the Erbe VIO 3.
          </p>
        </>
      }
    />
  )
}
