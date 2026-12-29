'use client'

import dynamic from 'next/dynamic'

export const SimulatorLoader = dynamic(() => import('./Simulator').then((m) => m.Simulator), {
  ssr: false,
  loading: () => (
    <p className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
      Loading the simulator…
    </p>
  ),
})
