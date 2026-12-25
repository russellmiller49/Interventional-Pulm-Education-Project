import { useEffect, useMemo, useState } from 'react'

import type { Vec3 } from '@/features/procedure-course/stage/label'

import type { SiteId } from '../engine/block'
import { type Lesion, lesionAt } from '../engine/lesion'
import { marginOf, zoneSpan } from '../engine/margin'
import { axisTo, plannedAt, routeTo } from '../engine/route'
import type { Application, Energy, Flow } from '../engine/solver'
import { useZone } from '../engine/useZone'
import type { Solved } from '../engine/zone.worker'
import { type AblationPose, AblationStore, poseFor } from '../scene/pose'

/** One delivery of energy, placed relative to the center of the tumor. */
export interface Shot {
  energy: Energy
  /** 0-1 of the range offered. */
  dose: number
  boosted?: boolean
  /** Millimeters past (+) or short of (-) the center, along the tool. */
  along?: number
  /** Millimeters off the center: patient left, cranial, anterior. */
  offset?: Vec3
}

interface Plan {
  site: SiteId
  lesion?: Partial<Omit<Lesion, 'centre'>>
  flow?: Flow
  shots: Shot[]
  pose?: Partial<AblationPose>
}

/** Size, margin and temperatures of the zone in one of its frames. */
function readZone(solved: Solved, lesion: Lesion, applications: Application[], frame: number) {
  const { at, axis } = applications[applications.length - 1]
  return {
    minutes: solved.times[frame],
    tip: solved.tip[frame],
    impedance: solved.impedance[frame],
    power: solved.power[frame],
    margin: marginOf(lesion, solved.edge[frame]),
    span: zoneSpan(solved.edge[frame], at, axis),
  }
}

/** Readings at a moment, 0-1 of the whole treatment; null until the zone is ready. */
export function useReading(
  {
    solved,
    ready,
    lesion,
    applications,
  }: Pick<ReturnType<typeof useAblation>, 'solved' | 'ready' | 'lesion' | 'applications'>,
  t: number,
) {
  const frame = solved ? Math.round(t * (solved.edge.length - 1)) : 0
  return useMemo(
    () => (solved && ready ? readZone(solved, lesion, applications, frame) : null),
    [applications, frame, lesion, ready, solved],
  )
}

/** A tumor, a tool on its way to it, and the zone solved for the plan. */
export function useAblation({ site, lesion: shape, flow = 'usual', shots, pose }: Plan) {
  const { radius, shape: form, subsolid } = shape ?? {}
  const lesion = useMemo(
    () => lesionAt(site, { radius, shape: form, subsolid }),
    [form, radius, site, subsolid],
  )
  const key = JSON.stringify(shots)
  const applications = useMemo(
    () =>
      (JSON.parse(key) as Shot[]).map(({ along, offset, ...shot }): Application => {
        const at = plannedAt(site, shot.energy, along, offset)
        return { ...shot, at, axis: axisTo(site, at) }
      }),
    [key, site],
  )
  const last = applications[applications.length - 1]
  const at = last?.at.join()
  const route = useMemo(
    () => routeTo(site, at ? (at.split(',').map(Number) as Vec3) : plannedAt(site, 'mwa')),
    [at, site],
  )
  const { solved, ready } = useZone({ lesion, flow }, applications.length ? applications : null)
  const [store] = useState(() => new AblationStore(poseFor(site, pose)))
  // A new tumor: the scan planes move to it.
  useEffect(() => {
    const { x, y, z } = poseFor(site)
    store.patch({ x, y, z })
  }, [site, store])
  return { lesion, applications, route, solved, ready, store, energy: last?.energy ?? 'mwa' }
}
