import { redirect } from 'next/navigation'

import { course } from '@/features/peripheral-ablation/content/course'
import { lessonHref } from '@/features/procedure-course/course'

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function PeripheralAblationLearnPage({ params }: PageProps) {
  const { locale } = await params
  redirect(`/${locale}${lessonHref(course, course.lessons[0].id)}`)
}
