'use client'

import { useState } from 'react'

import { Check } from '@/features/tracheostomy/lessons/Check'
import { Segmented, StageButton } from '@/features/tracheostomy/lessons/controls'

import { SitePicker, siteName } from '../console/SitePicker'
import { WithSession } from '../console/Stage'
import { goodSite } from '../console/Ultrasound'
import { useSession } from '../console/useSession'
import { chests } from '../content/chests'
import { scanPatients } from '../content/scans'
import { THORACOSCOPY_NUMBERS as N } from '../content/teachingNumbers'
import { LessonFrame } from './LessonFrame'

export function PortLesson() {
  const state = useSession('port', chests.healthy)
  const [patient, setPatient] = useState(0)
  const current = scanPatients[patient]
  return (
    <LessonFrame
      id="port"
      stage={
        <WithSession state={state}>
          {(session) => (
            <SitePicker
              key={current.id}
              session={session}
              scan={current.scan}
              onEnter={(port, reading) =>
                goodSite(reading) ? `${siteName(port)}. ${current.good}` : ''
              }
              header={
                <Segmented
                  label="Patient"
                  value={current.id}
                  options={scanPatients.map(({ id, tab }) => ({ id, label: tab }))}
                  onChange={(id) => setPatient(scanPatients.findIndex((item) => item.id === id))}
                />
              }
              extra={(say) =>
                current.id === 'small' && (
                  <StageButton
                    onClick={() =>
                      say(
                        'A fair decision. No site has room. The choices are to wait, to make a pneumothorax under ultrasound first, or to take an image-guided needle biopsy. Making the space needs an operator trained in it.',
                      )
                    }
                  >
                    No safe site today
                  </StageButton>
                )
              }
            />
          )}
        </WithSession>
      }
    >
      <h2>Position</h2>
      <p>
        Good side down, arm raised over the head, knees slightly bent. A roll under the chest opens
        the interspaces. The patient has to manage this position for up to an hour.
      </p>
      <h2>Scan in that position</h2>
      <p>Fluid and lung move when the patient turns. A mark made sitting up no longer holds.</p>
      <ul>
        <li>Fluid is black. Look for a deep pocket that is not the lowest one.</li>
        <li>
          The lung edge is bright and slides with each breath. Lung that does not slide may be
          stuck.
        </li>
        <li>Follow the diaphragm through a whole breath, and stay well above it.</li>
      </ul>
      <h2>Choose the port</h2>
      <p>
        Usually {N.value('port-space')}. The scan decides, not the number. Here a site needs{' '}
        {N.value('site-fluid')} of fluid under the probe, sliding lung, and{' '}
        {N.value('site-diaphragm')} between you and the diaphragm.
      </p>
      <div className="rounded-xl border border-border bg-muted/50 p-4">
        <p className="font-semibold">{current.tab}</p>
        <p>{current.story}</p>
        <p className="mt-1">Scan at least three sites, then enter.</p>
      </div>
      <Check
        prompt="The scan shows a deep pocket in the 8th space, 1 cm above the diaphragm, and 3 cm of fluid in the 6th. Where do you enter?"
        options={[
          {
            text: 'The 8th space, because the pocket is deepest there',
            why: 'The diaphragm rises as the fluid leaves. A port 1 cm above it ends up against it, or through it.',
          },
          {
            text: 'The 6th space',
            why: '3 cm is enough room for the trocar, and the port stays clear when the diaphragm rises.',
          },
          {
            text: 'The 8th space, after draining a liter first',
            why: 'Draining first brings the diaphragm up toward the port and takes away the room you had.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
