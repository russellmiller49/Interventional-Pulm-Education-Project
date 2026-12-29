/** @jest-environment node */

const cookieValue: { current: string | undefined } = { current: undefined }
const getUser = jest.fn()
const adminLookup = jest.fn()

jest.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'ip_interface' && cookieValue.current ? { value: cookieValue.current } : undefined,
  }),
}))
jest.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
}))
jest.mock('@/lib/supabase/server', () => ({
  supabaseServer: async () => ({
    auth: { getUser },
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        or: () => query,
        maybeSingle: () => adminLookup(),
      }
      return query
    },
  }),
}))

function loadServer(nodeEnv: 'production' | 'development') {
  let loaded!: typeof import('./server')
  jest.isolateModules(() => {
    const previous = process.env.NODE_ENV
    Object.assign(process.env, { NODE_ENV: nodeEnv })
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    loaded = require('./server')
    Object.assign(process.env, { NODE_ENV: previous })
  })
  return loaded
}

beforeEach(() => {
  cookieValue.current = undefined
  getUser.mockReset().mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
  adminLookup.mockReset().mockResolvedValue({ data: null })
})

describe('resolveInterfaceViewer in production, during the preview', () => {
  it('gives a visitor the current site without looking up their account', async () => {
    const { resolveInterfaceViewer } = loadServer('production')
    expect(await resolveInterfaceViewer()).toMatchObject({ active: false, canPreview: false })
    expect(getUser).not.toHaveBeenCalled()
  })

  it('does not trust the cookie: a signed-in non-admin with it set still gets the current site', async () => {
    cookieValue.current = 'next'
    const { resolveInterfaceViewer, requireNewInterface } = loadServer('production')
    expect(await resolveInterfaceViewer()).toMatchObject({ active: false, canPreview: false })
    expect(getUser).toHaveBeenCalledTimes(1)
    await expect(requireNewInterface()).rejects.toThrow('NEXT_NOT_FOUND')
  })

  it('shows a site admin the new interface once they have switched it on', async () => {
    adminLookup.mockResolvedValue({ data: { entitlement: 'site_admin' } })
    const { resolveInterfaceViewer, requireNewInterface } = loadServer('production')
    expect(await resolveInterfaceViewer()).toMatchObject({ active: false })
    cookieValue.current = 'next'
    expect(await resolveInterfaceViewer()).toMatchObject({ active: true, isAdmin: true })
    await expect(requireNewInterface()).resolves.toMatchObject({ active: true })
  })

  it('looks the account up when asked to, cookie or not', async () => {
    adminLookup.mockResolvedValue({ data: { entitlement: 'site_admin' } })
    const { resolveInterfaceViewer } = loadServer('production')
    expect(await resolveInterfaceViewer({ account: 'always' })).toMatchObject({
      active: false,
      canPreview: true,
      isAdmin: true,
    })
  })

  it('treats a failed account lookup as nobody', async () => {
    cookieValue.current = 'next'
    getUser.mockRejectedValue(new Error('no project'))
    const { resolveInterfaceViewer } = loadServer('production')
    expect(await resolveInterfaceViewer()).toMatchObject({ active: false, user: null })
  })
})

describe('resolveInterfaceViewer on a development server', () => {
  it('lets whoever runs the server switch the preview on', async () => {
    const { resolveInterfaceViewer } = loadServer('development')
    expect(await resolveInterfaceViewer()).toMatchObject({ active: false, canPreview: true })
    cookieValue.current = 'next'
    expect(await resolveInterfaceViewer()).toMatchObject({ active: true, canPreview: true })
    expect(getUser).not.toHaveBeenCalled()
  })
})
