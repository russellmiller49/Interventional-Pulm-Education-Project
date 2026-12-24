'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useState } from 'react'

import { Check } from '@/features/tracheostomy/lessons/Check'
import { Segmented, Slider, StageButton } from '@/features/tracheostomy/lessons/controls'

import { Console } from '../console/Console'
import { WithSession } from '../console/Stage'
import { useSession, useSnapshot } from '../console/useSession'
import { chests } from '../content/chests'
import { type EntryStep, entrySteps } from '../content/layers'
import { THORACOSCOPY_NUMBERS as N } from '../content/teachingNumbers'
import type { Session } from '../engine/session'
import { LessonFrame } from './LessonFrame'

/** Picture units per mm. Depth runs down the picture, head to the left. */
const MM = 7
const TOP = 70
const y = (mm: number) => TOP + mm * MM
/** Middle of the two ribs and their half width. */
const RIBS = [222, 528]
const HALF = 62

type Path = 'good' | 'high' | 'rib'

function judge(x: number): Path {
  if (x > RIBS[1] - HALF + 8) return 'rib'
  return x < RIBS[0] + HALF + 74 ? 'high' : 'good'
}

const JUDGED: Record<Path, string> = {
  good: 'Just over the top of the lower rib. The vessels above lie well clear.',
  high: 'Too close to the rib above. Its vein, artery and nerve run under the lower edge.',
  rib: 'The needle meets the rib. Step it toward the head until it slides over the top.',
}

function Tool({
  step,
  x,
  depth,
  out,
}: {
  step: EntryStep
  x: number
  depth: number
  /** The obturator has been drawn out of the port. */
  out: boolean
}) {
  const tip = y(depth)
  const steel = 'url(#steel)'
  if (step.tool === 'needle')
    return (
      <g>
        <rect
          x={x - 11}
          y={tip - 330}
          width={22}
          height={86}
          rx={5}
          fill="#dbeafe"
          opacity={0.85}
        />
        <rect x={x - 7} y={tip - 246} width={14} height={16} fill="#38bdf8" />
        <path
          d={`M${x - 2.4} ${tip - 232}V${tip - 9}L${x + 2.4} ${tip}V${tip - 232}Z`}
          fill={steel}
        />
        <ellipse cx={x} cy={tip + 3} rx={24} ry={13} fill="#7dd3fc" opacity={0.5} />
      </g>
    )
  if (step.tool === 'knife')
    return (
      <g>
        <rect x={x - 7} y={tip - 270} width={14} height={200} rx={4} fill={steel} />
        <path d={`M${x - 8} ${tip - 72}H${x + 7}V${tip - 26}L${x - 8} ${tip}Z`} fill="#e2e8f0" />
      </g>
    )
  if (step.tool === 'forceps')
    return (
      <g fill="none" stroke={steel} strokeWidth={8} strokeLinecap="round">
        <path
          d={`M${x - 34} ${tip - 330}L${x + 5} ${tip - 120}Q${x + 12} ${tip - 60} ${x + 15} ${tip}`}
        />
        <path
          d={`M${x + 34} ${tip - 330}L${x - 5} ${tip - 120}Q${x - 12} ${tip - 60} ${x - 15} ${tip}`}
        />
      </g>
    )
  return (
    <g>
      <rect x={x - 34} y={y(0) - 40} width={68} height={16} rx={5} fill="#22b8cf" />
      <rect
        x={x - 25}
        y={y(0) - 26}
        width={50}
        height={tip - y(0) + 18}
        rx={4}
        fill="#22b8cf"
        opacity={0.82}
      />
      <path
        d={`M${x - 19} ${y(0) - 60}V${tip - 8}L${x} ${tip + 20}L${x + 19} ${tip - 8}V${y(0) - 60}Z`}
        fill={steel}
        transform={out ? 'translate(0 -205)' : undefined}
      />
    </g>
  )
}

