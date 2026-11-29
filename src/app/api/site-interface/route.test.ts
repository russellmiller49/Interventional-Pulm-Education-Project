/** @jest-environment node */
import type { InterfaceViewer } from '@/features/site-interface/server'

const resolveInterfaceViewer = jest.fn<Promise<InterfaceViewer>, [unknown?]>()
jest.mock('@/features/site-interface/server', () => ({
  resolveInterfaceViewer: (options?: unknown) => resolveInterfaceViewer(options),
}))

import { GET, POST } from './route'

function viewer(over: Partial<InterfaceViewer>): InterfaceViewer {
  return { user: null, isAdmin: false, canPreview: false, active: false, stage: 'preview', ...over }
}

function post(body: unknown) {
  return POST(
    new Request('http://localhost/api/site-interface', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  )
}

describe('/api/site-interface', () => {
  it('reports what this browser is being shown, uncached', async () => {
    resolveInterfaceViewer.mockResolvedValue(viewer({ canPreview: true, active: true }))
    const response = await GET()
    // The answer is about the viewer's own permission, so the account is always looked up.
    expect(resolveInterfaceViewer).toHaveBeenLastCalledWith({ account: 'always' })
    expect(await response.json()).toEqual({ stage: 'preview', canPreview: true, active: true })
    expect(response.headers.get('Cache-Control')).toBe('private, no-store')
  })

  it('refuses to switch the preview on for a viewer who may not preview', async () => {
    resolveInterfaceViewer.mockResolvedValue(viewer({ canPreview: false }))
    const response = await post({ enabled: true })
    expect(response.status).toBe(403)
    expect(response.headers.get('set-cookie')).toBeNull()
  })

  it('switches it on for a viewer who may, with a cookie for this browser', async () => {
    resolveInterfaceViewer.mockResolvedValue(viewer({ canPreview: true, isAdmin: true }))
    const response = await post({ enabled: true })
    expect(response.status).toBe(200)
    const cookie = response.headers.get('set-cookie') ?? ''
    expect(cookie).toMatch(/^ip_interface=next; Path=\//)
    expect(cookie).toContain('Max-Age=2592000')
  })

  it('lets anyone switch it off', async () => {
    resolveInterfaceViewer.mockResolvedValue(viewer({ canPreview: false }))
    const response = await post({ enabled: false })
    expect(response.status).toBe(200)
    expect(response.headers.get('set-cookie')).toMatch(/^ip_interface=; Path=\/; Max-Age=0/)
  })

  it('does nothing outside the preview stage', async () => {
    for (const stage of ['off', 'live'] as const) {
      resolveInterfaceViewer.mockResolvedValue(viewer({ stage, canPreview: true }))
      expect((await post({ enabled: true })).status).toBe(404)
    }
  })

  it('rejects a body it does not understand', async () => {
    resolveInterfaceViewer.mockResolvedValue(viewer({ canPreview: true }))
    expect((await post({ enabled: 'yes' })).status).toBe(400)
    expect((await post({ enabled: true, extra: 1 })).status).toBe(400)
  })
})
