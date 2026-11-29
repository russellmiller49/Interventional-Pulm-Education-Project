import type { AdapterReading, AdapterUnit } from '../types'

/** Shared shape of the self-paced records: opened ids, reviewed ids, a timestamp. */
export function selfPacedReading(input: {
  noun: string
  units: readonly AdapterUnit[]
  opened: readonly string[]
  reviewed: readonly string[] | null
  updatedAt?: string | null
  resumeHref?: string | null
}): AdapterReading {
  const known = new Set(input.units.map((unit) => unit.id))
  const keep = (ids: readonly string[]) => [...new Set(ids.filter((id) => known.has(id)))]
  const updatedAt = input.updatedAt && !input.updatedAt.startsWith('1970-') ? input.updatedAt : null
  return {
    noun: input.noun,
    units: input.units,
    openedIds: keep(input.opened),
    reviewedIds: input.reviewed ? keep(input.reviewed) : null,
    updatedAt,
    resumeHref: input.resumeHref ?? null,
  }
}
