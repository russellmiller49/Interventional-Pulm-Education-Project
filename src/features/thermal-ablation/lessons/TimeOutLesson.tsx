import type { Route } from 'next'
import Link from 'next/link'
import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { StageTabs } from '@/features/therapeutic-bronchoscopy/lessons/StageTabs'

import { course } from '../content/course'
import { type Energy, type ItemId, room, roomCheck } from '../content/room'
import { Verdict } from './benchKit'
import { RoomPicture } from './RoomPicture'

function RoomStage() {
  const [energy, setEnergy] = useState<Energy>('laser')
  const [fixed, setFixed] = useState<ItemId[]>([])
  const [picked, setPicked] = useState<ItemId | null>(null)
  const [fired, setFired] = useState(false)
  const items = room[energy]
  const faults = items.filter(({ unsafe }) => unsafe)
  const left = faults.filter(({ id }) => !fixed.includes(id))
  const reset = (next: Energy) => {
    setEnergy(next)
    setFixed([])
    setPicked(null)
    setFired(false)
  }
  const pick = (id: ItemId) => {
    setPicked(id)
    setFired(false)
    if (!fixed.includes(id)) setFixed([...fixed, id])
  }
  const item = items.find(({ id }) => id === picked)
  const message = fired
    ? left.length
      ? `Not yet. ${left.length === 1 ? 'One thing is' : `${left.length} things are`} still unsafe in this room. Look again before you press the pedal.`
      : `Safe to start. You found all ${faults.length}. Say it aloud: energy, power, oxygen, eyes, who holds the pedal, and what to do in a fire.`
    : (item?.text ?? 'You are about to press the pedal. Press anything in the room to check it.')
  return (
    <>
      <StageTabs
        label="Energy"
        value={energy}
        options={[
          { id: 'laser', label: 'Nd:YAG laser' },
          { id: 'current', label: 'Cautery or argon' },
        ]}
        onChange={reset}
      />
      <div className="relative min-h-0 flex-1 overflow-hidden pb-16">
        <RoomPicture energy={energy} items={items} fixed={fixed} picked={picked} onPick={pick} />
        <Verdict
          text={message}
          tone={
            fired
              ? left.length
                ? 'bad'
                : 'good'
              : item
                ? item.unsafe
                  ? 'good'
                  : 'plain'
                : 'plain'
          }
        />
      </div>
      <ControlBar className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <StageButton strong onClick={() => setFired(true)}>
          Press the pedal
        </StageButton>
        <p className="text-sm text-slate-300">
          Fixed so far: <strong className="text-white">{faults.length - left.length}</strong>
        </p>
        {fixed.length > 0 && <StageButton onClick={() => reset(energy)}>Start again</StageButton>}
      </ControlBar>
    </>
  )
}

export function TimeOutLesson() {
  return (
    <LessonFrame course={course} id="time-out" stage={<RoomStage />}>
      <p>
        Most energy accidents are set up before the pedal goes down. Take a minute and look around
        the room, aloud, with everyone listening.
      </p>
      <h2>Always</h2>
      <ul>
        <li>
          <strong>Oxygen at 40% or less,</strong> inspired and expired. Many anesthesia teams aim
          below 30%. After you turn the dial, wait for both numbers. In a test circuit the expired
          one took more than 4 minutes to fall from 60 to 30% at 2 L/min of fresh gas, and under 2
          minutes at 5 L/min.
        </li>
        <li>
          <strong>Nothing that burns near the tip:</strong> plastic tube, covered metal stent,
          suction catheter, dry gauze. The flexible bronchoscope burns too, and in 100% oxygen any
          stent does.
        </li>
        <li>
          <strong>If there is a tube:</strong> saline in the cuff, and your tip well beyond its end.
          For a laser, use a laser-resistant tube.
        </li>
        <li>
          <strong>Saline within reach,</strong> and everyone knows their part in a fire.
        </li>
        <li>
          <strong>One person, one pedal.</strong> Standby whenever the tip is out of sight.
        </li>
      </ul>
      <h2>For a laser: eyes</h2>
      <p>
        Light between 400 and 1,400 nm passes through the cornea and is focused on the retina. That
        covers KTP, 980 nm, Nd:YAG and Nd:YAP. Longer waves, from CO₂ and thulium lasers, burn the
        cornea instead.
      </p>
      <p>
        So goggles carry a wavelength and an optical density. Read both, for every person in the
        room, and shield the patient too.
      </p>
      <h2>For current: the circuit</h2>
      <p>
        Pad, cables, metal, implanted devices. Cautery and argon need no laser goggles. Ordinary eye
        protection against splashes is enough.
      </p>
      <h2>If you see a flame</h2>
      <ol>
        <li>Foot off the pedal.</li>
        <li>Instrument and plastic tube out, all gases off, at the same moment.</li>
        <li>Burning pieces out, then saline in.</li>
        <li>Ventilate by mask again, then look at the whole airway.</li>
      </ol>
      <p>
        A rigid barrel stays in: metal does not burn, and it is your airway. Practice the sequence
        in{' '}
        <Link href={'/therapeutic-bronchoscopy/learn/fire' as Route}>the airway fire lesson</Link>.
      </p>
      <Check {...roomCheck} />
    </LessonFrame>
  )
}
