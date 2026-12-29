import { redirect } from 'next/navigation'

import { lessonHref, lessons } from '@/features/thoracoscopy/content/lessons'

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThoracoscopyLearnPage({ params }: PageProps) {
  const { locale } = await params
  redirect(`/${locale}${lessonHref(lessons[0].id)}`)
}
