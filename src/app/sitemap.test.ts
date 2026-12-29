import { boardReviewChapters } from '@/data/board-review'
import { isPublicListedPath } from '@/lib/site-auth/access'

import robots from './robots'
import sitemap from './sitemap'

const paths = () => sitemap().map((entry) => new URL(entry.url).pathname)

describe('sitemap', () => {
  it('lists only pages that open without an account', () => {
    expect(paths().length).toBeGreaterThan(0)
    expect(paths().filter((path) => !isPublicListedPath(path))).toEqual([])
  })

  it('lists each page once, at its localized address, with its other languages', () => {
    expect(new Set(paths()).size).toBe(paths().length)
    expect(paths()).toEqual(expect.arrayContaining(['/en', '/es', '/zh-CN']))
    for (const chapter of boardReviewChapters) {
      expect(paths()).toContain(`/en/board-prep/${chapter.slug}`)
    }

    const simulator = sitemap().find((entry) => entry.url.endsWith('/es/ebus-training/simulator'))
    expect(simulator?.alternates?.languages).toEqual({
      en: expect.stringMatching(/\/en\/ebus-training\/simulator$/),
      es: expect.stringMatching(/\/es\/ebus-training\/simulator$/),
      'zh-CN': expect.stringMatching(/\/zh-CN\/ebus-training\/simulator$/),
      'x-default': expect.stringMatching(/\/en\/ebus-training\/simulator$/),
    })
  })

  it('drops no page the list names', () => {
    // A path that is not public is filtered out, so a rename would otherwise vanish quietly.
    for (const path of [
      '/airway-stent-mechanics',
      '/bronch-navigation-trainer',
      '/fluoroview',
      '/journal-club-podcasts',
      '/learn/anatomy',
      '/medical-thoracoscopy/learn/survey',
      '/medical-thoracoscopy/simulator',
      '/peripheral-ablation/learn/margin',
      '/peripheral-ablation/practice',
      '/resources/creative-commons',
      '/rigid-bronchoscopy/learn/intubation',
      '/rigid-bronchoscopy/practice',
      '/therapeutic-bronchoscopy',
      '/therapeutic-bronchoscopy/learn/heat',
      '/therapeutic-bronchoscopy/simulator',
      '/thermal-ablation',
      '/thermal-ablation/laser-lab',
      '/thermal-ablation/learn/argon',
      '/tnm-9-staging',
      '/tracheostomy/learn/procedure',
      '/tracheostomy/practice',
    ]) {
      expect(paths()).toContain(`/en${path}`)
    }
  })
})

describe('robots.txt', () => {
  it('names the sitemap, closes the private areas and leaves noindex pages crawlable', () => {
    const { rules, sitemap: sitemapUrl } = robots()
    const { allow, disallow } = Array.isArray(rules) ? rules[0] : rules
    const closed = [disallow ?? []].flat()

    expect(sitemapUrl).toMatch(/^https?:\/\/.+\/sitemap\.xml$/)
    expect(allow).toBe('/')
    expect(closed).toEqual(
      expect.arrayContaining(['/api/', '/admin', '/en/admin', '/zh-CN/admin', '/es/dashboard']),
    )
    // Blocking these would hide the noindex header that keeps them out of search.
    for (const path of ['/en/mechanical-ventilation', '/en/search', '/en/literature-atlas']) {
      expect(closed.some((prefix) => path.startsWith(prefix))).toBe(false)
    }
  })
})

describe('the rebuilt interface in the sitemap', () => {
  const load = (stage: string, released: string[]) => {
    jest.resetModules()
    jest.doMock('../../config/site-interface.json', () => ({
      stage,
      locales: ['en'],
      programTools: 'coming-soon',
    }))
    jest.doMock('../../config/public-challenges.json', () => ({ released }))
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const listed = (require('./sitemap') as typeof import('./sitemap')).default()
    return listed.map((entry) => new URL(entry.url).pathname)
  }

  it('stays out while it is in preview', () => {
    expect(load('preview', ['peak-pressure-alarm']).join()).not.toMatch(/catalog|challenges/)
  })

  it('joins at launch, in English, with the released challenges and no personal page', () => {
    const live = load('live', ['peak-pressure-alarm'])
    expect(live).toEqual(
      expect.arrayContaining([
        '/en/catalog',
        '/en/catalog/fluoroview',
        '/en/paths/central-airway',
        '/en/challenges/peak-pressure-alarm',
      ]),
    )
    expect(live.filter((path) => path.startsWith('/en/challenges/'))).toHaveLength(1)
    expect(
      live.filter((path) => /^\/(en\/(plan|progress|account)|es\/catalog)/.test(path)),
    ).toEqual([])
    expect(load('live', [])).not.toContain('/en/challenges')
  })
})
