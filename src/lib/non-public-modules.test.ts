import {
  getNonPublicModuleStatuses,
  moduleAccessMode,
  nonPublicModuleGroups,
  nonPublicModules,
} from './non-public-modules'
import { isPublicPath, isPublicUnlistedPath, getRequiredEntitlement } from './site-auth/access'
import { isDraftModulePath } from './draft-modules'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'

describe('non-public module index', () => {
  it('never lists a module as non-public that is publicly indexable', () => {
    // The whole point of the page is "not part of the public site yet". A module that has
    // become fully public and indexable does not belong on it.
    const indexable = getNonPublicModuleStatuses().filter((entry) => entry.accessMode === 'public')
    expect(indexable.map((entry) => entry.path)).toEqual([])
  })

  it('keeps every listed module out of site navigation', () => {
    const visible = getNonPublicModuleStatuses().filter((entry) => !entry.hiddenFromNavigation)
    expect(visible.map((entry) => entry.path)).toEqual([])
  })

  it('uses only declared groups, and every group has at least one module', () => {
    for (const entry of nonPublicModules) {
      expect(nonPublicModuleGroups).toContain(entry.group)
    }
    for (const group of nonPublicModuleGroups) {
      expect(nonPublicModules.some((entry) => entry.group === group)).toBe(true)
    }
  })

  it('has no duplicate paths', () => {
    const paths = nonPublicModules.map((entry) => entry.path)
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('reads access from the site gate rather than recording it', () => {
    // Derived, not stored — so the page cannot claim a level the proxy does not enforce.
    expect(moduleAccessMode('/critical-care')).toBe('direct-link')
    expect(moduleAccessMode('/literature-atlas')).toBe('direct-link')
    expect(moduleAccessMode('/login')).toBe('public')
    expect(moduleAccessMode('/terms')).toBe('public')
    expect(moduleAccessMode('/privacy')).toBe('public')
    expect(moduleAccessMode('/dashboard')).toBe('sign-in')
  })
})

describe('beta direct-link access', () => {
  const betaLinkModules = [
    '/preference-cards',
    '/critical-care',
    '/pleural-procedures/pleural-ultrasound-simulator',
    '/literature-atlas',
  ]

  it.each(betaLinkModules)('lets a signed-out beta tester open %s', (path) => {
    expect(isPublicPath(path)).toBe(true)
    // Public alone is not enough — it must also be unlisted, which is what applies
    // noindex/nofollow/noarchive in the proxy.
    expect(isPublicUnlistedPath(path)).toBe(true)
  })

  it('opens both synchronized airway cases and the dolphin anatomy model by direct link', () => {
    for (const path of [
      '/learn/anatomy/airway',
      '/learn/anatomy/dolphin-airway',
      '/learn/anatomy/dolphin',
    ]) {
      expect(moduleAccessMode(path)).toBe('direct-link')
      expect(isDraftModulePath(path)).toBe(false)
      expect(nonPublicModules.some((entry) => entry.path === path)).toBe(true)
      // The proxy lets these through, but a layout draft guard would still answer 404 to
      // everyone but site admins in production, which no dev server shows.
      const segments = ['src', 'app', '[locale]', ...path.split('/').filter(Boolean)]
      for (let depth = 3; depth <= segments.length; depth++) {
        const layout = join(process.cwd(), ...segments.slice(0, depth), 'layout.tsx')
        if (existsSync(layout)) {
          expect(readFileSync(layout, 'utf8')).not.toContain('assertDraftModulesEnabled')
        }
      }
    }
  })

  it('opens the ultrasound simulator and nothing else under pleural procedures', () => {
    const app = join(process.cwd(), 'src', 'app', '[locale]')
    const guarded = (folder: string) => {
      const parts = relative(app, folder).split('/')
      return parts.some((_, depth) => {
        const layout = join(app, ...parts.slice(0, depth + 1), 'layout.tsx')
        return (
          existsSync(layout) && readFileSync(layout, 'utf8').includes('assertDraftModulesEnabled')
        )
      })
    }
    const pages = (folder: string): string[] =>
      readdirSync(folder, { recursive: true, encoding: 'utf8' })
        .filter((file) => file.endsWith('page.tsx'))
        .map((file) => join(folder, file, '..'))

    // Next.js serves both folders at `/pleural-procedures/…`; only the second skips the guard.
    const inside = pages(join(app, 'pleural-procedures'))
    const open = pages(join(app, '(direct-link)'))
    expect(inside.length).toBeGreaterThan(20)
    expect(inside.filter((page) => !guarded(page))).toEqual([])
    expect(open.filter(guarded)).toEqual([])
    expect(open.map((page) => relative(app, page))).toEqual([
      '(direct-link)/pleural-procedures/pleural-ultrasound-simulator',
    ])
    expect(moduleAccessMode('/pleural-procedures/pleural-ultrasound-simulator')).toBe('direct-link')
  })

  it('extends the preference-card bypass to its subroutes', () => {
    for (const path of [
      '/preference-cards/catalog',
      '/preference-cards/catalog/uses/AIRWAY_STENT_SILICONE_STRAIGHT',
      '/preference-cards/new',
      '/preference-cards/sets',
    ]) {
      expect(isPublicUnlistedPath(path)).toBe(true)
    }
  })

  it('still requires site_admin for the admin surfaces', () => {
    // Opening the module to beta testers must not open its admin pages.
    for (const path of [
      '/admin',
      '/admin/modules',
      '/admin/preference-cards/formulary',
      '/admin/preference-cards/catalog-qa',
    ]) {
      expect(getRequiredEntitlement(path, new URLSearchParams())).toBe('site_admin')
    }
  })

  it('leaves modules that were not opened up still requiring sign-in', () => {
    for (const path of [
      '/literature',
      '/rapid-onsite-cytology',
      '/pleural-procedures/pleuroscopy',
    ]) {
      expect(isPublicPath(path)).toBe(false)
    }
  })
})
