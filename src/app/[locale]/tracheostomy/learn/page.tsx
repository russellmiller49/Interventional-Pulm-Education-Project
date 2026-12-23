import { redirect } from 'next/navigation'

import { lessonHref, lessons } from '@/features/tracheostomy/content/lessons'

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function TracheostomyLearnPage({ params }: PageProps) {
  const { locale } = await params
  redirect(`/${locale}${lessonHref(lessons[0].id)}`)
}
