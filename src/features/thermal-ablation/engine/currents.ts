import { useEffect, useState } from 'react'

import type { Vec3 } from '@/features/procedure-course/stage/label'

export type Contact = '1.0' | '0.5' | '0.25'
export const padSites = {
  'thigh-right': 'Right thigh',
  'thigh-left': 'Left thigh',
  'buttock-right': 'Right buttock',
  'back-right': 'Right back',
  'back-left': 'Left back',
} as const
export type PadSiteId = keyof typeof padSites

/** Paths of the current from a tumor in the left main bronchus to one pad. */
export interface PadSite {
  /** Corners of each path, mm: x left, y up, z front. */
  lines: number[][]
  ohms: number
  /** Volts per ampere between tip and ring of the lead, and between tip and generator. */
  near: number
  far: number
  middle: Vec3
  out: Vec3
  long: Vec3
}
export interface Currents {
  tumor: Vec3
  can: Vec3
  lead: Vec3[]
  pad: { length: number; width: number; density: Record<Contact, number[][]> }
  sites: Record<PadSiteId, PadSite>
}

let loading: Promise<Currents> | null = null
const load = () =>
  (loading ??= fetch('/thermal-ablation/body/v1/currents.json').then((answer) => {
    if (!answer.ok) throw new Error(`currents: ${answer.status}`)
    return answer.json() as Promise<Currents>
  }))

/** The solved paths, or null until they have arrived. */
export function useCurrents() {
  const [state, setState] = useState<{ data: Currents | null; failed: boolean }>({
    data: null,
    failed: false,
  })
  useEffect(() => {
    let live = true
    load().then(
      (data) => live && setState({ data, failed: false }),
      () => {
        loading = null
        if (live) setState({ data: null, failed: true })
      },
    )
    return () => {
      live = false
    }
  }, [])
  return state
}

/** Average current density under the pad and the heat it makes, against full contact. */
export const underPad = (contact: Contact) => {
  const density = 1 / Number(contact)
  return { density, heat: density ** 2 }
}
