import { held, marking, searching, shown } from '@/features/eus-b-guided/testing/observations'
import type { EusbObservation } from '@/lib/eus-b-guided-bridge'
import { eusbLab, type EusbLabId, type EusbPose } from '@/lib/eus-b-guided-contract'

/*
 * What the lab posts along the expert path, for the tests and the development hook. The positions
 * are the lab's own reference views in case 001 (`EBUS-course/apps/web/src/eus-b-guided`), which
 * its tests hold every find-the-view task to; the lab itself draws the images.
 */
const VIEWS: Partial<
  Record<EusbLabId, { pose: EusbPose; depthCm: number; region: 'esophagus' | 'stomach' }>
> = {
  'station-8-reach': {
    pose: { sMm: 203, rollDeg: 30, flexDeg: 0 },
    depthCm: 37.8,
    region: 'esophagus',
  },
  'station-9-reach': {
    pose: { sMm: 167, rollDeg: 63, flexDeg: 0 },
    depthCm: 34.2,
    region: 'esophagus',
  },
  'celiac-rotate': {
    pose: { sMm: 260, rollDeg: 111, flexDeg: 0 },
    depthCm: 43.5,
    region: 'stomach',
  },
  'adrenal-reach': {
    pose: { sMm: 271, rollDeg: 168, flexDeg: 0 },
    depthCm: 44.6,
    region: 'stomach',
  },
}

function at(labId: EusbLabId, obs: EusbObservation): EusbObservation {
  const view = VIEWS[labId]
  if (!view) return obs
  const image = obs.target?.foundAt ?? obs.target?.shownAt
  const moved = image && { ...image, pose: view.pose }
  return {
    ...obs,
    pose: view.pose,
    depthCm: view.depthCm,
    region: view.region,
    target: obs.target && {
      ...obs.target,
      ...(obs.target.foundAt ? { foundAt: moved } : {}),
      ...(obs.target.shownAt ? { shownAt: moved } : {}),
    },
  }
}

export const opened = (labId: EusbLabId) =>
  eusbLab(labId).kind === 'identify' ? marking(labId) : searching(labId)
export const foundView = (labId: EusbLabId) => at(labId, held(labId))
export const shownView = (labId: EusbLabId) => at(labId, shown(labId))
export const marked = (labId: EusbLabId, keys: string[], shownKeys: string[] = [], wrong = 0) =>
  marking(labId, keys, shownKeys, wrong)

/** Every observation of one lab on the expert path. */
export function expertObservations(labId: EusbLabId): EusbObservation[] {
  const asked = eusbLab(labId).landmarks ?? []
  return eusbLab(labId).kind === 'identify'
    ? [opened(labId), ...asked.map((_, index) => marked(labId, asked.slice(0, index + 1)))]
    : [opened(labId), foundView(labId)]
}
