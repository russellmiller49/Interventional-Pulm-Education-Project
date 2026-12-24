import { expect, type Page, test } from '@playwright/test'

import { practiceCases } from '../src/features/thoracoscopy/content/cases'
import { lessons } from '../src/features/thoracoscopy/content/lessons'
import { patients } from '../src/features/thoracoscopy/content/patients'
import { assessmentQuestions } from '../src/features/thoracoscopy/content/quizItems'
import { troubles } from '../src/features/thoracoscopy/content/troubles'

test.use({ channel: 'chromium' })

const HOME = '/en/medical-thoracoscopy'
let errors: string[]

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', ({ message }) => {
    // The development server's own profiler trips over a page that answers 404.
    if (!/'measure' on 'Performance'.*negative time stamp/.test(message)) errors.push(message)
  })
  await page.route('**/api/analytics', (route) => route.fulfill({ status: 204 }))
  await page.route('**/api/guest-visits', (route) => route.fulfill({ status: 204 }))
})

test.afterEach(() => expect(errors).toEqual([]))

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })
const scope = (page: Page) => page.getByLabel(/^Scope picture/)

async function openLesson(page: Page, id: string) {
  await page.goto(`${HOME}/learn/${id}`)
  await expect(page.locator('canvas, svg[role="img"]').first()).toBeVisible({ timeout: 30_000 })
}

test('the module page starts at lesson 1 and continues after it', async ({ page }) => {
  await page.goto(HOME)
  await page.getByRole('link', { name: 'Start lesson 1' }).click()
  await expect(page).toHaveURL(/learn\/purpose$/)
  await page.getByRole('link', { name: `Next: ${lessons[1].title}` }).click()
  await expect(page).toHaveURL(new RegExp(`learn/${lessons[1].id}$`))
  await page.goto(HOME)
  await expect(page.getByRole('link', { name: `Continue: ${lessons[1].title}` })).toBeVisible()
  await expect(page.getByText('1 of 10 lessons done')).toBeVisible()
})

test('every lesson opens', async ({ page }) => {
  test.slow()
  for (const { id, title } of lessons) {
    await openLesson(page, id)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  }
})

test('the scope moves while a key is held', async ({ page }) => {
  await openLesson(page, 'driving')
  const depth = page.getByText(/^\d+ cm$/).first()
  await expect(depth).toBeVisible()
  const before = await depth.innerText()
  await scope(page).focus()
  // The first press can land before the scene is running.
  await expect(async () => {
    await page.keyboard.press('w', { delay: 700 })
    await expect(depth).not.toHaveText(before, { timeout: 500 })
  }).toPass()
})

test('the first patient goes from an unsafe port to a chest tube', async ({ page }) => {
  await page.goto(`${HOME}/simulator`)
  const space = page.getByLabel('Interspace')
  await expect(space).toBeVisible({ timeout: 30_000 })
  await space.selectOption('8')
  await button(page, 'Enter here').click()
  await expect(page.getByText(/Too close to the diaphragm/)).toBeVisible()
  await space.selectOption('5')
  await button(page, 'Enter here').click()
  await button(page, 'Go in with the rigid scope').click()
  await expect(scope(page)).toBeVisible()
  await button(page, 'Finish inside').click()
  await button(page, 'A chest tube through the port').click()
  await expect(page.getByText('No tissue was sent.')).toBeVisible()
  await expect(page.getByText(/Reached after 1 unsafe choice/)).toBeVisible()
  await expect(page.getByText(patients[0].next)).toBeVisible()
})

