/** @jest-environment jsdom */
import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { catalogEntries, catalogEntryById } from '../../catalog/modules'
import { adapterModuleIds, readModuleRecord } from './index'

beforeEach(() => window.localStorage.clear())

describe('progress adapters', () => {
  it('exist for exactly the modules the catalog says can be tracked', () => {
    const tracked = catalogEntries
      .filter((entry) => entry.progress === 'tracked')
      .map((entry) => entry.id)
    expect([...adapterModuleIds].sort()).toEqual(tracked.sort())
  })

  it.each(adapterModuleIds)('%s reads an empty browser as nothing started', async (moduleId) => {
    const reading = await readModuleRecord(moduleId)
    expect(reading).not.toBeNull()
    expect(reading!.noun).not.toBe('')
    expect(reading!.openedIds).toEqual([])
    expect(reading!.reviewedIds ?? []).toEqual([])
    const total = reading!.total ?? reading!.units.length
    expect(total).toBeGreaterThan(0)
    expect(new Set(reading!.units.map((unit) => unit.id)).size).toBe(reading!.units.length)
    for (const unit of reading!.units) {
      expect(unit.title).not.toBe('')
      if (unit.href) expect(unit.href.startsWith(catalogEntryById(moduleId)!.path)).toBe(true)
    }
  })

  it.each(adapterModuleIds)('%s survives a record it cannot read', async (moduleId) => {
    for (let index = 0; index < 40; index += 1) window.localStorage.setItem(`junk-${index}`, '{')
    // Every key any module uses, filled with something that is not its record.
    for (const key of [
      'ip-bronchoscopy-foundations-self-paced-v1',
      'ip-ebus-guided-self-paced-v1',
      'ip-eus-b-guided-v1',
      'ip-peripheral-imaging-self-paced-v1',
      'branch-tracing.self-paced-v1',
      'mechanical-ventilation-self-paced-v1',
      'icu-hemodynamics-self-paced-v1',
      'cardiohelp-ecmo-progress-v1',
      'baxter-crrt-progress-v3',
      'interventionalpulm:mcs-progress:v1',
      'ip-pleural-module-progress-v1',
      'ip-board-review-progress',
      'course-lessons-rigid-bronchoscopy',
      'course-lessons-therapeutic-bronchoscopy',
      'course-lessons-thermal-ablation',
      'course-lessons-peripheral-ablation',
      'trach-lessons-v2',
      'thoracoscopy-lessons-v1',
    ]) {
      window.localStorage.setItem(key, '{"version":"nope","visitedLessonIds":7}')
    }
    const reading = await readModuleRecord(moduleId)
    expect(reading).not.toBeNull()
    expect(reading!.openedIds).toEqual([])
  })

  it('reads what a module recorded: sections opened and reviewed', async () => {
    const { bronchPathwaySections } =
      await import('@/features/bronchoscopy-foundations/content/pathway')
    const [first, second] = bronchPathwaySections
    window.localStorage.setItem(
      'ip-bronchoscopy-foundations-self-paced-v1',
      JSON.stringify({
        version: 1,
        lastSectionId: second.id,
        visitedSectionIds: [first.id, second.id],
        reviewedSectionIds: [first.id],
        reviewLaterSectionIds: [],
        surveySnapshot: null,
        updatedAt: '2026-11-29T10:00:00.000Z',
      }),
    )
    const reading = await readModuleRecord('bronchoscopy-foundations')
    expect(reading).toMatchObject({
      openedIds: [first.id, second.id],
      reviewedIds: [first.id],
      updatedAt: '2026-11-29T10:00:00.000Z',
    })
    expect(reading!.resumeHref).toContain(second.id)
  })

  it('reads the lessons, cases and assessment of a procedure module as it records them', async () => {
    const [{ rigidCourse }, { finishLesson }, { markModuleSection }, trach] = await Promise.all([
      import('@/features/rigid-bronchoscopy/course/course'),
      import('@/features/procedure-course/lesson/progress'),
      import('@/features/learning-module/engine/moduleProgress'),
      import('@/features/tracheostomy/lessons/progress'),
    ])
    const [first, second] = rigidCourse.lessons
    finishLesson(rigidCourse, first.id)
    markModuleSection('rigid-bronchoscopy', 'practice', true)
    const rigid = await readModuleRecord('rigid-bronchoscopy')
    expect(rigid!.reviewedIds).toEqual([first.id, 'practice'])
    expect(rigid!.units).toHaveLength(rigidCourse.lessons.length + 2)
    expect(rigid!.resumeHref).toBe(`/rigid-bronchoscopy/learn/${second.id}`)

    trach.finishLesson('tube')
    expect((await readModuleRecord('tracheostomy'))!.reviewedIds).toEqual(['tube'])
    const thoracoscopy = await import('@/features/thoracoscopy/lessons/progress')
    thoracoscopy.finishLesson('port')
    expect((await readModuleRecord('medical-thoracoscopy'))!.reviewedIds).toEqual(['port'])
  })

  it('keeps the board review chapter count in step with the content', () => {
    const chapters = readdirSync(join(process.cwd(), 'content/modules/board')).filter((file) =>
      file.endsWith('.mdx'),
    )
    expect(catalogEntryById('board-prep')?.units?.count).toBe(chapters.length)
  })

  it('has no adapter, and so no record, for a module outside the catalog', async () => {
    expect(await readModuleRecord('board-navigator')).toBeNull()
  })
})
