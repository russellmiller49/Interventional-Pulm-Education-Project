import { guestPageKey } from './guest-visits'
import { resolveGuestVisit } from './guest-visits.server'

const report = {
  visitId: 'eed88a84-f45c-4bc9-af7a-35a5092ecde8',
  path: '/es/board-prep/rigid-bronchoscopy',
  activeSeconds: 42,
  interacted: true,
}

describe('guest page names', () => {
  it.each([
    ['/en', 'home'],
    ['/zh-CN/search', 'search'],
    ['/en/airway-stent-mechanics', 'airway-stent-mechanics'],
    ['/en/rigid-bronchoscopy/learn', 'rigid-bronchoscopy:learn'],
    ['/en/mechanical-ventilation', 'mechanical-ventilation'],
    ['/en/learn/anatomy/airway', 'anatomy:airway'],
  ])('counts %s as %s', (path, name) => {
    expect(guestPageKey(path)).toBe(name)
  })

  it.each([
    '/en/admin',
    '/en/dashboard',
    '/en/login',
    '/en/reset-password',
    '/en/rigid-bronchoscopy/techniques',
    '/en/socrates',
    '/en/socrates/demo',
    '/en/baxter-crrt',
    '/en/critical-care',
    '/api/health',
  ])('does not count %s', (path) => {
    expect(guestPageKey(path)).toBeNull()
  })

  it('never puts a private link token in the name', () => {
    const token = 'a1b2c3d4e5f6a7b8c9d0'
    for (const path of [`/en/ip/cards/share/${token}`, `/en/socrates/join/${token}`]) {
      expect(guestPageKey(path) ?? '').not.toContain(token)
    }
  })
})

describe('guest visit reports', () => {
  it('keeps the module, not the address', () => {
    const visit = resolveGuestVisit(report)
    expect(visit).toEqual({
      visitId: report.visitId,
      page: guestPageKey(report.path),
      locale: 'es',
      activeSeconds: 42,
      interacted: true,
      referrer: null,
      source: null,
      campaign: null,
    })
  })

  it('keeps a plain source and drops anything that could identify a person', () => {
    expect(
      resolveGuestVisit({
        ...report,
        campaign: 'jan-launch',
        referrer: 'www.linkedin.com',
        source: 'newsletter',
        email: 'someone@example.com',
      }),
    ).toMatchObject({ campaign: 'jan-launch', referrer: 'www.linkedin.com', source: 'newsletter' })

    const visit = resolveGuestVisit({
      ...report,
      campaign: 'someone@example.com',
      referrer: 'https://example.com/patients?name=someone',
      source: 'x'.repeat(61),
      email: 'someone@example.com',
    })
    expect(visit).toMatchObject({ campaign: null, referrer: null, source: null })
    expect(JSON.stringify(visit)).not.toContain('someone')
  })

  it.each([
    null,
    {},
    { ...report, visitId: 'not-a-uuid' },
    { ...report, activeSeconds: -1 },
    { ...report, activeSeconds: 100_000 },
    { ...report, path: '/en/admin' },
  ])('refuses a malformed report: %j', (value) => {
    expect(resolveGuestVisit(value)).toBeNull()
  })
})
