'use client'

import { useState } from 'react'

import { Button } from '@/components/ui/button'

import { setInterfacePreview, useNewInterface } from './client'

/** The switch a site admin uses to see the rebuilt interface in their own browser. */
export function InterfacePreviewPanel({ canPreview }: { canPreview: boolean }) {
  const active = useNewInterface()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function toggle(enabled: boolean) {
    setBusy(true)
    setFailed(false)
    if (await setInterfacePreview(enabled)) {
      // A full load, so every page and the server agree on which interface this browser has.
      window.location.assign(enabled ? '/' : window.location.pathname)
      return
    }
    setBusy(false)
    setFailed(true)
  }

  return (
    <div className="space-y-4 rounded-2xl border bg-card p-6">
      <p className="text-sm font-semibold text-foreground" role="status">
        This browser is showing the {active ? 'rebuilt' : 'current'} interface.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button type="button" disabled={busy || active || !canPreview} onClick={() => toggle(true)}>
          Switch to the rebuilt interface
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy || !active}
          onClick={() => toggle(false)}
        >
          Return to the current site
        </Button>
      </div>
      {failed ? (
        <p role="alert" className="text-sm text-destructive">
          That did not work. Reload the page and try again.
        </p>
      ) : null}
    </div>
  )
}
