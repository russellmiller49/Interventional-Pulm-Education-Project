'use client'

import { Activity, Pause, Play, Ruler, Tags } from 'lucide-react'

import type { ProbeKind } from '../engine/geometry'
import { TRANSDUCERS } from '../engine/geometry'
import type { BreathMode } from '../engine/motion'
import type { Scanner } from '../state/scanner'
import { useStore } from '../state/store'
import { Segmented, Slider, Toggle } from './controls'

const PROBES = (Object.keys(TRANSDUCERS) as ProbeKind[]).map((value) => ({
  value,
  label: { curvilinear: 'Curved', linear: 'Linear', phased: 'Phased' }[value],
  hint: TRANSDUCERS[value].use,
}))

const BREATHS: readonly { value: BreathMode; label: string }[] = [
  { value: 'quiet', label: 'Quiet' },
  { value: 'deep', label: 'Deep' },
  { value: 'hold', label: 'Hold' },
]

export function MachineControls({ scanner, names }: { scanner: Scanner; names: boolean }) {
  const s = useStore(scanner.state)
  const { depthCm } = TRANSDUCERS[s.probe]
  const set = scanner.state.set
  return (
    <div className="space-y-2 border-t border-border bg-card px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Segmented
          label="Probe"
          value={s.probe}
          options={PROBES}
          onChange={(probe) => scanner.pickProbe(probe)}
        />
        <Toggle
          on={s.frozen}
          onClick={() => set({ frozen: !s.frozen, measuring: false, caliper: null })}
        >
          {s.frozen ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
          {s.frozen ? 'Unfreeze' : 'Freeze'}
        </Toggle>
        <Toggle
          on={s.measuring}
          onClick={(event) =>
            s.measuring
              ? set({ measuring: false, caliper: null })
              : scanner.measure(event.detail === 0)
          }
        >
          <Ruler className="h-3.5 w-3.5" />
          Measure
        </Toggle>
        <Toggle
          on={s.motionTrace}
          onClick={() => set({ motionTrace: !s.motionTrace, caliper: null })}
        >
          <Activity className="h-3.5 w-3.5" />
          M-mode
        </Toggle>
        {names ? (
          <Toggle on={s.names} onClick={() => set({ names: !s.names })}>
            <Tags className="h-3.5 w-3.5" />
            Names
          </Toggle>
        ) : null}
        <span className="ms-auto flex items-center gap-2 text-[13px]">
          <span className="text-muted-foreground">Breathing</span>
          <Segmented
            label="Breathing"
            value={s.breath}
            options={BREATHS}
            onChange={(breath) => set({ breath })}
          />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-x-5 gap-y-1 sm:grid-cols-4">
        <Slider
          label="Depth"
          value={s.depthCm}
          min={depthCm.min}
          max={depthCm.max}
          step={depthCm.step}
          shown={`${s.depthCm} cm`}
          onChange={(value) => set({ depthCm: value, caliper: null })}
        />
        <Slider
          label="Gain"
          value={s.gain}
          min={-18}
          max={18}
          step={1}
          shown={`${s.gain > 0 ? '+' : ''}${s.gain} dB`}
          onChange={(gain) => set({ gain })}
        />
        <Slider
          label="Near gain"
          value={s.near}
          min={-15}
          max={15}
          step={1}
          onChange={(near) => set({ near })}
        />
        <Slider
          label="Far gain"
          value={s.far}
          min={-15}
          max={15}
          step={1}
          onChange={(far) => set({ far })}
        />
      </div>
    </div>
  )
}
