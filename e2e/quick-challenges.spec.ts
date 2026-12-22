import { expect, test } from '@playwright/test'

const library = '/en/development-beta/challenges'
const guideKey = 'module-beta:feedback-guide-seen:v1'
test.use({ hasTouch: true })

test.beforeEach(async ({ context, page }) => {
  await context.addCookies([
    {
      name: 'ip_local_dev_auth',
      value: process.env.MODULE_BETA_TEST_TOKEN!,
      domain: '127.0.0.1',
      path: '/',
    },
  ])
  await page.route('**/api/module-review/mine', (route) =>
    route.fulfill({ json: { profile: null, reviewsOpen: true, reviews: [], reportCounts: {} } }),
  )
})

test('shared tracing through first lesson and back', async ({ page }) => {
  const events: unknown[] = []
  await page.route('**/api/analytics/challenge', (route) => {
    events.push(route.request().postDataJSON())
    return route.fulfill({ json: { ok: true } })
  })
  await page.setViewportSize({ width: 320, height: 760 })
  const response = await page.goto(library + '/name-the-tracing')
  expect(response?.headers()['x-frame-options']).toBe('DENY')
  const panel = page.frameLocator('iframe')
  const guide = page.getByRole('dialog', { name: 'How to give feedback' })
  await expect(panel.getByText('Unidentified tracing')).toBeVisible()
  await expect(guide).toBeHidden()
  await expect(page.getByRole('button', { name: 'Overall review' })).toHaveCount(0)
  await expect(panel.locator('figure')).not.toContainText(/ventricle|pulmonary artery/i)
  await page.screenshot({ path: 'artifacts/quick-tracing.png' })
  await panel.getByText('Show explanation').click()
  await expect(panel.getByText('Challenge complete')).toBeVisible()
  await panel.getByRole('button', { name: 'Try another' }).click()
  await expect(panel.getByText('Unidentified tracing')).toBeVisible()
  await panel.getByRole('button', { name: /pulmonary artery/i }).click()
  await expect(panel.getByText('Example complete')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate((key) => localStorage.getItem(key), guideKey)).toBeNull()
  await panel.getByRole('link', { name: 'Learn more' }).click()
  await expect(guide).toBeVisible()
  await guide.getByRole('button', { name: 'Back to the module' }).click()
  await expect(page.getByRole('button', { name: 'Overall review' })).toBeVisible()
  expect(
    page
      .frames()
      .some((frame) =>
        frame.url().includes('/en/icu-hemodynamics/learn?activity=waveform-interpretation'),
      ),
  ).toBe(true)
  expect(events).toEqual(
    ['open', 'explanation', 'another', 'lesson'].map((action) => ({
      challenge: 'name-the-tracing',
      action,
    })),
  )
  await page.evaluate(() => history.back())
  await expect(panel.getByText('Unidentified tracing')).toBeVisible()
  await expect(panel.getByText('Second example')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Overall review' })).toHaveCount(0)
})

for (const width of [320, 390]) {
  for (const slug of [
    'find-the-opening',
    'name-the-tracing',
    'locate-the-station',
    'read-the-breath',
  ]) {
    test(slug + ' fits ' + width + 'px and shows both examples', async ({ page }) => {
      await page.setViewportSize({ width, height: 820 })
      await page.route('**/api/analytics/challenge', (route) => route.fulfill({ status: 204 }))
      await page.goto(library + '/' + slug)
      const frame = page.frameLocator('iframe')
      for (const index of [0, 1]) {
        const show = frame.getByRole('button', { name: 'Show explanation' })
        await expect(show).toBeEnabled()
        if (width === 390)
          await frame.locator('html').evaluate((el) => {
            el.style.fontSize = '125%'
          })
        await expect(frame.getByText(/Challenge complete|Example complete/)).toHaveCount(0)
        if (slug === 'find-the-opening') {
          const target = frame.locator('[data-find-marker]').first()
          if (width === 320) {
            await target.focus()
            await target.press('Enter')
          } else await target.tap()
        } else if (width === 320) await show.click()
        else await frame.getByRole('group', { name: /./ }).last().getByRole('button').first().tap()
        await expect(
          frame.getByText(index ? 'Example complete' : 'Challenge complete'),
        ).toBeVisible()
        const lesson = frame.getByRole('link', { name: 'Learn more' })
        await expect(lesson).toHaveAttribute('href', /^\/en\/[^/]+\/learn\?/)
        const scroller = frame.locator('section').first().locator('../..')
        expect(
          await scroller.evaluate((el) => el.scrollWidth - el.clientWidth),
        ).toBeLessThanOrEqual(1)
        await page.screenshot({
          path: 'artifacts/quick-' + slug + '-' + index + '-' + width + '.png',
        })
        if (!index) await frame.getByRole('button', { name: 'Try another' }).click()
        else await expect(frame.getByRole('button', { name: 'Try another' })).toHaveCount(0)
      }
    })
  }
}

test('library, feature and copy fallback share the same permanent challenge', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', { value: undefined }),
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/en/development-beta')
  await expect(page.getByText('Challenge of the Week')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const url = library + '/find-the-opening'
  await expect(page.getByRole('link', { name: 'Start challenge' })).toHaveAttribute('href', url)
  await page.getByRole('button', { name: 'Copy message' }).click()
  const text = page.getByRole('textbox', { name: 'Text to copy' })
  await expect(text).toHaveValue(
    /2–3 minute.*https?:\/\/.*\/en\/development-beta\/challenges\/find-the-opening$/,
  )
  expect(await text.inputValue()).not.toMatch(/right upper|this week/i)
  await page.screenshot({ path: 'artifacts/quick-hub.png' })
  await page.getByRole('link', { name: 'Browse quick challenges' }).click()
  await expect(page).toHaveURL(new RegExp(library + '$'))
  await expect(page.getByRole('link', { name: 'Start challenge' })).toHaveCount(4)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'Copy link' }).first().click()
  await expect(text).toHaveValue(new URL(url, page.url()).href)
  expect(await page.evaluate((key) => localStorage.getItem(key), guideKey)).toBeNull()
  await page.getByRole('link', { name: 'Start challenge' }).first().click()
  await expect(page).toHaveURL(new RegExp(url + '$'))
})

