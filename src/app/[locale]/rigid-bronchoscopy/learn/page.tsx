import { redirect } from 'next/navigation'

import { lessonHref } from '@/features/procedure-course/course'
import { rigidCourse } from '@/features/rigid-bronchoscopy/course/course'

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function RigidBronchoscopyLearnPage({ params }: PageProps) {
  const { locale } = await params
  redirect(`/${locale}${lessonHref(rigidCourse, rigidCourse.lessons[0].id)}`)
}
