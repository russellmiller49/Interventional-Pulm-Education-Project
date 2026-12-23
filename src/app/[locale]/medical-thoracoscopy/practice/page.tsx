import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { StepSequencer } from '@/features/skill-lab/components/StepSequencer'
import { ModuleTabs } from '@/features/thoracoscopy/components/ModuleTabs'
import { PracticeCases } from '@/features/thoracoscopy/components/PracticeCases'
import { procedureSequence } from '@/features/thoracoscopy/content/sequences'

export const metadata: Metadata = {
  title: 'Cases · Medical thoracoscopy',
  description: 'Eight pleural patients with decisions to make, and the procedure to put in order.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThoracoscopyPracticePage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs active="/medical-thoracoscopy/practice" title="Cases" />
      <div className="container space-y-12 pb-16 pt-6">
        <PracticeCases />
        <section aria-labelledby="order-heading" className="space-y-4">
          <h2 id="order-heading" className="text-xl font-semibold">
            The procedure from memory
          </h2>
          <div className="max-w-4xl">
            <StepSequencer sequence={procedureSequence} />
          </div>
        </section>
      </div>
    </>
  )
}
