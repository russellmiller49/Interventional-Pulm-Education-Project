import { expect, type Page, test } from '@playwright/test'

import { practiceCases } from '../src/features/peripheral-ablation/content/cases'
import { complications } from '../src/features/peripheral-ablation/content/complications'
import { course } from '../src/features/peripheral-ablation/content/course'
import { marginCases } from '../src/features/peripheral-ablation/content/marginCases'
import { assessmentQuestions } from '../src/features/peripheral-ablation/content/quizItems'

test.use({ channel: 'chromium' })

const { lessons } = course
let errors: string[]

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/api/analytics', (route) => route.fulfill({ status: 204 }))
})

test.afterEach(() => expect(errors).toEqual([]))

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

const reading = (page: Page, name: string) =>
  page
    .locator('dl > div')
    .filter({ has: page.getByText(name, { exact: true }) })
    .locator('dd')

const width = async (page: Page) => parseFloat(await reading(page, 'Dead zone').innerText())

async function openLesson(page: Page, id: string) {
  await page.goto(`/en/peripheral-ablation/learn/${id}`)
  await expect(page.getByRole('region', { name: 'Lesson text' })).toBeVisible({ timeout: 30_000 })
}

test('the module page starts at lesson 1 and continues after it', async ({ page }) => {
  await page.goto('/en/peripheral-ablation')
  await page.getByRole('link', { name: 'Start lesson 1' }).click()
  await expect(page).toHaveURL(/learn\/place$/)
  await page.getByRole('link', { name: `Next: ${lessons[1].title}` }).click()
  await expect(page).toHaveURL(/learn\/candidates$/)
  await page.goto('/en/peripheral-ablation')
  await expect(page.getByRole('link', { name: `Continue: ${lessons[1].title}` })).toBeVisible()
  await expect(page.getByText('1 of 12 lessons done')).toBeVisible()
})

test('old and short addresses still lead into the module', async ({ page }) => {
  await page.goto('/peripheral-ablation/index.html')
  await expect(page).toHaveURL(/\/peripheral-ablation$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Peripheral ablation' })).toBeVisible()
  await page.goto('/en/peripheral-ablation/learn')
  await expect(page).toHaveURL(/learn\/place$/)
})

test('the energy table is one step from the lessons that choose an energy', async ({ page }) => {
  for (const id of ['energies', 'zone-lab']) {
    await openLesson(page, id)
    const link = page.getByRole('link', { name: 'Compare energies in one table' })
    await expect(link).toBeInViewport()
    await link.click()
    await expect(page).toHaveURL(/peripheral-ablation\/compare$/)
    await expect(page.getByRole('table').first()).toBeVisible()
  }
})

test('every lesson draws its view and loads the lung', async ({ page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const { id, title } of lessons) {
    await openLesson(page, id)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page.getByText(/^Loading the/)).toHaveCount(0, { timeout: 30_000 })
    if (id !== 'evidence') await expect(page.locator('canvas').first()).toBeVisible()
  }
})

test('a zone grows with energy and shrinks with flow', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'zone-lab')
  const treatment = page.getByRole('slider', { name: 'Treatment' })
  await expect(reading(page, 'Dead zone')).toBeVisible({ timeout: 30_000 })
  await treatment.fill('0.2')
  const early = await width(page)
  await treatment.fill('1')
  await expect.poll(() => width(page)).toBeGreaterThan(early)
  const usual = await width(page)
  await button(page, 'Block airway and artery').click()
  await expect
    .poll(async () => {
      await treatment.fill('1')
      return width(page)
    })
    .toBeGreaterThan(usual)
  await button(page, 'Pulsed field').click()
  await expect(reading(page, 'Tissue temperature')).toHaveText('Near 37 °C')
})

test('the target is right only after recruitment, a breath-hold and a spin', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'room')
  const spin = button(page, 'Cone-beam CT spin')
  await spin.click()
  await expect(page.getByText('Smeared', { exact: true })).toBeVisible()
  await button(page, 'Hold inspiration').click()
  await spin.click()
  await expect(page.getByText('Hidden', { exact: true })).toBeVisible()
  await button(page, 'Recruit and raise PEEP').click()
  await spin.click()
  await expect(page.getByText('Corrected', { exact: true })).toBeVisible()
  await expect(reading(page, 'Target to tumor')).toHaveText('0 mm')
})

