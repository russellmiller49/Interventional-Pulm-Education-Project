import { edgeDistance } from './margin'
import { type Application, type Setting, solveZone, type Zone } from './solver'

export interface Job {
  id: number
  volume?: Uint8Array
  setting: Setting
  applications: Application[]
}

/** A solved zone, with distances to its edge in place of raw injury. */
export interface Solved extends Omit<Zone, 'injury'> {
  edge: Uint8Array[]
}

let data: Uint8Array | null = null

self.onmessage = ({ data: job }: MessageEvent<Job>) => {
  if (job.volume) data = job.volume
  if (!data) return
  const { injury, ...rest } = solveZone({ data }, job.setting, job.applications)
  const solved: Solved = { ...rest, edge: injury.map(edgeDistance) }
  self.postMessage(
    { id: job.id, solved },
    { transfer: [...solved.edge, ...solved.heat].map((a) => a.buffer as ArrayBuffer) },
  )
}
