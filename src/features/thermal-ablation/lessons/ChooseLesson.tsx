import { useEffect, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import type { Pose } from '@/features/therapeutic-bronchoscopy/airway/pose'
import { createStore } from '@/features/therapeutic-bronchoscopy/airway/store'
import { TwinView } from '@/features/therapeutic-bronchoscopy/lessons/AirwayLab'
import { cn } from '@/lib/cn'

import { chooseCheck, type Lesion, lesions, type ToolId, tools } from '../content/choose'
import { course } from '../content/course'
import { scenes } from './lesions'

const EDGE = { best: 'border-emerald-400', works: 'border-amber-300', no: 'border-rose-400' }
const LEAD = { best: 'First choice.', works: 'Possible.', no: 'No.' }

function LesionStage({ index, onNext }: { index: number; onNext: (index: number) => void }) {
  const { id, title, facts, verdicts }: Lesion & { id: (typeof lesions)[number]['id'] } =
    lesions[index]
  const { spec, framing, before, after } = scenes[id]
  const still = useReducedMotion()
  const [store] = useState(() => createStore(before))
  const [tool, setTool] = useState<ToolId>()
  const [solved, setSolved] = useState(false)
  const said = tool && verdicts[tool]
  useEffect(() => {
    if (!solved) return
    let last = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000)
      last = now
      const pose = { ...store.current }
      let moving = false
      for (const key of Object.keys(after) as (keyof Pose)[]) {
        const goal = after[key] ?? pose[key]
        const gap = goal - pose[key]
        const near = still || Math.abs(gap) < 0.01
        // Parts that wait outside the picture appear in place.
        pose[key] = near || pose[key] < -200 ? goal : pose[key] + gap * dt * 2.4
        moving ||= !near
      }
      store.set(pose)
      if (moving) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [after, solved, still, store])
  return (
    <>
      <TwinView store={store} spec={spec} framing={framing} still={still}>
        <div className="absolute left-3 top-3 max-w-[52%] rounded-xl bg-slate-950/85 px-4 py-3 text-sm leading-5 text-slate-200 sm:max-w-[17rem]">
          <p className="text-slate-400">
            Lesion {index + 1} of {lesions.length}
          </p>
          <p className="font-semibold text-white">{title}</p>
          <p className="mt-1">{facts}</p>
        </div>
        <p
          aria-live="polite"
          className={cn(
            'absolute inset-x-3 bottom-9 rounded-xl border-l-4 bg-slate-950/85 px-4 py-2.5 text-sm leading-5 text-white sm:right-auto sm:max-w-[26rem]',
            said ? EDGE[said.grade] : 'border-slate-500',
          )}
        >
          {said ? (
            <>
              <strong>{LEAD[said.grade]}</strong> {said.text}
            </>
          ) : (
            'What do you reach for first?'
          )}
        </p>
      </TwinView>
      <ControlBar className="flex flex-wrap items-center gap-2">
        {tools.map(({ id: option, label }) => (
          <button
            key={option}
            type="button"
            aria-pressed={tool === option}
            onClick={() => {
              setTool(option)
              if (verdicts[option].grade === 'best') setSolved(true)
            }}
            className={cn(
              'rounded-lg border px-3 py-2 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
              tool === option
                ? 'border-cyan-300 bg-cyan-300/15'
                : 'border-white/30 hover:bg-white/10',
            )}
          >
            {label}
          </button>
        ))}
        <span className="ml-auto flex gap-2">
          {index > 0 && <StageButton onClick={() => onNext(index - 1)}>Back</StageButton>}
          {index < lesions.length - 1 && (
            <StageButton strong={solved} onClick={() => onNext(index + 1)}>
              Next lesion
            </StageButton>
          )}
        </span>
      </ControlBar>
    </>
  )
}

function ChooseStage() {
  const [index, setIndex] = useState(0)
  return <LesionStage key={index} index={index} onNext={setIndex} />
}

export function ChooseLesson() {
  return (
    <LessonFrame course={course} id="choose" stage={<ChooseStage />}>
      <p>
        Eight lesions pass before you. For each, pick the tool you would reach for first. Try the
        others too: every one has a reason.
      </p>
      <h2>What each tool is for</h2>
      <ul>
        <li>
          <strong>Laser:</strong> bulk that must be coagulated deep before it comes out.
        </li>
        <li>
          <strong>Snare:</strong> anything on a stalk.
        </li>
        <li>
          <strong>Probe or knife:</strong> one spot, one vessel, one cut.
        </li>
        <li>
          <strong>Argon:</strong> a flat surface that oozes.
        </li>
      </ul>
      <h2>Put heat away when</h2>
      <ul>
        <li>oxygen cannot come down to 40% or less;</li>
        <li>the airway is pressed shut from outside;</li>
        <li>a covered metal stent or a plastic tube lies in the path of the energy;</li>
        <li>a large vessel or the esophagus touches the lesion;</li>
        <li>you cannot see where the energy will go;</li>
        <li>no open lung lies beyond the tumor.</li>
      </ul>
      <p>
        In most of these a cold tool still works. Forceps, the rigid barrel, a balloon and a
        cryoprobe do not mind oxygen. The last one is different: opening the airway by any means
        brings no breath.
      </p>
      <Check {...chooseCheck} />
    </LessonFrame>
  )
}
