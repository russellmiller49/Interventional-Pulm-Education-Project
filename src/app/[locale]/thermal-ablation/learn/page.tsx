import { redirect } from 'next/navigation'

import { course } from '@/features/thermal-ablation/content/course'
import { lessonHref } from '@/features/procedure-course/course'

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThermalAblationLearnPage({ params }: PageProps) {
  const { locale } = await params
  redirect(`/${locale}${lessonHref(course, course.lessons[0].id)}`)
}
