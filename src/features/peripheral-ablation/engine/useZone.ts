import { useEffect, useMemo, useState } from 'react'

import { VOLUME_BYTES } from './block'
import type { Application, Setting } from './solver'
import type { Solved } from './zone.worker'

let volume: Promise<Uint8Array> | undefined

/** The block's grid, downloaded once. */
export function loadVolume(): Promise<Uint8Array> {
  volume ??= fetch('/peripheral-ablation/block/v1/volume.bin.gz')
    .then(async (response) => {
      if (!response.ok || !response.body) throw new Error('The lung block did not load')
      let bytes = new Uint8Array(await response.arrayBuffer())
      // Some hosts send the file already unpacked.
      if (bytes[0] === 0x1f && bytes[1] === 0x8b)
        bytes = new Uint8Array(
          await new Response(
            new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),
          ).arrayBuffer(),
        )
      if (bytes.length !== VOLUME_BYTES) throw new Error('The lung block did not load')
      return bytes
    })
    .catch((error) => {
      volume = undefined
      throw error
    })
  return volume
}

let worker: Worker | undefined
let sent = false
let jobs = 0
const waiting = new Map<number, (solved: Solved) => void>()
const solvedZones = new Map<string, Promise<Solved>>()

function solve(setting: Setting, applications: Application[]): Promise<Solved> {
  const key = JSON.stringify([setting, applications])
  const known = solvedZones.get(key)
  if (known) return known
  const result = loadVolume().then(
    (bytes) =>
      new Promise<Solved>((resolve) => {
        if (!worker) {
          worker = new Worker(new URL('./zone.worker.ts', import.meta.url))
          worker.onmessage = ({ data }: MessageEvent<{ id: number; solved: Solved }>) => {
            waiting.get(data.id)?.(data.solved)
            waiting.delete(data.id)
          }
        }
        const id = (jobs += 1)
        waiting.set(id, resolve)
        worker.postMessage({ id, volume: sent ? undefined : bytes, setting, applications })
        sent = true
      }),
  )
  solvedZones.set(key, result)
  result.catch(() => solvedZones.delete(key))
  if (solvedZones.size > 8) solvedZones.delete(solvedZones.keys().next().value!)
  return result
}

/** Solves the zone for a plan. Keeps the last one until the next is ready. */
export function useZone(setting: Setting, applications: Application[] | null) {
  const key = JSON.stringify([setting, applications])
  const plan = useMemo(() => JSON.parse(key) as [Setting, Application[] | null], [key])
  const [state, setState] = useState<{ key: string; solved: Solved | null }>({
    key: '',
    solved: null,
  })
  useEffect(() => {
    let live = true
    const [where, what] = plan
    const work = what?.length ? solve(where, what) : Promise.resolve(null)
    work.then(
      (solved) => live && setState({ key, solved }),
      () => {},
    )
    return () => {
      live = false
    }
  }, [key, plan])
  return { solved: state.solved, ready: state.key === key }
}
