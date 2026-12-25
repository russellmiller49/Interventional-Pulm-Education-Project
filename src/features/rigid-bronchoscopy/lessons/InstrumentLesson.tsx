'use client'

import { useEffect, useRef, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import type { SceneLabel } from '@/features/procedure-course/stage/label'

import { rigidCourse } from '../course/course'
import { kitParts } from '../course/kit'
import { BARREL, KitScene, kitStore } from '../scene/KitScene'

type Length = 'long' | 'short'

/** Where each part is, on the assembled set and on the set taken apart. */
function labelsFor(id: string, length: number, apart: boolean): SceneLabel[] {
  const y = (at: number) => at - length
  const spots: Record<string, SceneLabel[]> = {
    barrel: [{ text: 'Barrel', at: [6, y(length * 0.62), 0], dy: -46 }],
    lip: [{ text: 'Lip', at: [0, y(0), 6], dx: 24, dy: -46, tone: 'target' }],
    holes: [
      length === BARREL.long
        ? { text: 'Side holes', at: [6, y(54), 0], dy: -56, tone: 'target' }
        : { text: 'No side holes', at: [6, y(54), 0], dy: -56, tone: 'danger' },
    ],
    'side-port': [
      { text: 'Side port: circuit', at: [apart ? 28 : 34, y(length + 22), 0], dx: 40, dy: -40 },
    ],
    'oblique-port': [
      { text: 'Oblique port', at: [-22, y(length + 40), 0], dx: 30, dy: 52, tone: 'target' },
    ],
    axial: [{ text: 'Axial opening', at: [0, y(length + (apart ? 88 : 56)), 0], dx: -30, dy: 60 }],
    telescope: [{ text: 'Camera', at: [10, y(length + (apart ? 250 : 100)), 0], dx: -10, dy: -60 }],
  }
  return spots[id] ?? []
}

export function InstrumentLesson() {
  const still = useReducedMotion()
  const [part, setPart] = useState(kitParts[0])
  const [length, setLength] = useState<Length>('long')
  const [apart, setApart] = useState(false)
  const [store] = useState(() => kitStore())
  const now = useRef(0)

  useEffect(() => {
    const goal = apart ? 1 : 0
    if (still) {
      now.current = goal
      store.patch({ apart: goal })
      return
    }
    let frame = 0
    let last = performance.now()
    const tick = (time: number) => {
      const dt = Math.min(0.05, (time - last) / 1000)
      last = time
      const gap = goal - now.current
      now.current = Math.abs(gap) < 0.004 ? goal : now.current + gap * Math.min(1, dt * 5)
      store.patch({ apart: now.current })
      if (now.current !== goal) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [apart, still, store])

  return (
    <LessonFrame
      course={rigidCourse}
      id="instrument"
      stage={
        <>
          <div className="relative min-h-0 flex-1 overflow-hidden">
            <KitScene
              store={store}
              length={BARREL[length]}
              view={part.view}
              labels={labelsFor(part.id, BARREL[length], apart)}
              still={still}
            />
            <div
              aria-live="polite"
              className="pointer-events-none absolute left-3 top-3 max-w-md rounded-xl bg-slate-950/75 px-4 py-3 text-sm leading-6"
            >
              <strong className="block text-base text-cyan-200">{part.name}</strong>
              {part.text}
            </div>
          </div>
          <ControlBar className="space-y-3">
            <Segmented
              label="Part of the instrument"
              value={part.id}
              options={kitParts.map(({ id, name }) => ({ id, label: name }))}
              onChange={(id) => setPart(kitParts.find((item) => item.id === id) ?? kitParts[0])}
            />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Segmented
                label="Barrel"
                value={length}
                options={[
                  { id: 'long', label: 'Bronchoscope, 40 cm' },
                  { id: 'short', label: 'Tracheoscope, 30 cm' },
                ]}
                onChange={setLength}
              />
              <StageButton strong onClick={() => setApart(!apart)}>
                {apart ? 'Put it together' : 'Take it apart'}
              </StageButton>
            </div>
          </ControlBar>
        </>
      }
    >
      <p>
        A rigid bronchoscope is a barrel, a head with ports, and a telescope. Pick a part, take the
        set apart, and compare the two barrels.
      </p>
      <h2>Two barrels</h2>
      <table className="w-full text-left text-sm leading-6 [&_td]:border-t [&_td]:border-border [&_td]:py-1.5 [&_td]:pr-2 [&_td]:align-top [&_th]:pb-1 [&_th]:pr-2">
        <thead>
          <tr>
            <td />
            <th scope="col">Bronchoscope</th>
            <th scope="col">Tracheoscope</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="border-t border-border">
              Length
            </th>
            <td>33–43 cm</td>
            <td>30 cm</td>
          </tr>
          <tr>
            <th scope="row" className="border-t border-border">
              Side holes
            </th>
            <td>Lower third</td>
            <td>None</td>
          </tr>
          <tr>
            <th scope="row" className="border-t border-border">
              Reach
            </th>
            <td>Both main bronchi and bronchus intermedius</td>
            <td>Trachea</td>
          </tr>
          <tr>
            <th scope="row" className="border-t border-border">
              Best for
            </th>
            <td>Work beyond the carina</td>
            <td>Subglottis, upper trachea, stoma</td>
          </tr>
        </tbody>
      </table>
      <h2>Choosing the size</h2>
      <ul>
        <li>
          <strong>Large:</strong> silicone stents, tracheal and proximal main bronchial disease.
        </li>
        <li>
          <strong>Small:</strong> distal main bronchi, or the first pass through a tight stenosis,
          followed by larger sizes.
        </li>
      </ul>
      <h2>Two circuits</h2>
      <p>
        <strong>Closed:</strong> caps on every opening, gauze in the mouth, circuit on the side
        port. <strong>Open:</strong> a jet, with the top left open. Capping a jet traps gas in the
        chest. You will see this in the lesson on ventilation.
      </p>
      <Check
        prompt="A tight stenosis starts 1 cm below the cords. You will ventilate through a closed circuit while you work at that level. Which barrel?"
        options={[
          {
            text: 'The longest bronchoscope, for a margin of safety',
            why: 'With its tip just below the cords, its side holes lie in the pharynx and each breath escapes there.',
          },
          {
            text: 'The tracheoscope',
            why: 'It has no side holes, so all the gas leaves at the tip, even when the tip is only just through the cords.',
          },
          {
            text: 'The thinnest bronchoscope',
            why: 'Thin is useful for a tight stenosis, but the side holes would still be above the cords.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
