import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { isLessonId, lessons } from '@/features/tracheostomy/content/lessons'
import { Lesson } from '@/features/tracheostomy/lessons/Lesson'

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
    ? { title: `${lesson.title} · Tracheostomy`, description: lesson.summary }
    : { title: 'Tracheostomy' }
}

export default async function TracheostomyLessonPage({ params }: PageProps) {
  const { locale, lesson } = await params
  setRequestLocale(locale)
  if (!isLessonId(lesson)) notFound()
  return <Lesson id={lesson} />
}