function WallPicture({ step, x }: { step: EntryStep; x: number }) {
  const path = judge(x)
  const blocked = path === 'rib' && step.depth > 20
  const depth = blocked ? 19 : step.depth
  const open = step.id === 'trocar' && !blocked
  // Wide steps lie against the top of the lower rib, never in it.
  const wide = step.id === 'trocar' ? 28 : 18
  if (!blocked) x = Math.min(x, RIBS[1] - HALF - (step.depth > 20 ? wide : 0))
  const cut = ['dissect', 'trocar'].includes(step.id)
  const Rib = ({ at }: { at: number }) => (
    <g>
      <ellipse
        cx={at}
        cy={y(26)}
        rx={HALF}
        ry={42}
        fill="url(#bone)"
        stroke="#8d7a5b"
        strokeWidth={2}
      />
      <ellipse cx={at} cy={y(26)} rx={HALF - 11} ry={31} fill="#c98f72" opacity={0.5} />
      <g>
        <circle cx={at + HALF - 6} cy={y(26) + 20} r={9} fill="#4568b8" />
        <circle cx={at + HALF + 11} cy={y(26) + 27} r={7.5} fill="#c8372f" />
        <circle cx={at + HALF + 26} cy={y(26) + 32} r={5} fill="#f2cf5b" />
      </g>
    </g>
  )
  return (
    <svg
      viewBox="0 0 760 560"
      className="h-full w-full"
      role="img"
      aria-label={`Section through the chest wall between two ribs. ${step.title}. ${JUDGED[path]}`}
    >
      <defs>
        <linearGradient id="steel" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#8f9ba8" />
          <stop offset=".45" stopColor="#f3f7fa" />
          <stop offset="1" stopColor="#7c8894" />
        </linearGradient>
        <radialGradient id="bone" cx=".4" cy=".3" r=".9">
          <stop offset="0" stopColor="#fbf3df" />
          <stop offset="1" stopColor="#d6c29a" />
        </radialGradient>
        <linearGradient id="muscle" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#b9524a" />
          <stop offset="1" stopColor="#93382f" />
        </linearGradient>
        <pattern
          id="fibers"
          width="26"
          height="11"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-24)"
        >
          <path d="M0 5H26" stroke="#e9a08f" strokeOpacity=".32" strokeWidth="2" />
        </pattern>
        <pattern id="fat" width="34" height="28" patternUnits="userSpaceOnUse">
          <ellipse cx="9" cy="8" rx="10" ry="8" fill="#f6da8e" />
          <ellipse cx="26" cy="21" rx="10" ry="8" fill="#f8e09c" />
        </pattern>
        <clipPath id="frame">
          <rect width="760" height="560" rx="18" />
        </clipPath>
      </defs>
      <g clipPath="url(#frame)">
        <rect width="760" height="560" fill="#12283b" />
        <rect y={y(0)} width="760" height={560} fill="#b98434" />
        <rect y={y(34)} width="760" height="300" fill="#8a5a1c" opacity={0.25} />
        {/* The first air to come in lies on top of the fluid. */}
        {open && <rect y={y(34)} width="760" height={y(43) - y(34)} fill="#1a2f42" />}
        {open && <rect y={y(43)} width="760" height={2.5} fill="#f0c983" />}
        {/* Lung: it starts to fall once air is in */}
        <path
          d={
            open ? 'M0 486Q200 450 390 468T760 458V560H0Z' : 'M0 452Q200 416 390 434T760 424V560H0Z'
          }
          fill="#d98982"
          stroke="#f0b4aa"
          strokeWidth={4}
          style={{ transition: 'd .8s ease' }}
        />
        <rect y={y(3)} width="760" height={y(14) - y(3)} fill="#efca73" />
        <rect y={y(3)} width="760" height={y(14) - y(3)} fill="url(#fat)" />
        <rect y={y(13)} width="760" height={y(34) - y(13)} fill="url(#muscle)" />
        <rect y={y(13)} width="760" height={y(34) - y(13)} fill="url(#fibers)" />
        <rect y={y(33.3)} width="760" height={9} fill="#f3d9cf" />
        <rect y={y(0)} width="760" height={y(3) - y(0)} fill="#e6b394" />
        <rect y={y(0)} width="760" height={5} fill="#c78768" />
        {RIBS.map((at) => (
          <Rib key={at} at={at} />
        ))}
        {(cut || step.id === 'incise') && !blocked && (
          <path
            d={`M${x - 17} ${y(0) - 1}H${x + 17}L${x + 8} ${y(cut ? 34 : 7)}H${x - 8}Z`}
            fill="#5c1712"
          />
        )}
        <Tool step={step} x={x} depth={depth} out={open} />
        {step.id === 'pleura' && !blocked && (
          <rect x={x - 8} y={y(depth) - 300} width={16} height={52} rx={3} fill="#d99a35" />
        )}
        {(
          [
            ['Skin', 1.5],
            ['Fat', 8.5],
            ['Muscle', 18],
            ['Fluid', 46],
          ] as const
        ).map(([name, mm]) => (
          <text
            key={name}
            x={744}
            y={y(mm) + 6}
            textAnchor="end"
            fontSize={17}
            fontWeight={600}
            fill={mm < 14 ? '#3b2a10' : '#fff'}
          >
            {name}
          </text>
        ))}
        {open && (
          <text x={16} y={y(39) + 6} fontSize={17} fontWeight={600} fill="#fff">
            Air
          </text>
        )}
        <path d={`M600 ${y(39.5)}L584 ${y(34)}`} stroke="#fff" strokeWidth={2} />
        <text x={606} y={y(40) + 6} fontSize={17} fontWeight={600} fill="#fff">
          Parietal pleura
        </text>
        <text x={744} y={544} textAnchor="end" fontSize={17} fontWeight={600} fill="#4a1712">
          Lung
        </text>
        <text x={16} y={34} fontSize={16} fill="#cbd5e1">
          Head
        </text>
        <text x={744} y={34} textAnchor="end" fontSize={16} fill="#cbd5e1">
          Feet
        </text>
        {RIBS.map((at, i) => (
          <text
            key={at}
            x={at}
            y={y(26) + 6}
            textAnchor="middle"
            fontSize={17}
            fontWeight={700}
            fill="#4a3716"
          >
            {i ? '7th rib' : '6th rib'}
          </text>
        ))}
        {path === 'high' && step.depth > 20 && (
          <circle
            cx={RIBS[0] + HALF + 9}
            cy={y(26) + 27}
            r={44}
            fill="none"
            stroke="#fde047"
            strokeWidth={4}
          />
        )}
      </g>
    </svg>
  )
}

