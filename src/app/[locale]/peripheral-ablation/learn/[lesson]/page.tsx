import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { course, isLessonId } from '@/features/peripheral-ablation/content/course'
import { Lesson } from '@/features/peripheral-ablation/lessons/Lesson'

interface PageProps {
  params: Promise<{ locale: string; lesson: string }>
}

export function generateStaticParams() {
  return course.lessons.map(({ id }) => ({ lesson: id }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { lesson: id } = await params
  const lesson = course.lessons.find((item) => item.id === id)
  return lesson
    ? { title: `${lesson.title} · Peripheral ablation`, description: lesson.summary }
    : { title: 'Peripheral ablation' }
}

export default async function PeripheralAblationLessonPage({ params }: PageProps) {
  const { locale, lesson } = await params
  setRequestLocale(locale)
  if (!isLessonId(lesson)) notFound()
  return <Lesson id={lesson} />
}
