import { betaModuleById } from '@/features/module-beta/catalog'
import { betaRollout, hubBetaModules } from '@/features/module-beta/rollout'
import { isDraftModulePath, isUnlistedModulePath } from '@/lib/draft-modules'
import { nonPublicModules } from '@/lib/non-public-modules'

import {
  catalogEntries as catalogModules,
  catalogEntryById as catalogModuleById,
  catalogEntryForPath as catalogModuleForPath,
  catalogTracks,
  entriesInTrack as modulesInTrack,
  focusAreas,
  learningPaths,
  suggestFocusFromProfile,
} from './index'
import { getCatalogModules } from './resolve'

const hubIds = new Set<string>(hubBetaModules.map((entry) => entry.id))

describe('module catalog: what may be listed', () => {
  it('lists every beta-hub module, and no withheld one', () => {
    const listed = new Set(catalogModules.flatMap((entry) => (entry.betaId ? [entry.betaId] : [])))
    expect([...listed].sort()).toEqual([...hubIds].sort())
    for (const [id, rollout] of Object.entries(betaRollout)) {
      if (rollout.stage === 'withheld') expect(listed.has(id)).toBe(false)
    }
  })

  it('opens each beta module at the address the hub uses', () => {
    for (const entry of catalogModules.filter((item) => item.source === 'beta')) {
      expect(betaModuleById(entry.betaId!)?.path).toBe(entry.path)
    }
  })

  it('lists no other module that the public site does not already list', () => {
    for (const entry of catalogModules.filter((item) => item.source === 'established')) {
      expect({ id: entry.id, draft: isDraftModulePath(entry.path) }).toEqual({
        id: entry.id,
        draft: false,
      })
      expect({ id: entry.id, unlisted: isUnlistedModulePath(entry.path) }).toEqual({
        id: entry.id,
        unlisted: false,
      })
    }
  })

  it('keeps every non-public module that is not on the hub out of every link', () => {
    const hubPaths = new Set<string>(hubBetaModules.map((entry) => entry.path))
    const links = catalogModules.flatMap((entry) => [
      entry.path,
      ...entry.parts.map((part) => part.href),
    ])
    for (const hidden of nonPublicModules.filter((entry) => !hubPaths.has(entry.path))) {
      for (const link of links) {
        expect(link === hidden.path || link.startsWith(`${hidden.path}/`)).toBe(false)
      }
    }
  })

  it('never pins a beta module duration here; the hub estimate is the one source', () => {
    for (const entry of catalogModules.filter((item) => item.source === 'beta')) {
      expect({ id: entry.id, minutes: entry.minutes, units: entry.units }).toEqual({
        id: entry.id,
        minutes: undefined,
        units: undefined,
      })
    }
    for (const entry of getCatalogModules().filter((item) => item.source === 'beta')) {
      const rollout = betaRollout[entry.betaId as keyof typeof betaRollout]
      expect({ id: entry.id, minutes: entry.minutes }).toEqual({
        id: entry.id,
        minutes: rollout.note?.estimate?.minutes,
      })
    }
  })

  it('gives every module something a study plan can schedule', () => {
    for (const entry of catalogModules) {
      expect({
        id: entry.id,
        schedulable: (entry.minutes ?? entry.planMinutes) !== undefined || entry.source === 'beta',
      }).toEqual({ id: entry.id, schedulable: true })
    }
    for (const entry of getCatalogModules()) expect(entry.planMinutes).toBeGreaterThan(0)
  })
})

describe('module catalog: shape', () => {
  it('has unique ids and paths', () => {
    expect(new Set(catalogModules.map((entry) => entry.id)).size).toBe(catalogModules.length)
    expect(new Set(catalogModules.map((entry) => entry.path)).size).toBe(catalogModules.length)
  })

  it('gives every track at least one module and every module a known track', () => {
    for (const track of catalogTracks) expect(modulesInTrack(track.id).length).toBeGreaterThan(0)
    const trackIds = new Set(catalogTracks.map((track) => track.id))
    for (const entry of catalogModules) expect(trackIds.has(entry.track)).toBe(true)
  })

  it('keeps part links inside the module', () => {
    for (const entry of catalogModules) {
      for (const part of entry.parts) expect(part.href.startsWith(`${entry.path}/`)).toBe(true)
    }
  })

  it('offers the step policy only where progress can be read', () => {
    for (const entry of catalogModules.filter((item) => item.stepPolicy)) {
      expect(entry.progress).toBe('tracked')
    }
  })

  it('resolves a page to its module by the longest path', () => {
    expect(catalogModuleForPath('/learn/anatomy')?.id).toBe('anatomy-viewer')
    expect(catalogModuleForPath('/learn/anatomy/airway')?.id).toBe('synchronized-anatomy')
    expect(catalogModuleForPath('/learn/anatomy/branch-tracing/learn')?.id).toBe('branch-tracing')
    expect(catalogModuleForPath('/learn/anatomy/dolphin')).toBeUndefined()
    expect(catalogModuleForPath('/ebus-guided/learn')?.id).toBe('ebus-guided')
    expect(catalogModuleForPath('/board-navigator')).toBeUndefined()
  })
})

describe('learning paths and focus', () => {
  it('uses only catalog modules, each once per path', () => {
    for (const path of learningPaths) {
      const ids = path.steps.map((step) => step.moduleId)
      expect(new Set(ids).size).toBe(ids.length)
      for (const id of ids) expect(catalogModuleById(id)).toBeDefined()
    }
  })

  it('uses only known focus areas', () => {
    const known = new Set(focusAreas.map((entry) => entry.id))
    for (const entry of catalogModules)
      for (const id of entry.focus) expect(known.has(id)).toBe(true)
    for (const path of learningPaths) for (const id of path.focus) expect(known.has(id)).toBe(true)
  })

  it('gives every focus area a module and a path', () => {
    for (const area of focusAreas) {
      expect(catalogModules.some((entry) => entry.focus.includes(area.id))).toBe(true)
      expect(learningPaths.some((path) => path.focus.includes(area.id))).toBe(true)
    }
  })

  it('suggests focus from the registration profile', () => {
    expect(
      suggestFocusFromProfile({ interests: ['ebus'], learningGoals: ['board_preparation'] }),
    ).toEqual(['ebus-staging', 'board-review'])
    expect(suggestFocusFromProfile({ professionalRole: 'intensivist' })).toEqual([
      'critical-care-support',
    ])
    expect(suggestFocusFromProfile({})).toEqual([])
  })
})
