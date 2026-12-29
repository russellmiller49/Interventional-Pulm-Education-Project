import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { findLesson } from '@/features/procedure-course/course'
import { course, isLessonId } from '@/features/therapeutic-bronchoscopy/course'
import { Lesson } from '@/features/therapeutic-bronchoscopy/lessons/Lesson'

interface PageProps {
  params: Promise<{ locale: string; lesson: string }>
}

export function generateStaticParams() {
  return course.lessons.map(({ id }) => ({ lesson: id }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lesson: id } = await params
  const lesson = findLesson(course, id)
  return lesson
    ? { title: `${lesson.title} · ${course.name}`, description: lesson.summary }
    : { title: course.name }
}

export default async function TherapeuticBronchoscopyLessonPage({ params }: PageProps) {
  const { locale, lesson } = await params
  setRequestLocale(locale)
  if (!isLessonId(lesson)) notFound()
  return <Lesson id={lesson} />
}
