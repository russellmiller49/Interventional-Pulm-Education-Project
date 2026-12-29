import { useEffect, useRef, useState } from 'react'

import type { GasRoute, GasState } from '../scene/Gas'
import type { WorkStore } from '../scene/workPose'
import {
  leakOf,
  type Lungs,
  REST_LUNGS,
  rightShare,
  type Settings,
  settle,
  stepLungs,
} from '../sim/ventilation'

/** Volume at which a lung is drawn full, mL. */
const FULL = 620

function routesOf(settings: Settings, inward: boolean): GasState['routes'] {
  const { mode, tip } = settings
  const leak = leakOf(settings)
  const routes: Partial<Record<GasRoute, number>> = {}
  if (tip === 'high') {
    // Every hole lies in the pharynx: most of the breath turns back there.
    return inward
      ? { throat: 3, left: mode === 'closed' ? 0.4 : 1, right: 1 }
      : { left: 1, right: 1 }
  }
  if (tip === 'right' || tip === 'left') {
    routes[tip] = 2
    if (mode === 'closed') routes[tip === 'right' ? 'holes-left' : 'holes-right'] = 1.2
  } else {
    routes.left = rightShare(settings) < 0.6 ? 1 : 0.5
    routes.right = 1
  }
  if (inward && leak > 0.2) routes.throat = 1
  return routes
}

/**
 * Runs the two-lung model against the clock, drives the scene, and hands React a reading four
 * times a second. With reduced motion the settled state is shown instead.
 */
export function useLungs(settings: Settings, store: WorkStore, still: boolean) {
  const lungs = useRef<Lungs>(REST_LUNGS)
  const gas = useRef<GasState>({ flow: 0, routes: {} })
  const trace = useRef<number[]>([])
  const [reading, setReading] = useState<Lungs>(REST_LUNGS)

  useEffect(() => {
    if (still) {
      const end = settle(settings, 60, REST_LUNGS)
      lungs.current = end
      // eslint-disable-next-line react-hooks/set-state-in-effect -- the settled state replaces the clock
      setReading(end)
      store.patch({
        left: Math.min(1, end.flowLeft / 2.5),
        right: Math.min(1, end.flowRight / 2.5),
      })
      return
    }
    let frame = 0
    let last = performance.now()
    let shown = 0
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      let next = lungs.current
      for (let left = dt; left > 0; left -= 0.02)
        next = stepLungs(next, settings, Math.min(0.02, left))
      lungs.current = next
      gas.current = {
        flow: settings.mode === 'closed' && !settings.capped ? 0 : next.flow,
        routes: routesOf(settings, next.flow > 0),
      }
      store.patch({ left: next.left / FULL, right: next.right / FULL })
      if (now - shown > 250) {
        shown = now
        setReading(next)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [settings, still, store])

  function reset() {
    lungs.current = REST_LUNGS
    trace.current = []
    setReading(REST_LUNGS)
  }
  return { reading, gas, lungs, reset }
}
