import { criticalCareLearningPathway } from '@/features/critical-care/content/learningPathways'
import { ecmoLearnSectionHref } from '@/features/cardiohelp-ecmo/content/pathwayResolver'
import { readLearningProgress } from '@/features/cardiohelp-ecmo/engine/progress'

import type { ProgressAdapter } from '../types'
import { selfPacedReading } from './selfPaced'

type Track = 'vv' | 'va'

function openedOnTrack(visited: readonly string[], track: Track) {
  const prefix = `learn:${track}:`
  return visited.filter((id) => id.startsWith(prefix)).map((id) => id.slice(prefix.length))
}

/*
 * ECMO teaches two tracks with their own section orders. The outline shown is the track the
 * learner has opened more of (VV until they open anything), and unit ids carry the track so the
 * two never collide. The record keeps what was opened; it has no reviewed mark.
 */
export const read: ProgressAdapter = () => {
  const progress = readLearningProgress()
  const visited = progress.visitedTopicIds ?? []
  const opened = { vv: openedOnTrack(visited, 'vv'), va: openedOnTrack(visited, 'va') }
  const track: Track = opened.va.length > opened.vv.length ? 'va' : 'vv'
  const sections = criticalCareLearningPathway('cardiohelp-ecmo', track).sections

  return selfPacedReading({
    noun: track === 'va' ? 'sections on the VA track' : 'sections on the VV track',
    units: sections.map((section) => ({
      id: `${track}:${section.id}`,
      title: section.title,
      href: ecmoLearnSectionHref(section.id, track),
      minutes: section.minutes,
    })),
    opened: opened[track].map((id) => `${track}:${id}`),
    reviewed: null,
  })
}
