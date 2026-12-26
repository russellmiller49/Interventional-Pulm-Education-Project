import type { Metadata, Route } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleHub } from '@/features/procedure-course/components/ModuleHub'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { course } from '@/features/therapeutic-bronchoscopy/course'
import { Link } from '@/i18n/navigation'

export const metadata: Metadata = {
  title: 'Therapeutic Bronchoscopy',
  description:
    'Open a blocked central airway in 3D: read the obstruction, core, freeze, coagulate, dilate and stent, prevent an airway fire and control bleeding, then practice on eight patients and a debulking simulator.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

const related = [
  {
    href: '/rigid-bronchoscopy',
    title: 'Rigid bronchoscopy',
    text: 'Intubation, ventilation through the barrel and coring technique.',
  },
  {
    href: '/thermal-ablation',
    title: 'Thermal ablation',
    text: 'Laser, electrosurgery and argon plasma in twelve lessons and two labs.',
  },
  {
    href: '/airway-stent-mechanics',
    title: 'Airway stent mechanics',
    text: 'How stent design changes force, movement and failure.',
  },
  {
    href: '/peripheral-ablation',
    title: 'Peripheral ablation',
    text: 'Radiofrequency, microwave, cold and pulsed field in the lung.',
  },
]

export default async function TherapeuticBronchoscopyPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active={course.base} title={course.name} />
      <ModuleHub course={course}>
        <section aria-labelledby="related-modules">
          <h2 id="related-modules" className="text-lg font-semibold">
            Related modules
          </h2>
          <ul className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map(({ href, title, text }) => (
              <li key={href}>
                <Link
                  href={href as Route}
                  className="rounded font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {title}
                </Link>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{text}</p>
              </li>
            ))}
          </ul>
        </section>
      </ModuleHub>
    </>
  )
}
