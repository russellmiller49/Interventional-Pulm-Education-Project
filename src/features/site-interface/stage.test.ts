import siteInterface from '../../../config/site-interface.json'
import { SITE_INTERFACE_STAGE, isNewInterfaceActive, isPreviewCookieOn } from './stage'

describe('release stage of the rebuilt interface', () => {
  it('reads a known stage from the config', () => {
    expect(['off', 'preview', 'live']).toContain(siteInterface.stage)
    expect(SITE_INTERFACE_STAGE).toBe(siteInterface.stage)
  })

  it('shows nobody the new interface while it is off', () => {
    expect(isNewInterfaceActive({ stage: 'off', previewCookie: 'next', canPreview: true })).toBe(
      false,
    )
  })

  it('shows everybody the new interface once it is live', () => {
    expect(
      isNewInterfaceActive({ stage: 'live', previewCookie: undefined, canPreview: false }),
    ).toBe(true)
  })

  it('during the preview needs both the switch and a viewer who may preview', () => {
    const preview = (previewCookie: string | undefined, canPreview: boolean) =>
      isNewInterfaceActive({ stage: 'preview', previewCookie, canPreview })
    expect(preview('next', true)).toBe(true)
    // The cookie alone is not enough: anyone can set a cookie.
    expect(preview('next', false)).toBe(false)
    expect(preview(undefined, true)).toBe(false)
    expect(preview('1', true)).toBe(false)
    expect(preview('', true)).toBe(false)
  })

  it('recognizes only its own cookie value', () => {
    expect(isPreviewCookieOn('next')).toBe(true)
    expect(isPreviewCookieOn('NEXT')).toBe(false)
    expect(isPreviewCookieOn(null)).toBe(false)
  })
})