test('the flex-rigid scope bends, and talc without analgesia stops for pain', async ({ page }) => {
  await page.goto(`${HOME}/simulator`)
  await page.getByLabel('Interspace').selectOption('5', { timeout: 30_000 })
  await button(page, 'Enter here').click()
  await button(page, /^Flex-rigid \(semi-rigid\)/).click()
  await button(page, 'Go in with the flex-rigid scope').click()
  await expect(button(page, 'Flex-rigid')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('0°', { exact: true })).toBeVisible()
  await scope(page).focus()
  await expect(async () => {
    await page.keyboard.press('r', { delay: 500 })
    await expect(page.getByText('0°', { exact: true })).toHaveCount(0, { timeout: 500 })
  }).toPass()
  await button(page, 'Talc').click()
  await button(page, 'Spray talc').click()
  await expect(page.getByText(/in pain and moving/)).toBeVisible({ timeout: 20_000 })
  await button(page, 'Give more analgesia').click()
  await expect(page.getByText(/in pain and moving/)).toHaveCount(0)
  await expect(page.getByText(/^3\.\d g left$/)).toBeVisible()
  await button(page, 'Rigid, 0°').click()
  await expect(button(page, 'Bend the tip up')).toHaveCount(0)
})

test('fluid fills the chest until suction brings out an air-fluid level', async ({ page }) => {
  await page.goto(`${HOME}/simulator`)
  await page.getByLabel('Interspace').selectOption('5', { timeout: 30_000 })
  await button(page, 'Enter here').click()
  await button(page, 'Go in with the rigid scope').click()
  await expect(page.getByText('Under the fluid', { exact: true })).toBeVisible()
  await button(page, 'Suction').click()
  await button(page, 'A catheter, scope out').click()
  await expect(page.getByText(/The scope is out/)).toBeVisible()
  await button(page, 'Hold to suction').hover()
  await page.mouse.down()
  await expect(page.getByText(/^0\.[5-9] L out$/)).toBeVisible({ timeout: 20_000 })
  await page.mouse.up()
  await button(page, 'The scope').click()
  await expect(page.getByText(/The scope is out/)).toHaveCount(0)
  await expect(page.getByText('Under the fluid', { exact: true })).toHaveCount(0)
  const trocar = page.getByText(/^1\.2 cm in$/)
  await expect(trocar).toBeVisible()
  await button(page, 'Pull back the trocar').click()
  await expect(trocar).toHaveCount(0)
})

test('fluid in pockets has to be opened before it can all be drained', async ({ page }) => {
  await page.goto(`${HOME}/simulator`)
  await button(page, /^Patient 7/).click({ timeout: 30_000 })
  await page.getByLabel('Interspace').selectOption('5', { timeout: 30_000 })
  await button(page, 'Enter here').click()
  await button(page, 'Go in with the rigid scope').click()
  await expect(page.getByText(/^Pockets open/)).toHaveCount(0)
  await button(page, 'Ask for a deep breath and cough').click()
  await expect(page.getByText(/still walled off in pockets/)).toBeVisible({ timeout: 20_000 })
  await button(page, 'Finish inside').click()
  await button(page, /^An indwelling pleural catheter/).click()
  await expect(page.getByText(/Pockets: 1 of 3 open to the tube/)).toBeVisible()
  await expect(page.getByText(/Take at least two/)).toBeVisible()
})

test('a bleeding biopsy site is managed to its rule', async ({ page }) => {
  await openLesson(page, 'trouble')
  const [first] = troubles
  for (const { options, answer } of first.stages) await button(page, options[answer].text).click()
  await expect(page.getByText(first.rule)).toBeVisible()
})

test('a practice case explains a costly choice and lets the learner go on', async ({ page }) => {
  await page.goto(`${HOME}/practice`)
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
})

test('the assessment scores and names the lesson to repeat', async ({ page }) => {
  await page.goto(`${HOME}/assessment`)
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
  const width = () => page.evaluate(() => document.documentElement.scrollWidth)
  for (const path of ['', '/practice', '/assessment', '/references', '/simulator']) {
    await page.goto(`${HOME}${path}`)
    expect(await width()).toBeLessThanOrEqual(390)
  }
  for (const id of ['port', 'biopsy', 'trouble']) {
    await openLesson(page, id)
    expect(await width()).toBeLessThanOrEqual(390)
  }
})

test('the manufacturer preview stays closed', async ({ page }) => {
  const response = await page.goto(`${HOME}/wolf-preview`)
  expect(response?.status()).toBe(404)
})
