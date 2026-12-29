import { SIGNUP_PLACEMENTS } from './guest-metrics/events'
import { guestOrigin, referrerClass } from './guest-metrics/origin'
import { guestPage, guestPageKind } from './guest-metrics/pages'
import { resolveGuestReport } from './guest-visits.server'

const report = {
  visit: 'eed88a84-f45c-4bc9-af7a-35a5092ecde8',
  view: '0d1f3f2c-6d53-4a0c-8f5c-2b7f3e1f7a10',
  position: 2,
  page: 'rigid-bronchoscopy:learn',
  lesson: 'candidates',
  landing: 'home',
  locale: 'es',
  interface: 'next',
  seconds: 42,
  interacted: true,
  origin: { source: 'linkedin', medium: 'social', campaign: 'january-2027', referrer: 'linkedin' },
  events: [{ event: 'card_select', subject: 'rigid-bronchoscopy' }],
}

describe('the pages a guest is counted on', () => {
  it.each([
    ['/en', 'home', null],
    ['/zh-CN/search', 'search', null],
    ['/en/airway-stent-mechanics', 'airway-stent-mechanics', null],
    ['/en/board-prep/airway-stents', 'board-prep:airway-stents', null],
    ['/en/rigid-bronchoscopy/learn', 'rigid-bronchoscopy:learn', null],
    ['/en/rigid-bronchoscopy/learn/candidates', 'rigid-bronchoscopy:learn', 'candidates'],
    ['/en/thermal-ablation/laser-lab/', 'thermal-ablation:laser-lab', null],
    ['/en/mechanical-ventilation/learn', 'mechanical-ventilation', null],
    ['/en/learn/anatomy', 'anatomy', null],
    ['/en/learn/anatomy/airway', 'anatomy:airway', null],
    ['/en/learn/anatomy/branch-tracing/learn', 'anatomy:branch-tracing', null],
    ['/en/catalog/fluoroview', 'catalog:fluoroview', null],
    ['/en/challenges/where-am-i', 'challenges:where-am-i', null],
  ])('counts %s as %s, lesson %s', (path, page, lesson) => {
    expect(guestPage(path)).toEqual({ page, lesson })
    expect(guestPageKind(page)).not.toBeNull()
  })

  it.each([
    '/en/admin',
    '/en/dashboard',
    '/en/login',
    '/en/signup',
    '/en/reset-password',
    '/en/rigid-bronchoscopy/techniques',
    '/en/medical-thoracoscopy/wolf-preview',
    '/en/socrates',
    '/en/socrates/join/a1b2c3d4e5f6a7b8c9d0',
    '/en/preference-cards',
    '/en/preference-cards/share/a1b2c3d4e5f6a7b8c9d0',
    '/en/ip/cards/share/a1b2c3d4e5f6a7b8c9d0',
    '/en/board-prep/a/b',
    '/en/board-prep/someone@example.com',
    '/en/baxter-crrt',
    '/en/critical-care',
    '/en/development-beta',
    '/en/constructor',
    '/api/health',
  ])('does not count %s', (path) => {
    expect(guestPage(path)).toBeNull()
  })

  it('counts modules in development apart from the public site', () => {
    expect(guestPageKind('mechanical-ventilation')).toEqual({ kind: 'learning', group: 'preview' })
    expect(guestPageKind('rigid-bronchoscopy:learn')).toEqual({ kind: 'learning', group: 'public' })
    expect(guestPageKind('catalog:fluoroview')).toEqual({ kind: 'browse', group: 'public' })
    expect(guestPageKind('rigid-bronchoscopy:techniques')).toBeNull()
  })
})

describe('where a guest came from', () => {
  it('keeps only words from the lists', () => {
    expect(
      guestOrigin({
        source: 'LinkedIn',
        medium: 'social',
        campaign: 'january-2027',
        referrerHost: 'www.linkedin.com',
      }),
    ).toEqual(report.origin)
    const personal = guestOrigin({
      source: 'someone@example.com',
      medium: 'x'.repeat(5_000),
      campaign: 'For Jane Doe',
      referrerHost: 'patients.example.com',
    })
    expect(personal).toEqual({
      source: 'other',
      medium: 'other',
      campaign: 'other',
      referrer: 'other-site',
    })
    expect(guestOrigin({ source: ' ' })).toEqual({
      source: null,
      medium: null,
      campaign: null,
      referrer: 'none',
    })
  })

  it.each([
    [null, 'none'],
    ['www.google.co.uk', 'search'],
    ['duckduckgo.com', 'search'],
    ['mail.google.com', 'mail'],
    ['gemini.google.com', 'assistant'],
    ['lnkd.in', 'linkedin'],
    ['t.co', 'social'],
    ['notlinkedin.com', 'other-site'],
    ['docs.google.com', 'other-site'],
  ])('puts %s under %s', (host, kind) => {
    expect(referrerClass(host)).toBe(kind)
  })
})

describe('guest reports, on the server', () => {
  it('adds what kind of page it is', () => {
    expect(resolveGuestReport(report)).toEqual({ ...report, kind: 'learning', group: 'public' })
  })

  it('accepts every place a sign-up link can be', () => {
    for (const subject of SIGNUP_PLACEMENTS) {
      const events = [{ event: 'signup_select', subject }]
      expect(resolveGuestReport({ ...report, events })?.events).toEqual(events)
    }
  })

  it('leaves out an action about something the site does not have', () => {
    const events = [
      { event: 'card_select', subject: 'fluoroview' },
      { event: 'card_select', subject: 'jane-doe' },
      { event: 'challenge_open', subject: 'fluoroview' },
      { event: 'lesson_finish', subject: 'baxter-crrt' },
    ]
    expect(resolveGuestReport({ ...report, events })?.events).toEqual([events[0]])
  })

  it.each([
    ['nothing', null],
    ['an empty report', {}],
    ['an address', { ...report, path: '/en/preference-cards/share/token' }],
    ['a visit that is not random', { ...report, visit: 'jane-doe' }],
    ['a page not on the list', { ...report, page: 'preference-cards', lesson: null }],
    ['an invented chapter', { ...report, page: 'board-prep:jane-doe', lesson: null }],
    ['an invented lesson', { ...report, lesson: 'jane-doe' }],
    ['an invented first page', { ...report, landing: 'board-prep:jane-doe' }],
    ['a free-text campaign', { ...report, origin: { ...report.origin, campaign: 'jane-doe' } }],
    ['negative time', { ...report, seconds: -1 }],
    ['too much time', { ...report, seconds: 100_000 }],
    ['an unknown action', { ...report, events: [{ event: 'answer', subject: 'fluoroview' }] }],
  ])('refuses %s', (_name, value) => {
    expect(resolveGuestReport(value)).toBeNull()
  })
})
