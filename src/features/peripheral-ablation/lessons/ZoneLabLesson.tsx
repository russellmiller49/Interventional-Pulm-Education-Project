'use client'

import { Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import {
  ControlBar,
  Segmented,
  Slider,
  StageButton,
} from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { usePlayer } from '@/features/procedure-course/stage/usePlayer'

import { CompareLink } from '../components/CompareLink'
import { course } from '../content/course'
import { type Energy, type Flow, minutesOf } from '../engine/solver'
import { AblationStage } from '../scene/AblationStage'
import type { Look } from '../scene/look'
import { marginText, marginTone, Readings, StageNotes } from './Reading'
import { useAblation, useReading } from './useAblation'

const VARIANTS: Partial<Record<Energy, [string, string]>> = {
  rfa: ['Dry tip', 'Saline tip'],
  cryo: ['CO₂, −75 °C', 'Nitrogen, −150 °C'],
  pef: ['Standard', 'Large setting'],
}
type Place = 'clear' | 'vessel'

export function ZoneLabLesson() {
  const still = useReducedMotion()
  const [energy, setEnergy] = useState<Energy>('mwa')
  const [boosted, setBoosted] = useState(true)
  const [dose, setDose] = useState(0.5)
  const [site, setSite] = useState<Place>('clear')
  const [flow, setFlow] = useState<Flow>('usual')
  const [look, setLook] = useState<Look>('cut')
  const [warmth, setWarmth] = useState(false)
  const shot = { energy, dose, boosted }
  const plan = useAblation({
    site,
    flow,
    shots: [shot],
    pose: { catheter: 1, applicator: 1 },
  })
  const { ready, store, applications } = plan
  const player = usePlayer(JSON.stringify([shot, site, flow, ready]), 7, still)
  const t = ready ? Math.max(0, player.t) : 0
  useEffect(() => store.patch({ time: t }), [store, t])
  const now = useReading(plan, t)
  const minutes = minutesOf({ ...applications[0] })
  const timed = energy === 'mwa' || energy === 'rfa'

  return (
    <LessonFrame
      course={course}
      id="zone-lab"
      tall
      stage={
        <>
          <AblationStage
            {...plan}
            look={look}
            warmth={warmth && energy !== 'pef'}
            scanOptions={{ outline: true, marginLine: true }}
            label="Block of lung cut through the tumor, with the applicator and the growing dead zone"
          >
            <StageNotes>
              {now && (
                <Readings
                  items={[
                    { label: 'Time', value: `${now.minutes.toFixed(0)} of ${minutes} min` },
                    {
                      label: 'Dead zone',
                      value: now.span.long
                        ? `${now.span.long.toFixed(0)} × ${now.span.short.toFixed(0)} mm`
                        : 'None yet',
                    },
                    {
                      label: 'Thinnest margin',
                      value: marginText(now.margin.least),
                      tone: marginTone(now.margin.least),
                    },
                    energy === 'pef'
                      ? { label: 'Tissue temperature', value: 'Near 37 °C' }
                      : {
                          label: energy === 'cryo' ? 'Coldest tissue' : 'Hottest tissue',
                          value: `${now.tip.toFixed(0)} °C`,
                        },
                    ...(energy === 'rfa'
                      ? [{ label: 'Impedance', value: `${now.impedance.toFixed(0)} Ω` }]
                      : []),
                  ]}
                />
              )}
              {!ready && (
                <p role="status" className="rounded-lg bg-slate-950/80 px-3 py-1.5 text-sm">
                  Working out the zone…
                </p>
              )}
            </StageNotes>
          </AblationStage>
          <ControlBar className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Segmented
                label="Energy"
                value={energy}
                options={[
                  { id: 'rfa', label: 'Radiofrequency' },
                  { id: 'mwa', label: 'Microwave' },
                  { id: 'cryo', label: 'Cryoablation' },
                  { id: 'pef', label: 'Pulsed field' },
                ]}
                onChange={setEnergy}
              />
              {VARIANTS[energy] && (
                <Segmented
                  label="Type of applicator"
                  value={boosted ? 'b' : 'a'}
                  options={[
                    { id: 'a', label: VARIANTS[energy]![0] },
                    { id: 'b', label: VARIANTS[energy]![1] },
                  ]}
                  onChange={(id) => setBoosted(id === 'b')}
                />
              )}
              <Segmented
                label="Site"
                value={site}
                options={[
                  { id: 'clear', label: 'Open lung' },
                  { id: 'vessel', label: 'Beside a 4 mm artery' },
                ]}
                onChange={setSite}
              />
            </div>
            <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
              <StageButton strong onClick={player.toggle}>
                {player.playing ? (
                  <Pause className="h-4 w-4" aria-hidden />
                ) : (
                  <Play className="h-4 w-4" aria-hidden />
                )}
                {player.playing ? 'Pause' : 'Deliver energy'}
              </StageButton>
              <div className="min-w-40 flex-1">
                <Slider
                  label="Treatment"
                  value={player.t}
                  min={0}
                  max={1}
                  step={0.01}
                  text={now ? `${now.minutes.toFixed(1)} min` : ''}
                  onChange={player.seek}
                />
              </div>
              {timed && (
                <div className="min-w-40 flex-1">
                  <Slider
                    label={energy === 'mwa' ? 'Set time at 100 W' : 'Set time at 20 W'}
                    value={dose}
                    min={0}
                    max={1}
                    step={energy === 'mwa' ? 1 / 6 : 1 / 6}
                    text={`${minutes} min`}
                    onChange={setDose}
                  />
                </div>
              )}
              <div className="flex flex-wrap gap-1.5">
                <StageButton
                  pressed={flow === 'blocked'}
                  onClick={() => setFlow(flow === 'blocked' ? 'usual' : 'blocked')}
                >
                  Block airway and artery
                </StageButton>
                <StageButton
                  pressed={look === 'open'}
                  onClick={() => setLook(look === 'open' ? 'cut' : 'open')}
                >
                  See through
                </StageButton>
                {energy !== 'pef' && look === 'cut' && (
                  <StageButton pressed={warmth} onClick={() => setWarmth(!warmth)}>
                    Temperature
                  </StageButton>
                )}
              </div>
            </div>
          </ControlBar>
        </>
      }
    >
      <p>
        The tumor is 14 mm across. A 5 mm margin on every side needs a zone at least{' '}
        <strong>24 mm wide</strong>. On the scan, cyan is the tumor and the dashed line lies 5 mm
        outside it.
      </p>
      <CompareLink />
      <h2>Four things to try</h2>
      <ol>
        <li>
          <strong>Microwave, 4 then 10 minutes.</strong> Most of the width is there early. More
          minutes add less and less.
        </li>
        <li>
          <strong>Radiofrequency, dry then with saline.</strong> A dry tip chars above 100 °C.
          Impedance climbs, current stops and the zone stays small. Saline keeps the range near 100
          to 350 Ω.
        </li>
        <li>
          <strong>Cryoablation with the temperature on.</strong> The ice edge is 0 °C. Reliable
          death lies about 5 mm inside it, so ice that just covers the tumor has not treated its
          rim.
        </li>
        <li>
          <strong>Pulsed field beside the artery.</strong> Blood flow does not cool it, but one
          activation covers only about 14 × 11 mm by the maker’s figure, and less in pig lung.
        </li>
      </ol>
      <h2>Why the table is not the zone</h2>
      <p>
        One microwave catheter was expected to give 42 × 35 mm at 100 W for 10 minutes. In 30
        patients the measured volume averaged <strong>21% less</strong>: smaller than expected in
        16, as expected in 9, larger in 5.
      </p>
      <p>
        Flow works both ways. In pigs, plugging the main bronchus and pulmonary artery of a lung
        made a radiofrequency zone about <strong>four times larger</strong> in volume. A catheter
        wedged in a small airway may do something similar on a smaller scale; nobody has measured
        it. Treat a large zone as a hazard, not a bonus.
      </p>
      <Check
        prompt="Cryoablation of a 14 mm tumor. The visible ice reaches 3 mm beyond it on every side. What has the tumor’s edge received?"
        options={[
          {
            text: 'A lethal freeze with a 3 mm margin',
            why: 'The visible edge of the ice is 0 °C. Cells there survive.',
          },
          {
            text: 'A lethal freeze that stops exactly at the edge of the tumor',
            why: 'The −20 °C line lies about 5 mm inside the ice, so here it falls 2 mm inside the tumor.',
          },
          {
            text: 'Possibly too little cold to kill',
            why: 'With 3 mm of ice beyond the tumor, its outer 2 mm stay warmer than −20 °C. Ice must pass the tumor by about 5 mm to treat its edge, and by 10 mm for a 5 mm margin.',
          },
          {
            text: 'It cannot be judged, because ice does not show in lung',
            why: 'Ice is faint in aerated lung during the first freeze, then clear once blood and fluid fill the thawed tissue.',
          },
        ]}
        answer={2}
      />
    </LessonFrame>
  )
}
