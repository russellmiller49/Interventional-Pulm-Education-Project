import { carriedReturnPath } from './return-path'

describe('the page to come back to after signing up', () => {
  it.each(['/plan', '/en/progress', '/en/paths/central-airway', '/catalog/fluoroview'])(
    'carries %s',
    (path) => {
      expect(carriedReturnPath(path)).toBe(path)
    },
  )

  it('leaves query data behind', () => {
    expect(carriedReturnPath('/en/plan?email=jane@example.com#x')).toBe('/en/plan')
  })

  it.each([
    '',
    'https://example.com/plan',
    '//example.com/plan',
    '/en/admin',
    '/en/catalog/a/b',
    '/en/catalog/..%2fadmin',
    '/en/preference-cards/share/token',
  ])('does not carry %s', (path) => {
    expect(carriedReturnPath(path)).toBe('')
  })
})
