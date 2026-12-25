import { redirect } from 'next/navigation'

import { lessonHref } from '@/features/procedure-course/course'
import { course } from '@/features/therapeutic-bronchoscopy/course'

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function TherapeuticBronchoscopyLearnPage({ params }: PageProps) {
  const { locale } = await params
  redirect(`/${locale}${lessonHref(course, course.lessons[0].id)}`)
}
