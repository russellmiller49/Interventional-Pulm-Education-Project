'use client'

import dynamic from 'next/dynamic'

function Loading() {
  return (
    <p className="flex h-[70vh] items-center justify-center text-sm text-muted-foreground">
      Loading the lab…
    </p>
  )
}

export const LaserLabView = dynamic(() => import('./LaserLab').then((m) => m.LaserLab), {
  ssr: false,
  loading: Loading,
})
export const ElectrosurgeryLabView = dynamic(
  () => import('./ElectrosurgeryLab').then((m) => m.ElectrosurgeryLab),
  { ssr: false, loading: Loading },
)
