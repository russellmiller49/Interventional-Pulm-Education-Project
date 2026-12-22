import type { Metadata } from 'next'

import { simulatorPage } from '@/components/layout/simulator-page'
import { PleuralUltrasoundSimulator } from '@/features/pleural-ultrasound-simulator/components/PleuralUltrasoundSimulator'
import { HandoffContent } from '@/i18n/handoff'
import { localizeHandoffServerValue } from '@/i18n/handoff-server'

const handoffMetadata: Metadata = {
  title: 'Thoracic Ultrasound Simulator',
  description:
    'Scan a CT-based patient with a live ultrasound image. Six lessons and eight patients cover lung sliding, pleural effusion, pneumothorax, site selection and needle guidance.',
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  return localizeHandoffServerValue(locale, handoffMetadata)
}

export default function PleuralUltrasoundSimulatorPage() {
  return (
    <HandoffContent>
      {
        <div className={simulatorPage.root}>
          <section className={simulatorPage.stage}>
            <div className={simulatorPage.header}>
              <h1 className={simulatorPage.title}>Thoracic ultrasound simulator</h1>
            </div>
            <PleuralUltrasoundSimulator />
          </section>

          <section className={simulatorPage.about}>
            <div className="max-w-3xl space-y-3 text-base leading-7 text-muted-foreground">
              <p>
                Move the probe over the patient by dragging it, clicking the skin, or using the
                buttons and keys. The image follows the anatomy under the probe, and the patient
                breathes as you scan.
              </p>
              <p>
                This simulator is for teaching. Scanning and pleural procedures on patients need
                supervised practice.
              </p>
            </div>
          </section>
        </div>
      }
    </HandoffContent>
  )
}
