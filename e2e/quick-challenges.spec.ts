import { expect, test, type FrameLocator, type Page } from '@playwright/test'
import {
  challengeLesson,
  challenges,
  challengePath,
  libraryPath,
  type ScreenNeed,
} from '../src/features/module-beta/challenges/catalog'

const library = '/en' + libraryPath
const guideKey = 'module-beta:feedback-guide-seen:v1'
const debrief = '[data-challenge-debrief]'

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

const quietAnalytics = (page: Page) =>
  page.route('**/api/analytics/challenge', (route) => route.fulfill({ status: 204 }))

/** A width each challenge was built for, so the full simulator shows without the screen notice. */
const roomy = (need: ScreenNeed) => (need === 'desktop' ? 1440 : need === 'tablet' ? 1024 : 390)

async function reveal(frame: FrameLocator) {
  await frame.getByRole('button', { name: 'Show me the expert path' }).click()
  await expect(frame.locator(debrief)).toBeVisible()
  await expect(frame.getByRole('heading', { name: 'The expert path', exact: true })).toBeVisible()
}

/** A dev server compiles each course's lesson page on its first visit. */
const firstVisit = { timeout: 30_000 }

/** Names a place on the catheter map by its row, as a learner clicks it. */
async function place(frame: FrameLocator, name: RegExp) {
  const radio = frame.getByRole('radio', { name })
  await frame.locator('label').filter({ has: radio }).click()
  await expect(radio).toBeChecked()
}

const frameCase = (frame: FrameLocator) =>
  frame.locator('body').evaluate(() => new URL(location.href).searchParams.get('case'))

