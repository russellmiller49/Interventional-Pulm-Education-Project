import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { practiceCases } from '@/features/peripheral-ablation/content/cases'
import { course } from '@/features/peripheral-ablation/content/course'
import { procedureSequence } from '@/features/peripheral-ablation/content/sequences'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { PracticeCases } from '@/features/procedure-course/components/PracticeCases'
import { StepSequencer } from '@/features/skill-lab/components/StepSequencer'

export const metadata: Metadata = {
  title: 'Cases · Peripheral ablation',
  description:
    'Eight patients with peripheral lung tumors, from the tumor board to the follow-up scan, and the procedure to put in order.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function PeripheralAblationPracticePage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active="/peripheral-ablation/practice" title="Cases" />
      <div className="container space-y-12 pb-16 pt-6">
        <PracticeCases course={course} cases={practiceCases} heading="Eight patients" />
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
