'use client'

import { useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { cn } from '@/lib/cn'

import { course } from '../content/course'
import { type CourseId, healingCourses, type Month, MONTHS } from '../content/followUp'
import type { Shot } from '../engine/solver'
import { AblationStage } from '../scene/AblationStage'
import type { ScanOptions } from '../scene/look'
import { StageNotes } from './Reading'
import { useAblation } from './useAblation'
import { VolumeChart } from './VolumeChart'

const SHOTS: Record<CourseId, Shot> = {
  heat: { energy: 'mwa', dose: 0.5 },
  cryo: { energy: 'cryo', dose: 0.5, boosted: true },
  pef: { energy: 'pef', dose: 0.5 },
  regrowth: { energy: 'mwa', dose: 0.17, offset: [-2, 2, 4] },
}

export function FollowUpLesson() {
  const [id, setId] = useState<CourseId>('heat')
  const [month, setMonth] = useState<Month>('1')
  const [pet, setPet] = useState(false)
  const healing = healingCourses.find((item) => item.id === id)!
  const months = MONTHS.filter((item) => healing.looks[item.id])
  const look = healing.looks[month] ?? healing.looks['6']!
  const plan = useAblation({ site: 'clear', shots: [SHOTS[id]], pose: { time: 1 } })
  const uptake = pet && look.pet
  const scan = useMemo<ScanOptions>(
    () => ({
      outline: true,
      grain: look.healing ? 0.25 : 1,
      healing: look.healing && { ...look.healing, pet: uptake || undefined },
    }),
    [look, uptake],
  )
  return (
    <LessonFrame
      course={course}
      id="follow-up"
      stage={
        <>
          <ControlBar className="border-b border-t-0">
            <Segmented
              label="Energy"
              value={id}
              options={healingCourses.map(({ id: value, label }) => ({ id: value, label }))}
              onChange={(next) => {
                setId(next)
                if (!healingCourses.find((item) => item.id === next)!.looks[month]) setMonth('6')
              }}
            />
          </ControlBar>
          <AblationStage
            {...plan}
            scansOnly
            scans={['axial', 'coronal']}
            scanScale={46}
            scanOptions={scan}
            scanLabel={`${healing.label}, ${month === '0' ? 'same day' : `${month} months`}: ${look.title}`}
            label="Follow-up CT of the treated area"
          >
            <StageNotes className="md:top-10">
              <p
                aria-live="polite"
                className={cn(
                  'rounded-xl bg-slate-950/85 px-3 py-2 text-sm leading-5 text-slate-100',
                  look.alarm && 'ring-1 ring-rose-400',
                )}
              >
                <strong className={cn('block', look.alarm ? 'text-rose-300' : 'text-cyan-200')}>
                  {look.title}
                </strong>
                {look.text}
                {uptake && <span className="mt-1 block text-amber-200">PET: {look.petText}</span>}
              </p>
            </StageNotes>
          </AblationStage>
          <ControlBar>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <Segmented label="Months" value={month} options={months} onChange={setMonth} />
              <span className="text-sm text-slate-300">months</span>
              {look.pet && (
                <span className="ml-auto">
                  <StageButton pressed={pet} onClick={() => setPet(!pet)}>
                    Add PET
                  </StageButton>
                </span>
              )}
            </div>
          </ControlBar>
        </>
      }
    >
      <p>
        Step through the months for each energy. The cyan line is the tumor before treatment. Then
        look at regrowth and find the first month you could have called it.
      </p>
      <h2>A workable schedule</h2>
      <p>
        CT at <strong>1, 3, 6, 9 and 12 months</strong>, then every 6 months. PET at 3 months, or
        when CT is unclear. No schedule has been agreed on; published ones differ in the detail.
        Always compare with <strong>month 1</strong>, not with the scan before treatment.
      </p>
      <VolumeChart />
      <h2>Call it regrowth when</h2>
      <p>
        These rules come from radiofrequency and cryoablation through the chest wall. No
        bronchoscopic series has tested them.
      </p>
      <ul>
        <li>
          After heat, the area grows after 3 months, and more so after 6. After cryo, growth is
          suspicious even in the first 2 months.
        </li>
        <li>One edge bulges, above all on the side where the margin was thin.</li>
        <li>
          A nodule enhances by more than 15 HU or over more than 10 mm, or anything enhances inside
          a cryo scar after 6 months.
        </li>
        <li>A new nodule sits on the track of the applicator.</li>
        <li>
          On PET, a focus lies at the first tumor site, uptake rises later, or it has fallen by less
          than 60% (measured 2 months after radiofrequency).
        </li>
      </ul>
      <p>
        Hilar and mediastinal nodes can take up tracer for months after radiofrequency, in up to 63%
        of patients in one report. Sample them before you call them cancer.
      </p>
      <h2>After pulsed field these rules do not hold</h2>
      <p>
        No zone, no scar, and no agreed way to read it. Growth needs a biopsy, not reassurance: in
        one series of 7 tumors, most of them radiated before, 4 had grown by a median follow-up of
        9.7 months.
      </p>
      <h2>Not yet for daily use</h2>
      <p>
        Software that reads texture together with the margin predicted regrowth well in one
        percutaneous series. Tumor DNA in the blood came a median of 4.9 months before the scan in
        43 patients. Both are research tools.
      </p>
      <h2>Tell the radiologist</h2>
      <p>
        Energy and device. Date. Lobe and segment. Tumor size before. Number of applications.{' '}
        <strong>Thinnest margin and its side.</strong> Tissue result. What to expect at the next
        scan, and whom to call.
      </p>
      <Check
        prompt="One month after microwave of a 14 mm cancer, the report reads “27 mm mass, larger than before; suspicious for progression.” What do you do?"
        options={[
          {
            text: 'Biopsy the edge this week',
            why: 'At 1 month the needle finds necrosis and inflammation. It adds risk and settles nothing.',
          },
          {
            text: 'Refer for radiation to the area',
            why: 'You would treat a normal scan. Nothing here says that tumor is alive.',
          },
          {
            text: 'Take it as the new baseline and send the treatment details',
            why: 'The dense area is tumor plus margin and should be larger than the tumor. The radiologist needs the date, the energy and the thin side.',
          },
          {
            text: 'Repeat PET now to settle it',
            why: 'Inflammation keeps uptake high in the first weeks. Wait until about 3 months.',
          },
        ]}
        answer={2}
      />
    </LessonFrame>
  )
}