test('a shared float-and-wedge link through the first moves, the debrief and the lesson', async ({
  page,
}) => {
  test.setTimeout(90_000)
  const events: unknown[] = []
  await page.route('**/api/analytics/challenge', (route) => {
    events.push(route.request().postDataJSON())
    return route.fulfill({ json: { ok: true } })
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  const response = await page.goto(library + '/float-and-wedge')
  expect(response?.headers()['x-frame-options']).toBe('DENY')
  const panel = page.frameLocator('iframe')
  const guide = page.getByRole('dialog', { name: 'How to give feedback' })
  await expect(panel.getByRole('heading', { name: 'Your task' })).toBeVisible()
  await expect(guide).toBeHidden()
  await expect(page.getByRole('button', { name: 'Overall review' })).toHaveCount(0)
  // The monitor leaves the chamber for the learner to name.
  await expect(panel.getByText('chamber not named on this step')).toBeVisible()
  await page.screenshot({ path: 'artifacts/quick-float-and-wedge.png' })

  // A place is named after its pin number ("3 Right ventricle"), and "confirmed" once named.
  await place(panel, /^\d Right ventricle/)
  await expect(panel.locator('[data-task="name"]')).toHaveAttribute('data-done', 'true')
  await panel.getByRole('button', { name: 'Advance' }).click()
  await expect(panel.getByRole('button', { name: 'Advance' })).toBeEnabled({ timeout: 10_000 })
  await place(panel, /^\d Pulmonary artery/)
  await expect(panel.locator('[data-task="artery"]')).toHaveAttribute('data-done', 'true')

  // With the balloon up, the cursor on the occlusion trace takes the map's place beside the monitor.
  await panel.getByRole('button', { name: 'Inflate to wedge' }).click()
  await expect(panel.locator('[data-wedge-cursor-picker]')).toBeVisible()
  await expect(panel.getByRole('radio', { name: /^\d Wedge/ })).toHaveCount(0)
  await reveal(panel)

  await panel.getByRole('button', { name: 'Try another case' }).click()
  await expect(panel.locator(debrief)).toHaveCount(0)
  await expect(panel.getByText(/breathing on their own/)).toBeVisible()
  expect(await frameCase(panel)).toBe('spontaneous')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(await page.evaluate((key) => localStorage.getItem(key), guideKey)).toBeNull()

  await reveal(panel)
  await panel.getByRole('link', { name: 'Learn more' }).click()
  await expect(guide).toBeVisible(firstVisit)
  await guide.getByRole('button', { name: 'Back to the module' }).click()
  await expect(page.getByRole('button', { name: 'Overall review' })).toBeVisible()
  expect(
    page
      .frames()
      .some((frame) => frame.url().includes('/en/icu-hemodynamics/learn?activity=pawp-capture')),
  ).toBe(true)
  expect(events).toEqual(
    ['open', 'explanation', 'another', 'lesson'].map((action) => ({
      challenge: 'float-and-wedge',
      action,
    })),
  )
  await page.evaluate(() => history.back())
  await expect(panel.getByText(/breathing on their own/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Overall review' })).toHaveCount(0)
})

for (const item of challenges) {
  test(
    item.slug + ' opens on its simulator and ends in a debrief with its lesson',
    async ({ page }) => {
      test.setTimeout(90_000)
      await page.addInitScript((key) => localStorage.setItem(key, '1'), guideKey)
      await quietAnalytics(page)
      await page.setViewportSize({ width: roomy(item.screen), height: 900 })
      await page.goto(library + '/' + item.slug)
      const frame = page.frameLocator('iframe')
      await expect(frame.getByRole('heading', { name: item.title })).toBeVisible()
      await expect(frame.getByRole('heading', { name: 'Your task' })).toBeVisible({
        timeout: 20_000,
      })
      await expect(frame.getByText('This challenge uses the module’s full console')).toHaveCount(0)
      await expect(frame.locator('[data-task]').first()).toBeVisible()
      await page.screenshot({ path: 'artifacts/quick-' + item.slug + '-open.png' })

      await reveal(frame)
      const lesson = frame.getByRole('link', { name: 'Learn more' })
      await expect(lesson).toHaveAttribute('href', '/en' + challengeLesson(item, item.variants[0]))
      await page.screenshot({ path: 'artifacts/quick-' + item.slug + '-debrief.png' })

      if (item.variants.length > 1) {
        await frame.getByRole('button', { name: 'Try another case' }).click()
        await expect(frame.locator(debrief)).toHaveCount(0)
        await expect(frame.getByRole('heading', { name: 'Your task' })).toBeVisible()
        expect(await frameCase(frame)).toBe(item.variants[1])
        await reveal(frame)
      } else {
        await expect(frame.getByRole('button', { name: 'Try another case' })).toHaveCount(0)
      }

      const shown = item.variants.length > 1 ? item.variants[1] : item.variants[0]
      await expect(lesson).toHaveAttribute('href', '/en' + challengeLesson(item, shown))
      await lesson.click()
      await expect(page.getByRole('button', { name: 'Overall review' })).toBeVisible(firstVisit)
      // Some lessons add their current phase to the address after entry.
      const expected = new URL('/en' + challengeLesson(item, shown), page.url())
      const actual = new URL(await frame.locator('body').evaluate(() => location.href))
      expect(actual.pathname).toBe(expected.pathname)
      expected.searchParams.forEach((value, key) =>
        expect(actual.searchParams.get(key)).toBe(value),
      )
    },
  )
}

test('a simulator challenge on a phone says what it needs, and can go on anyway', async ({
  page,
}) => {
  await quietAnalytics(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(library + '/float-and-wedge')
  const frame = page.frameLocator('iframe')
  await expect(frame.getByText('This challenge uses the module’s full console')).toBeVisible()
  await expect(frame.getByRole('heading', { name: 'Your task' })).toHaveCount(0)
  // The share controls stay below the notice, so the link can be sent to a bigger screen.
  await expect(frame.getByRole('button', { name: 'Copy link' })).toBeVisible()
  await frame.getByRole('button', { name: 'Continue on this screen' }).click()
  await expect(frame.getByRole('heading', { name: 'Your task' })).toBeVisible()
  await reveal(frame)
  await frame.getByRole('button', { name: 'Try another case' }).click()
  // Choosing to continue holds for the next patient too.
  await expect(frame.getByRole('heading', { name: 'Your task' })).toBeVisible()
  await expect(frame.getByText('This challenge uses the module’s full console')).toHaveCount(0)
})

for (const item of challenges.filter((challenge) => challenge.screen === 'phone')) {
  for (const width of [320, 390]) {
    test(item.slug + ' fits ' + width + ' px without the screen notice', async ({ page }) => {
      await quietAnalytics(page)
      await page.setViewportSize({ width, height: 820 })
      await page.goto(library + '/' + item.slug)
      const frame = page.frameLocator('iframe')
      await expect(frame.getByRole('heading', { name: 'Your task' })).toBeVisible()
      await expect(frame.getByText('This challenge uses the module’s full console')).toHaveCount(0)
      if (width === 390)
        await frame.locator('html').evaluate((el) => {
          el.style.fontSize = '125%'
        })
      const scroller = frame.locator('section').first().locator('../..')
      expect(await scroller.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
        1,
      )
      await page.screenshot({ path: 'artifacts/quick-' + item.slug + '-' + width + '.png' })
      await reveal(frame)
      expect(await scroller.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
        1,
      )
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
  const first = challenges[0]
  const url = '/en' + challengePath(first)
  await expect(page.getByRole('link', { name: 'Start challenge' })).toHaveAttribute('href', url)
  await page.getByRole('button', { name: 'Copy message' }).click()
  const text = page.getByRole('textbox', { name: 'Text to copy' })
  await expect(text).toHaveValue(
    new RegExp(
      '4–6-minute challenge on a tablet or computer\\. https?://.*' +
        url.replaceAll('/', '\\/') +
        '$',
    ),
  )
  expect(await text.inputValue()).not.toMatch(/this week/i)
  await page.screenshot({ path: 'artifacts/quick-hub.png' })
  await page.getByRole('link', { name: 'Browse quick challenges' }).click()
  await expect(page).toHaveURL(new RegExp(library + '$'), firstVisit)
  await expect(page.getByRole('link', { name: 'Start challenge' })).toHaveCount(challenges.length)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  // The library lists bronchoscopy before critical care, so its first card is not the featured one.
  const listed = '/en' + challengePath(challenges.find((item) => item.group === 'Bronchoscopy')!)
  await page.getByRole('button', { name: 'Copy link' }).first().click()
  await expect(text).toHaveValue(new URL(listed, page.url()).href)
  expect(await page.evaluate((key) => localStorage.getItem(key), guideKey)).toBeNull()
  await page.screenshot({ path: 'artifacts/quick-library.png', fullPage: true })
  await page.getByRole('link', { name: 'Start challenge' }).first().click()
  await expect(page).toHaveURL(new RegExp(listed + '$'), firstVisit)
})

test('the linked challenge survives a switch between sign-in, signup and verification', async ({
  page,
  context,
}) => {
  await context.clearCookies()
  for (const locale of ['en', 'es', 'zh-CN']) {
    const path = '/' + locale + '/development-beta/challenges/float-and-wedge'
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

test('keeps a challenge draft at its original location and skips the exit review after sending', async ({
  page,
}) => {
  const path = library + '/float-and-wedge'
  let submitted = ''
  await quietAnalytics(page)
  await page.route('**/api/module-feedback', (route) => {
    submitted = route.request().postDataBuffer()!.toString()
    return route.fulfill({ status: 201, json: { id: 'a0000000-0000-4000-8000-000000000001' } })
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(path)
  const frame = page.frameLocator('iframe')
  await expect(frame.getByRole('heading', { name: 'Your task' })).toBeVisible()
  await page.getByRole('button', { name: 'Give feedback', exact: true }).click()
  await page.getByLabel('What should we know?').fill('Review this patient.')
  await page.getByRole('button', { name: 'Continue testing' }).click()
  await reveal(frame)
  await frame.getByRole('button', { name: 'Try another case' }).click()
  await page.getByRole('button', { name: 'Continue feedback' }).click()
  await expect(page.getByText('Page: ' + path + '/panel', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Send feedback' }).click()
  await expect(page.getByRole('button', { name: 'Give feedback', exact: true })).toBeVisible()
  expect(submitted).toContain('icu-hemodynamics')
  expect(submitted).toContain(path + '/panel')
  expect(submitted).not.toContain('case=spontaneous')
  await page.getByRole('link', { name: 'All challenges' }).click()
  await expect(page).toHaveURL(new RegExp(library + '$'))
})