test('the linked challenge survives a switch between sign-in, signup and verification', async ({
  page,
  context,
}) => {
  await context.clearCookies()
  for (const locale of ['en', 'es', 'zh-CN']) {
    const path = '/' + locale + '/development-beta/challenges/name-the-tracing'
    await page.goto(path)
    expect(new URL(page.url()).searchParams.get('next')).toBe(path)
    const signup = page.locator('a[href*="/signup?next="]').first()
    await expect(signup).toBeVisible()
    await signup.click()
    await expect(page).toHaveURL(new RegExp('/' + locale + '/signup'))
    expect(new URL(page.url()).searchParams.get('next')).toBe(path)
    const signIn = page.locator('a[href*="/login?next="]').first()
    await expect(signIn).toHaveAttribute(
      'href',
      '/' + locale + '/login?next=' + encodeURIComponent(path),
    )
    await page.goto('/' + locale + '/verify-email?next=' + encodeURIComponent(path))
    await expect(signIn).toHaveAttribute(
      'href',
      '/' + locale + '/login?next=' + encodeURIComponent(path),
    )
  }
})

test('a failed reference image offers retry and does not count an explanation', async ({
  page,
}) => {
  const seen: string[] = []
  await page.route('**/api/analytics/challenge', (route) => {
    seen.push(route.request().postDataJSON().action)
    return route.fulfill({ status: 204 })
  })
  await page.route('**/find-frames/right-main.jpg', (route) => route.abort(), { times: 1 })
  await page.goto(library + '/find-the-opening')
  const frame = page.frameLocator('iframe')
  const retry = frame.getByRole('button', { name: 'Retry' })
  await expect(retry).toBeVisible()
  expect(seen).toEqual(['open'])
  await retry.click()
  await frame.getByRole('button', { name: 'Show explanation' }).click()
  await expect(frame.getByText('Challenge complete')).toBeVisible()
  await expect.poll(() => seen).toEqual(['open', 'explanation'])
})

test('keeps a challenge draft at its original location and skips the exit review after sending', async ({
  page,
}) => {
  const path = library + '/name-the-tracing'
  let submitted = ''
  await page.route('**/api/analytics/challenge', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/module-feedback', (route) => {
    submitted = route.request().postDataBuffer()!.toString()
    return route.fulfill({ status: 201, json: { id: 'a0000000-0000-4000-8000-000000000001' } })
  })
  await page.goto(path)
  const frame = page.frameLocator('iframe')
  await expect(frame.getByText('Unidentified tracing')).toBeVisible()
  await page.getByRole('button', { name: 'Give feedback', exact: true }).click()
  await page.getByLabel('What should we know?').fill('Review this example.')
  await page.getByRole('button', { name: 'Continue testing' }).click()
  await frame.getByRole('button', { name: 'Show explanation' }).click()
  await frame.getByRole('button', { name: 'Try another' }).click()
  await page.getByRole('button', { name: 'Continue feedback' }).click()
  await expect(page.getByText('Page: ' + path + '/panel', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Send feedback' }).click()
  await expect(page.getByRole('button', { name: 'Give feedback', exact: true })).toBeVisible()
  expect(submitted).toContain('icu-hemodynamics')
  expect(submitted).toContain(path + '/panel')
  expect(submitted).not.toContain('case=second')
  await page.getByRole('link', { name: 'All challenges' }).click()
  await expect(page).toHaveURL(new RegExp(library + '$'))
})

for (const [slug, section, second] of [
  ['find-the-opening', 'bronchoscopy-foundations/learn?section=right-side', false],
  ['locate-the-station', 'ebus-guided/learn?section=station-seven', false],
  ['locate-the-station', 'ebus-guided/learn?section=right-paratracheal', true],
  ['read-the-breath', 'mechanical-ventilation/learn?activity=expiration-and-air-trapping', true],
] as const) {
  test('Learn more reaches ' + section, async ({ page }) => {
    await page.addInitScript((key) => localStorage.setItem(key, '1'), guideKey)
    await page.route('**/api/analytics/challenge', (route) => route.fulfill({ status: 204 }))
    await page.goto(library + '/' + slug)
    const frame = page.frameLocator('iframe')
    const reveal = frame.getByRole('button', { name: 'Show explanation' })
    await reveal.click()
    if (second) {
      await frame.getByRole('button', { name: 'Try another' }).click()
      await reveal.click()
    }
    await frame.getByRole('link', { name: 'Learn more' }).click()
    await expect(page.getByRole('button', { name: 'Overall review' })).toBeVisible()
    // Some lessons add their current phase to the address after entry.
    const expected = new URL('/en/' + section, page.url())
    const actual = new URL(await frame.locator('body').evaluate(() => location.href))
    expect(actual.pathname).toBe(expected.pathname)
    expected.searchParams.forEach((value, key) => expect(actual.searchParams.get(key)).toBe(value))
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
}
