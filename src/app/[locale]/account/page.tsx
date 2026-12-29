import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { AccountView } from '@/features/lms/components/AccountView'
import { requireNewInterface } from '@/features/site-interface/server'

export const metadata: Metadata = {
  title: 'Account',
  robots: { index: false, follow: false },
}

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)
  return <AccountView />
}
