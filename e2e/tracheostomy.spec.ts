import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'

import { assessmentQuestions } from '../src/features/tracheostomy/content/quizItems'
import { emergencies } from '../src/features/tracheostomy/content/emergencies'
import { lessons } from '../src/features/tracheostomy/content/lessons'
import { practiceCases } from '../src/features/tracheostomy/content/cases'

test.use({ channel: 'chromium' })

let errors: string[]

test.beforeEach(async ({ page, context, baseURL }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  if (
    process.env.TRACH_E2E_TOKEN_FILE &&
    baseURL &&
    ['localhost', '127.0.0.1'].includes(new URL(baseURL).hostname)
  ) {
    const token = readFileSync(process.env.TRACH_E2E_TOKEN_FILE, 'utf8').trim()
    const response = await context.request
      .get('/api/local-dev-auth?token=' + encodeURIComponent(token), { maxRedirects: 0 })
      .catch(() => {
        throw new Error('Cannot reach the local development login')
      })
    expect(response.status()).toBe(307)
  }
  await page.route('**/api/analytics', (route) => route.fulfill({ status: 204 }))
})

test.afterEach(() => expect(errors).toEqual([]))

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

async function openLesson(page: Page, id: string) {
  await page.goto(`/en/tracheostomy/learn/${id}`)
  await expect(page.getByRole('region', { name: 'Lesson text' })).toBeVisible({ timeout: 30_000 })
}

test('the module page starts at lesson 1 and continues after it', async ({ page }) => {
  await page.goto('/en/tracheostomy')
  await page.getByRole('link', { name: 'Start lesson 1' }).click()
  await expect(page).toHaveURL(/learn\/neck-anatomy$/)
  await page.getByRole('link', { name: `Next: ${lessons[1].title}` }).click()
  await expect(page).toHaveURL(/learn\/tube$/)
  await page.goto('/en/tracheostomy')
  await expect(page.getByRole('link', { name: `Continue: ${lessons[1].title}` })).toBeVisible()
  await expect(page.getByText('1 of 12 lessons done')).toBeVisible()
})

test('the old lesson address leads to the first lesson', async ({ page }) => {
  await page.goto('/en/tracheostomy/learn')
  await expect(page).toHaveURL(/learn\/neck-anatomy$/)
})

test('layers come off the neck and structures are named', async ({ page }) => {
  await openLesson(page, 'neck-anatomy')
  await expect(page.getByText('Loading the neck model…')).toHaveCount(0, { timeout: 30_000 })
  const dissect = page.getByRole('slider')
  await dissect.fill((await dissect.getAttribute('max'))!)
  await button(page, 'Midline cut').click()
  await expect(button(page, 'Midline cut')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Find it').click()
  await expect(page.locator('canvas')).toBeVisible()
})

test('the tube comes apart and names its parts', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'tube')
  await expect(page.getByTestId('trach-structure').locator('canvas')).toBeVisible()
  await button(page, 'Take it apart').click()
  await button(page, 'Pilot balloon').first().click()
  await expect(page.getByText('Measure the pressure.')).toBeVisible()
})

test('each state of the tube sends the breath the right way', async ({ page }) => {
  await openLesson(page, 'airflow')
  const route = page.getByTestId('airflow-route')
  await button(page, 'Cuff down').click()
  await button(page, 'Expiration').click()
  await expect(route).toHaveText('Expiration through the tube and upper airway')
  await button(page, 'Speaking valve').click()
  await expect(route).toHaveText('Expiration through the upper airway')
  await button(page, 'Inspiration').click()
  await expect(route).toHaveText('Inspiration through the tube')
  await button(page, 'Capped').click()
  await expect(route).toHaveText('Inspiration through the upper airway')
})

test('the procedure plays through twelve steps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'procedure')
  for (let step = 2; step <= 12; step++) {
    await button(page, /Next step/).click()
    await expect(page.getByRole('slider', { name: `Move through step ${step}` })).toBeVisible()
  }
  await expect(button(page, /Next step/)).toHaveCount(0)
})

test('a needle at its starting position is not accepted', async ({ page }) => {
  await openLesson(page, 'needle')
  await expect(page.getByText('Syringe: no air')).toBeVisible()
  await button(page, 'Check this pass').click()
  await expect(page.getByLabel('Fix').first()).toBeVisible()
})

test('a needle in a ring is flagged live, and the flag clears between rings', async ({ page }) => {
  await openLesson(page, 'needle')
  const slide = (name: string, value: number) =>
    page.getByRole('slider', { name }).fill(String(value))
  await slide('Side to side', 0)
  await slide('Skin puncture', 11)
  await expect(page.getByText(/^Needle (on|through) ring/)).toHaveCount(0)
  await slide('Advance the needle', 22)
  await expect(page.getByText('Needle through ring 2')).toBeVisible()
  await expect(
    page.getByText(/fractured ring more likely, and with it tracheal stenosis/),
  ).toBeVisible()
  await expect(page.getByText('Syringe: air bubbles')).toBeVisible()
  await slide('Skin puncture', 13)
  await expect(page.getByText('Needle through ring 2')).toHaveCount(0)
})

test('a blocked tube is managed to a CO₂ trace', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'emergencies')
  const [blocked] = emergencies
  const moves = page.getByRole('group', { name: 'Your next move' })
  for (const { options, answer } of blocked.stages)
    await moves.getByRole('button', { name: options[answer].text, exact: true }).click()
  await expect(page.getByText(blocked.end.text)).toBeVisible()
})

test('a practice case explains a costly choice and lets the learner go on', async ({ page }) => {
  await page.goto('/en/tracheostomy/practice')
  const [first] = practiceCases
  const [stage, next] = first.stages
  const other = stage.options[(stage.answer + 1) % stage.options.length]
  // The first click can land before the page is interactive.
  await expect(async () => {
    await button(page, new RegExp(`^${other.text}`)).click()
    await expect(page.getByText(other.why)).toBeVisible({ timeout: 1000 })
  }).toPass()
  await expect(page.getByText(next.scene)).toHaveCount(0)
  await button(page, stage.options[stage.answer].text).click()
  await button(page, next.options[next.answer].text).click()
  await expect(page.getByText(first.outcome)).toBeVisible()
  await expect(page.getByText('1 of 8 worked through')).toBeVisible()
})

test('the assessment scores and names the lesson to repeat', async ({ page }) => {
  await page.goto('/en/tracheostomy/assessment')
  for (const [i, { options, answer }] of assessmentQuestions.entries()) {
    const pick = i === 0 ? (answer + 1) % options.length : answer
    await button(page, options[pick].text).click()
    await button(page, i < 15 ? 'Next question' : 'See your result').click()
  }
  await expect(page.getByRole('heading', { name: '15 of 16' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: lessons[0].title })).toBeVisible()
})

test('nothing spills sideways on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const open = ['', '/practice', '/assessment', '/references']
  for (const path of open) {
    await page.goto(`/en/tracheostomy${path}`)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  }
  for (const id of ['tube', 'why-and-when', 'needle', 'emergencies']) {
    await openLesson(page, id)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  }
})

test('without WebGL the text, controls and the ultrasound still work', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }),
  )
  await openLesson(page, 'procedure')
  await button(page, /Next step/).click()
  await expect(page.getByRole('slider', { name: 'Move through step 2' })).toBeVisible()
  await openLesson(page, 'ultrasound')
  await expect(button(page, 'Puncture here')).toBeVisible()
  await openLesson(page, 'airflow')
  await button(page, 'Capped').click()
  await expect(page.getByTestId('trach-airflow').locator('polyline')).toHaveCount(1)
})