function DrainStage({ session }: { session: Session }) {
  const shot = useSnapshot(session)
  return (
    <Console
      session={session}
      tools={['none', 'suction']}
      chest={{ shell: 'ribs' }}
      extra={
        <p className="text-sm text-slate-200" aria-live="polite">
          {shot.fluid > 0
            ? `${(shot.fluid / 1000).toFixed(1)} L left. Air replaces what you take.`
            : 'Dry. The whole chest is open to the lens.'}
        </p>
      }
    />
  )
}

export function EntryLesson() {
  const state = useSession('entry', chests.effusion, {
    pose: { depth: 26 },
    sealed: 0.42,
  })
  const [part, setPart] = useState<'wall' | 'drain'>('wall')
  const [index, setIndex] = useState(0)
  const [x, setX] = useState(340)
  const step = entrySteps[index]
  const path = judge(x)
  return (
    <LessonFrame
      id="entry"
      stage={
        part === 'wall' ? (
          <div className="flex h-full min-h-0 flex-col gap-3 p-3 lg:p-4">
            <div className="min-h-0 flex-1">
              <WallPicture step={step} x={x} />
            </div>
            <div className="grid gap-3 rounded-2xl bg-slate-950/60 p-3 ring-1 ring-white/10 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <div>
                <Slider
                  label="Entry point: head to feet"
                  value={x}
                  min={318}
                  max={510}
                  text={
                    path === 'good'
                      ? 'over the lower rib'
                      : path === 'high'
                        ? 'near the vessels'
                        : 'on the rib'
                  }
                  onChange={setX}
                />
                <p className="text-sm text-slate-200" aria-live="polite">
                  {JUDGED[path]}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StageButton onClick={() => setIndex(Math.max(0, index - 1))}>
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                  Back
                </StageButton>
                {index < entrySteps.length - 1 ? (
                  <StageButton strong onClick={() => setIndex(index + 1)}>
                    {entrySteps[index + 1].title}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </StageButton>
                ) : (
                  <StageButton strong onClick={() => setPart('drain')}>
                    Put the scope in
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </StageButton>
                )}
              </div>
            </div>
          </div>
        ) : (
          <WithSession state={state}>{(session) => <DrainStage session={session} />}</WithSession>
        )
      }
    >
      <div className="rounded-lg bg-slate-900 p-1.5">
        <Segmented
          label="Part of the lesson"
          value={part}
          options={[
            { id: 'wall', label: 'The chest wall' },
            { id: 'drain', label: 'Drain the fluid' },
          ]}
          onChange={setPart}
        />
      </div>
      {part === 'wall' ? (
        <>
          <p>
            Slide the entry point until the path clears the vessels, then take the steps in turn.
          </p>
          <div className="rounded-xl border border-border bg-muted/50 p-4">
            <p className="text-sm text-muted-foreground">
              Step {index + 1} of {entrySteps.length}
            </p>
            <h2 className="!mt-0">{step.title}</h2>
            <p>{step.text}</p>
          </div>
          <p>
            <strong>Local anesthetic.</strong> Plain 1% lidocaine: BTS gives {N.value('lidocaine')},
            and says many operators go to 4.5 mg/kg (300 mg). About 20 mL is typical here. Count
            what you give later at biopsy sites in the same total. A larger volume of 1% spreads
            better than a small volume of 2%.
          </p>
          <p>
            <strong>Trocar.</strong> {N.value('trocar')}.
          </p>
          <Check
            prompt="The trocar meets firm resistance at the pleura, and the patient says it hurts. What do you do?"
            options={[
              {
                text: 'Lean on it with a steady push until it gives',
                why: 'A trocar that gives suddenly under force is how the lung is torn.',
              },
              {
                text: 'Stop, numb the pleura again and open the track with blunt forceps',
                why: 'Pain means the pleura is not numb. An open track lets the trocar turn in without force.',
              },
              {
                text: 'Change to a sharp trocar for this layer',
                why: 'A sharp tip with no stop is more likely to injure lung or vessels.',
              },
            ]}
            answer={1}
          />
        </>
      ) : (
        <>
          <p>
            The effusion still reaches almost to the chest wall, so the lens starts under it. Choose{' '}
            <strong>Suction</strong> and hold the button, through the scope or with a catheter. An
            air-fluid level appears. Follow it down toward the floor of the picture.
          </p>
          <p>
            The port is open to the room, so air takes the place of the fluid. The lung falls as air
            comes in. It rises a little toward the suction and drops back when you stop. It is not
            held open under negative pressure, which is why the whole effusion can come out in one
            sitting.
          </p>
          <p>
            Re-expansion edema belongs to a later moment: when the tube is in and the lung comes up.
            Through a closed tube, let out no more than {N.value('closed-drainage')}.
          </p>
          <Check
            prompt="Halfway through the drainage the patient starts coughing and has chest pain. What do you do first?"
            options={[
              {
                text: 'Turn up the suction and finish quickly',
                why: 'Faster suction through a sealed port pulls the lung open, which is what the cough is telling you.',
              },
              {
                text: 'Give more local anesthetic at the port',
                why: 'The port is not where this pain comes from.',
              },
              {
                text: 'Stop the suction and let air in through the port',
                why: 'A suction catheter can fill the port and seal it, and then the pressure inside falls. Take the catheter out and let air in.',
              },
            ]}
            answer={2}
          />
        </>
      )}
    </LessonFrame>
  )
}
