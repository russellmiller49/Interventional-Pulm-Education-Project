'use client'

import { useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import {
  ControlBar,
  Segmented,
  Slider,
  StageButton,
} from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import type { SceneLabel } from '@/features/procedure-course/stage/label'

import { course } from '../content/course'
import { siteNotes } from '../content/sites'
import { type SiteId, SITES } from '../engine/block'
import { axisTo } from '../engine/route'
import { AblationStage } from '../scene/AblationStage'
import type { Look } from '../scene/look'
import { Readings, StageNotes, StageText, type Tone } from './Reading'
import { useAblation } from './useAblation'

const ORDER: SiteId[] = ['clear', 'vessel', 'pleura', 'central']

export function TargetLesson() {
  const [site, setSite] = useState<SiteId>('clear')
  const [size, setSize] = useState(14)
  const [margin, setMargin] = useState<'5' | '10'>('5')
  const [look, setLook] = useState<Look>('open')
  const note = siteNotes[site]
  const plan = useAblation({ site, lesion: { radius: size / 2 }, shots: [], pose: { halo: 0 } })
  const need = size + 2 * Number(margin)
  const gap = (base: number) => Math.max(0, base - (size / 2 - SITES[site].radius))
  const vessel = gap(note.vesselGap)
  const pleura = gap(note.pleuraGap)
  const reach: Tone = need <= 32 ? 'good' : need <= 40 ? 'thin' : 'bad'
  const labels = useMemo<SceneLabel[]>(() => (look === 'open' ? note.labels : []), [look, note])

  return (
    <LessonFrame
      course={course}
      id="target"
      tall
      stage={
        <>
          <AblationStage
            {...plan}
            look={look}
            ring={margin === '5'}
            labels={labels}
            scanOptions={{
              outline: true,
              grain: 0.3,
              plan: {
                at: SITES[site].centre,
                axis: axisTo(site, SITES[site].centre),
                long: need,
                short: need,
              },
            }}
            label={`Block of lung with a ${size} mm tumor: ${note.name}`}
          >
            <StageNotes>
              <Readings
                items={[
                  { label: 'Tumor', value: `${size} mm` },
                  { label: 'Zone needed', value: `${need} mm wide`, tone: reach },
                  {
                    label: `Artery, ${note.vessel} mm`,
                    value: vessel < 1 ? 'Touching' : `${vessel.toFixed(0)} mm away`,
                    tone: vessel < 5 && note.vessel > 3 ? 'thin' : 'plain',
                  },
                  {
                    label: 'Pleura',
                    value: pleura < 1 ? 'Touching' : `${pleura.toFixed(0)} mm away`,
                    tone: pleura < 5 ? 'thin' : 'plain',
                  },
                ]}
              />
              <div aria-live="polite">
                <StageText title={note.name}>{note.reading}</StageText>
              </div>
            </StageNotes>
          </AblationStage>
          <ControlBar className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Segmented
                label="Site"
                value={site}
                options={ORDER.map((id) => ({ id, label: siteNotes[id].name }))}
                onChange={(id) => {
                  setSite(id)
                  setSize(2 * SITES[id].radius)
                }}
              />
              <Segmented
                label="View"
                value={look}
                options={[
                  { id: 'open', label: 'See through' },
                  { id: 'cut', label: 'Cut face' },
                ]}
                onChange={setLook}
              />
            </div>
            <div className="flex flex-wrap items-end gap-x-5 gap-y-2">
              <div className="min-w-48 flex-1">
                <Slider
                  label="Tumor diameter"
                  value={size}
                  min={8}
                  max={32}
                  text={`${size} mm`}
                  onChange={setSize}
                />
              </div>
              <div role="group" aria-label="Margin" className="flex gap-1.5">
                <StageButton pressed={margin === '5'} onClick={() => setMargin('5')}>
                  5 mm margin
                </StageButton>
                <StageButton pressed={margin === '10'} onClick={() => setMargin('10')}>
                  10 mm margin
                </StageButton>
              </div>
            </div>
          </ControlBar>
        </>
      }
    >
      <p>Read four things on the thin-section CT before you choose an energy.</p>
      <h2>1. Size</h2>
      <p>
        Zone needed = tumor diameter + 2 × margin. The orange line on the scan shows it. A 12 mm
        tumor needs 22 mm. A 30 mm tumor needs <strong>40 mm</strong> for the smallest acceptable
        margin, with perfect centering. That is why 3 cm is the ceiling.
      </p>
      <p>
        In the largest bronchoscopic radiofrequency trial, ablation was complete at 12 months in
        93.3% of tumors under 2 cm and 86.3% from 2 to 3 cm, a difference that could be chance.
      </p>
      <h2>2. Vessels</h2>
      <p>
        Look for any vessel <strong>over 3 mm within 5 mm</strong> of the tumor. Flow takes heat
        away and leaves a thin living cuff. In the largest radiofrequency trial, 40% of tumors had a
        vessel over 3 mm inside the zone. Its one death from hemoptysis was in a tumor beside a
        vessel.
      </p>
      <p>
        A <strong>segmental or hilar</strong> vessel is different. Heat against its wall can open it
        into the airway days later. Plan to keep heat 1 cm away from it. Two microwave protocols
        took tumors as close as about 5 mm. That is the tumor, not the zone: with a 5 mm margin,
        heat reaches the wall. If the zone would have to contain one, choose another treatment.
      </p>
      <h2>3. Pleura and other neighbors</h2>
      <p>
        Three prospective microwave trials took only tumors more than 5 mm, or at least 1 cm, from
        the pleura. That is the tumor, not the zone: with its margin added, a zone can still reach
        the pleura. An early series set no limit: 6 of 30 tumors touched the pleura, and 2 of the 30
        needed a chest drain. Distance does not protect by itself. In four patients with a
        bronchopleural fistula the pleura lay a median of 12.7 mm away. Keep the phrenic nerve,
        brachial plexus, heart and hilum out of the zone.
      </p>
      <h2>4. The way in</h2>
      <p>
        An airway that leads into the tumor helps but is not required. It was present in 47 to 50%
        of cases in two series that placed every catheter. Without one, a needle opens a tunnel from
        the nearest airway.
      </p>
      <Check
        prompt="A 14 mm adenocarcinoma. Your catheter will sit in its exact center. What is the smallest zone width that gives a 5 mm margin on every side?"
        options={[
          { text: '19 mm', why: 'This adds the margin on one side only.' },
          {
            text: '24 mm',
            why: '14 + 2 × 5. If the catheter ends 4 mm off center, the zone must be 8 mm wider, or the thin side drops to 1 mm.',
          },
          { text: '28 mm', why: 'This doubles the tumor. Margin is a distance, not a ratio.' },
          { text: '34 mm', why: 'This is the width for a 10 mm margin.' },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
