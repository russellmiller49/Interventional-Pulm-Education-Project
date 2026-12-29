import { betaRollout } from '../rollout'
import { challenges } from './catalog'

export const dayMs = 86400000
export function pilotStart(date = process.env.QUICK_CHALLENGES_START) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const start = Date.parse(date + 'T00:00:00Z')
  return Number.isFinite(start) && new Date(start).toISOString().slice(0, 10) === date
    ? start
    : null
}

export function pilot(
  now = Date.now(),
  start = pilotStart(),
  disabled = process.env.QUICK_CHALLENGES_WITHDRAWN ?? '',
) {
  if (start === null || now < start) return null
  const withdrawn = new Set(disabled.split(',').map((s) => s.trim()))
  const available = challenges.filter(
    (item) => !withdrawn.has(item.slug) && betaRollout[item.moduleId].stage !== 'withheld',
  )
  const week = Math.floor((now - start) / (7 * dayMs))
  return { available, featured: available.find((item) => item === challenges[week]) }
}