test('the procedure plays through ten steps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'procedure')
  for (let step = 2; step <= 10; step += 1) {
    await button(page, 'Next step').click()
    await expect(page.getByRole('slider', { name: `Move through step ${step}` })).toBeVisible()
  }
  await expect(button(page, 'Next step')).toHaveCount(0)
})

test('a thin margin is found, and moving the applicator closes it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'margin')
  const [patient] = marginCases
  await button(page, 'Above').click()
  await expect(reading(page, 'Thinnest margin')).toHaveText(/^[0-4] mm$|Tumor uncovered/, {
    timeout: 30_000,
  })
  const move = (id: string) => patient.moves.find((item) => item.id === id)!
  await button(page, move('same').label).click()
  await expect(page.getByText('Not enough.')).toBeVisible({ timeout: 30_000 })
  await button(page, move(patient.best).label).click()
  await expect(page.getByText('Good move.')).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => parseFloat(await reading(page, 'Thinnest margin').innerText()))
    .toBeGreaterThanOrEqual(5)
})

test('each complication asks before it explains', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'complications')
  for (const { tab, options, answer, first } of complications) {
    await button(page, tab).click()
    await expect(page.getByText(options[answer].why)).toHaveCount(0)
    await expect(page.getByText(first[0])).toHaveCount(0)
    await button(page, options[answer].text).click()
    await expect(page.getByText(options[answer].why)).toBeVisible()
    await expect(page.getByText(first[0])).toBeVisible()
  }
})

test('a practice case explains a costly choice and lets the learner go on', async ({ page }) => {
  await page.goto('/en/peripheral-ablation/practice')
  const [first] = practiceCases
  const [stage, ...rest] = first.stages
  const other = stage.options[(stage.answer + 1) % stage.options.length]
  // The first click can land before the page is interactive.
  await expect(async () => {
    await button(page, new RegExp(`^${other.text}`)).click()
    await expect(page.getByText(other.why)).toBeVisible({ timeout: 1000 })
  }).toPass()
  await expect(page.getByText(rest[0].scene)).toHaveCount(0)
  for (const { options, answer } of first.stages) await button(page, options[answer].text).click()
  await expect(page.getByText(first.outcome)).toBeVisible()
  await expect(page.getByText('1 of 8 worked through')).toBeVisible()
})

test('the assessment scores and names the lesson to repeat', async ({ page }) => {
  await page.goto('/en/peripheral-ablation/assessment')
  for (const [i, { options, answer }] of assessmentQuestions.entries()) {
    const pick = i === 0 ? (answer + 1) % options.length : answer
    await button(page, options[pick].text).click()
    await button(page, i < 15 ? 'Next question' : 'See your result').click()
  }
  await expect(page.getByRole('heading', { name: '15 of 16' })).toBeVisible()
  const missed = lessons.find(({ id }) => id === assessmentQuestions[0].lesson)!
  await expect(page.getByRole('main').getByRole('link', { name: missed.title })).toBeVisible()
})

test('nothing spills sideways on a phone, and one energy is compared at a time', async ({
  page,
}) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const spill = () => page.evaluate(() => document.documentElement.scrollWidth)
  for (const path of ['', '/compare', '/practice', '/assessment', '/references']) {
    await page.goto(`/en/peripheral-ablation${path}`)
    expect(await spill()).toBeLessThanOrEqual(390)
  }
  await page.goto('/en/peripheral-ablation/compare')
  await expect(async () => {
    await button(page, 'Cryoablation').click()
    await expect(page.getByRole('columnheader', { name: 'Cryoablation' })).toBeVisible({
      timeout: 1000,
    })
  }).toPass()
  await expect(page.getByRole('columnheader', { name: 'Microwave' })).toBeHidden()
  for (const { id } of lessons) {
    await openLesson(page, id)
    expect(await spill()).toBeLessThanOrEqual(390)
  }
})

test('without WebGL the text and controls still work', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }),
  )
  await openLesson(page, 'zone-lab')
  await expect(page.getByText('The 3D view needs WebGL')).toBeVisible()
  await button(page, 'Cryoablation').click()
  await expect(reading(page, 'Coldest tissue')).toBeVisible({ timeout: 30_000 })
  await openLesson(page, 'procedure')
  await button(page, 'Next step').click()
  await expect(page.getByRole('slider', { name: 'Move through step 2' })).toBeVisible()
})
