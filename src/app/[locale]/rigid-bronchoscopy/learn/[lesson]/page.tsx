import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { rigidCourse } from '@/features/rigid-bronchoscopy/course/course'
import { Lesson } from '@/features/rigid-bronchoscopy/lessons/Lesson'

interface PageProps {
  params: Promise<{ locale: string; lesson: string }>
}

const find = (id: string) => rigidCourse.lessons.find((lesson) => lesson.id === id)

export function generateStaticParams() {
  return rigidCourse.lessons.map(({ id }) => ({ lesson: id }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const lesson = find((await params).lesson)
  return lesson
    ? { title: `${lesson.title} · Rigid Bronchoscopy`, description: lesson.summary }
    : { title: 'Rigid Bronchoscopy' }
}

export default async function RigidLessonPage({ params }: PageProps) {
  const { locale, lesson } = await params
  setRequestLocale(locale)
  const found = find(lesson)
  if (!found) notFound()
  return <Lesson id={found.id} />
}
