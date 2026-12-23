import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { StepSequencer } from '@/features/skill-lab/components/StepSequencer'
import { ModuleTabs } from '@/features/tracheostomy/components/ModuleTabs'
import { PracticeCases } from '@/features/tracheostomy/components/PracticeCases'
import { procedureSequence } from '@/features/tracheostomy/content/sequences'

export const metadata: Metadata = {
  title: 'Practice · Tracheostomy',
  description:
    'Eight tracheostomy patients with decisions to make, and the procedure to put in order.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function TracheostomyPracticePage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs active="/tracheostomy/practice" title="Practice" />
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
