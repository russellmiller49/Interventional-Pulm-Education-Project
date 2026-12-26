import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { cn } from '@/lib/cn'

import { course } from '../content/course'
import { heatCheck, heatVerdict, ladder, pace, type Pace } from '../content/heat'
import { Bench, BenchFallback } from '../scene/Bench'
import { mm, PedalButton, Readout, useBench, useHand, Verdict } from './benchKit'

const TOP = 300
const place = (t: number) => `${((Math.min(TOP, Math.max(37, t)) - 37) / (TOP - 37)) * 100}%`

/** Thermometer with what happens at each temperature. */
function Thermometer({ now, peak }: { now: number; peak: number }) {
  return (
    <figure
      className="pointer-events-none absolute bottom-24 left-3 top-24 w-[4.6rem] rounded-xl bg-slate-950/80 py-4 pl-5 pr-2 sm:bottom-20 sm:top-32 sm:w-44 sm:pr-3 text-xs text-slate-200 [@media(max-height:760px)]:top-28"
      aria-label={`Hottest tissue ${Math.round(now)} °C`}
    >
      <div className="relative h-full">
        <div className="absolute inset-y-0 left-0 w-2.5 rounded-full bg-gradient-to-t from-rose-300 via-amber-300 via-40% to-white" />
        {ladder.map(({ at, name }) => (
          <div
            key={at}
            className={cn(
              'absolute left-0 flex -translate-y-1/2 items-center gap-2 whitespace-nowrap',
              peak >= at ? 'font-semibold text-white' : 'text-slate-400',
            )}
            style={{ top: `calc(100% - ${place(at)})` }}
          >
            <span className="h-px w-5 bg-current" />
            {at}° <span className="hidden sm:inline">{name}</span>
          </div>
        ))}
        <div
          className="absolute -left-2 h-0 w-0 -translate-y-1/2 border-y-[6px] border-l-[9px] border-y-transparent border-l-cyan-300 transition-[top] duration-100"
          style={{ top: `calc(100% - ${place(now)})` }}
        />
      </div>
    </figure>
  )
}

function HeatStage() {
  const [speed, setSpeed] = useState<Pace>('slow')
  const bench = useBench({ tumor: 6 }, 'fiber')
  const { rig, report, fresh, move } = bench
  const { spot, source, gap } = pace[speed]
  useHand(bench, { spot, gap, color: '#ffb45e', aim: '#ffb45e' })
  const { block } = rig
  const { x } = rig.hand
  const depth = block.depthAt(x)
  const crater = block.craterAt(x)
  const peak = block.onTime === 0 ? 37 : Math.max(block.hottest, crater > 0 ? 200 : 0)
  return (
    <>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <Bench
          rig={rig}
          report={report}
          onGrab={move}
          room={9}
          panel={9}
          label={`Block of tumor on an airway wall under a beam of heat. Dead tissue reaches ${mm(depth)}, and ${mm(crater)} has vaporized.`}
          fallback={
            <BenchFallback>
              The 3D view cannot run in this browser. The text beside it gives the temperature at
              which each change happens.
            </BenchFallback>
          }
        />
        <Readout
          rows={[
            { label: 'Heating for', value: `${block.onTime.toFixed(1)} s` },
            { label: 'Vaporized', value: mm(crater) },
            { label: 'Dead tissue under it', value: mm(Math.max(0, depth - crater)), strong: true },
          ]}
        />
        <Thermometer now={block.hottest} peak={peak} />
        <Verdict
          {...heatVerdict({ onTime: block.onTime, peak, crater, rim: depth - crater })}
          className="sm:left-52"
        />
      </div>
      <ControlBar className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Segmented
          label="How fast the heat arrives"
          value={speed}
          options={(Object.keys(pace) as Pace[]).map((id) => ({ id, label: pace[id].label }))}
          onChange={(id) => {
            setSpeed(id)
            fresh({ tumor: 6 })
          }}
        />
        <PedalButton bench={bench} drive={() => source}>
          Hold to heat
        </PedalButton>
        <StageButton onClick={() => fresh({ tumor: 6 })}>New tissue</StageButton>
      </ControlBar>
    </>
  )
}

export function HeatLesson() {
  return (
    <LessonFrame course={course} id="heat" stage={<HeatStage />}>
      <p>
        Laser, cautery and argon plasma are three ways to deliver one thing: heat. What the tissue
        does next depends only on how hot it gets, how fast, and for how long.
      </p>
      <h2>The ladder</h2>
      <ul>
        <li>
          <strong>About 60 °C.</strong> Proteins unfold. Tissue turns pale and firm, small vessels
          shrink and close. This is coagulation, and the cells are dead.
        </li>
        <li>
          <strong>100 °C.</strong> Water boils, and the temperature waits here until it is gone.
          Heated slowly, tissue dries and shrinks. Heated fast, steam bursts the cells and the
          tissue is gone: it vaporizes.
        </li>
        <li>
          <strong>Above about 200 °C.</strong> What is left turns to carbon. Char absorbs light,
          resists current, sticks to the tool and burns easily.
        </li>
      </ul>
      <h2>Slow heat goes deep. Fast heat cuts.</h2>
      <p>
        Hold the slow heat for 6 seconds. Nothing vaporizes, but heat has time to spread, and the
        dead zone grows under a surface that is only pale. Now use the fast heat on new tissue.
        Water flashes to steam before the heat can travel: a crater opens, with a thin dead rim.
      </p>
      <p>
        That is the whole difference between coagulating and cutting. A thick rim seals vessels. A
        thin rim spares what lies beneath, and bleeds.
      </p>
      <Check {...heatCheck} />
      <h2>The edge you see is not the edge</h2>
      <p>
        Heat keeps spreading for seconds after you lift the pedal, and injured tissue goes on dying
        for days. Stop a little before the result looks finished. Later the dead tissue falls away,
        so tell the patient to report new bleeding or breathlessness.
      </p>
    </LessonFrame>
  )
}
