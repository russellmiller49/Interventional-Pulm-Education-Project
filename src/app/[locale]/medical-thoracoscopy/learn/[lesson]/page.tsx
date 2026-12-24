import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { isLessonId, lessons } from '@/features/thoracoscopy/content/lessons'
import { Lesson } from '@/features/thoracoscopy/lessons/Lesson'

interface PageProps {
  params: Promise<{ locale: string; lesson: string }>
}

export function generateStaticParams() {
  return lessons.map(({ id }) => ({ lesson: id }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lesson: id } = await params
  const lesson = lessons.find((item) => item.id === id)
  return lesson
    ? { title: `${lesson.title} · Medical thoracoscopy`, description: lesson.summary }
    : { title: 'Medical thoracoscopy' }
}

export default async function ThoracoscopyLessonPage({ params }: PageProps) {
  const { locale, lesson } = await params
  setRequestLocale(locale)
  if (!isLessonId(lesson)) notFound()
  return <Lesson id={lesson} />
}
