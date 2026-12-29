import { expect, type Page, test } from '@playwright/test'

import { practiceCases } from '../src/features/thermal-ablation/content/cases'
import { lesions, tools } from '../src/features/thermal-ablation/content/choose'
import { course } from '../src/features/thermal-ablation/content/course'
import { gasMoves } from '../src/features/thermal-ablation/content/gas'
import { assessmentQuestions } from '../src/features/thermal-ablation/content/quizItems'
import { room } from '../src/features/thermal-ablation/content/room'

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

const depth = async (page: Page) => parseFloat(await reading(page, 'Dead tissue, deep').innerText())

async function open(page: Page, path: string) {
  await page.goto(`/en/thermal-ablation/${path}`)
  await expect(page.getByText(/^Loading the/)).toHaveCount(0, { timeout: 30_000 })
}

/** Holds a pedal until something is true, then lets go. */
async function hold(page: Page, name: string, until: () => Promise<void>) {
  await button(page, name).hover()
  await page.mouse.down()
  await until()
  await page.mouse.up()
}

test('the module page starts at lesson 1 and continues after it', async ({ page }) => {
  await page.goto('/en/thermal-ablation')
  await page.getByRole('link', { name: 'Start lesson 1' }).click()
  await expect(page).toHaveURL(/learn\/heat$/)
  await page.getByRole('link', { name: `Next: ${lessons[1].title}` }).click()
  await expect(page).toHaveURL(/learn\/light$/)
  await page.goto('/en/thermal-ablation')
  await expect(page.getByRole('link', { name: `Continue: ${lessons[1].title}` })).toBeVisible()
  await expect(page.getByText('1 of 12 lessons done')).toBeVisible()
})

test('old and short addresses still lead into the module', async ({ page }) => {
  await page.goto('/thermal-ablation/index.html')
  await expect(page).toHaveURL(/\/thermal-ablation$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Thermal ablation' })).toBeVisible()
  await page.goto('/en/thermal-ablation/learn')
  await expect(page).toHaveURL(/learn\/heat$/)
})

test('every lesson and lab draws its view', async ({ page }) => {
  test.setTimeout(120_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const { id, title } of lessons) {
    await open(page, `learn/${id}`)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    if (id === 'time-out')
      await expect(page.getByRole('group', { name: 'Procedure room' })).toBeVisible()
    else await expect(page.locator('canvas').first()).toBeVisible()
  }
  for (const id of ['laser-lab', 'electrosurgery-lab']) {
    await open(page, id)
    await expect(page.locator('canvas').first()).toBeVisible()
  }
})

test('a close fiber digs a crater where a far one only coagulates', async ({ page }) => {
  await open(page, 'learn/power')
  await hold(page, 'Hold the pedal', () =>
    expect.poll(() => depth(page), { timeout: 15_000 }).toBeGreaterThan(1),
  )
  await expect(page.getByText(/The crater is/)).toHaveCount(0)
  await button(page, 'New tissue').click()
  await expect(reading(page, 'Dead tissue, deep')).toHaveText('0.0 mm')
  await page.getByRole('slider', { name: 'Fiber to tissue' }).fill('3')
  await hold(page, 'Hold the pedal', () =>
    expect(page.getByText(/The crater is/)).toBeVisible({ timeout: 15_000 }),
  )
})

test('a loose pad heats the skin and only a split pad stops the generator', async ({ page }) => {
  await open(page, 'learn/circuit')
  await expect(page.getByText('Pad light green')).toBeVisible({ timeout: 30_000 })
  await button(page, 'Half off').click()
  await expect(reading(page, 'Heat in the skin')).toHaveText('4 ×')
  await expect(page.getByText('Pad light green')).toHaveCount(0)
  await button(page, 'Single plate').click()
  await expect(page.getByText('Pad light green')).toBeVisible()
})

test('the room is safe only after every fault is found', async ({ page }) => {
  await open(page, 'learn/time-out')
  const faults = room.laser.filter(({ unsafe }) => unsafe)
  await button(page, 'Press the pedal').click()
  await expect(page.getByText(/^Not yet\./)).toBeVisible()
  for (const { name, text } of faults) {
    await button(page, `Check: ${name}`).click()
    await expect(page.getByText(text)).toBeVisible()
  }
  await button(page, 'Press the pedal').click()
  await expect(page.getByText(/^Safe to start\./)).toBeVisible()
})

test('the first minute of gas embolism accepts the moves in order only', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, 'learn/gas')
  await button(page, 'The first minute').click()
  const order = gasMoves
    .filter((move) => move.order !== null)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  await button(page, order[1].label).click()
  await expect(page.getByText(order[1].why)).toBeVisible()
  for (const { label, done } of order) {
    await button(page, label).click()
    await expect(page.getByText(done ?? '')).toBeVisible()
  }
})

test('each lesion names the best tool and explains the others', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, 'learn/choose')
  for (const [i, { title, verdicts }] of lesions.entries()) {
    await expect(page.getByText(title, { exact: true })).toBeVisible()
    for (const { id, label } of tools) {
      await button(page, label).click()
      await expect(page.getByText(verdicts[id].text)).toBeVisible()
    }
    if (i < lesions.length - 1) await button(page, 'Next lesion').click()
  }
})

test('the laser lab counts a goal once it is met', async ({ page }) => {
  test.setTimeout(60_000)
  await open(page, 'laser-lab')
  await expect(page.getByText('Goals: 0 of 4 done')).toBeVisible()
  await hold(page, 'Hold the pedal', () =>
    expect(page.getByText('Goals: 1 of 4 done')).toBeVisible({ timeout: 30_000 }),
  )
})

test('the electrosurgery lab closes a vessel with soft coagulation', async ({ page }) => {
  test.setTimeout(60_000)
  await open(page, 'electrosurgery-lab')
  await button(page, 'softCOAG').click()
  await hold(page, 'Coagulate', () =>
    expect(page.getByText('Goals: 1 of 4 done')).toBeVisible({ timeout: 30_000 }),
  )
  await expect(reading(page, 'Peak voltage')).toHaveText(/^1?\d?\d V$/)
})

test('a pedal answers the keyboard', async ({ page }) => {
  await open(page, 'laser-lab')
  await button(page, 'Hold the pedal').focus()
  await page.keyboard.down('Space')
  await expect(button(page, 'Pedal down')).toBeVisible()
  await expect.poll(() => depth(page), { timeout: 15_000 }).toBeGreaterThan(0)
  await page.keyboard.up('Space')
  await expect(button(page, 'Hold the pedal')).toBeVisible()
})

test('a practice case explains a costly choice and lets the learner go on', async ({ page }) => {
  await page.goto('/en/thermal-ablation/practice')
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
  await page.goto('/en/thermal-ablation/assessment')
  for (const [i, { options, answer }] of assessmentQuestions.entries()) {
    const pick = i === 0 ? (answer + 1) % options.length : answer
    await button(page, options[pick].text).click()
    await button(page, i < 15 ? 'Next question' : 'See your result').click()
  }
  await expect(page.getByRole('heading', { name: '15 of 16' })).toBeVisible()
  const missed = lessons.find(({ id }) => id === assessmentQuestions[0].lesson)!
  await expect(page.getByRole('main').getByRole('link', { name: missed.title })).toBeVisible()
})

test('nothing spills sideways on a phone', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const pages = ['', 'practice', 'assessment', 'references', 'laser-lab', 'electrosurgery-lab']
  for (const path of [...pages, ...lessons.map(({ id }) => `learn/${id}`)]) {
    await open(page, path)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  }
})

test('without WebGL the text and controls still work', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }),
  )
  await open(page, 'learn/waveforms')
  await expect(page.getByText('The 3D view cannot run in this browser')).toBeVisible()
  await button(page, 'Forced coag').click()
  await expect(reading(page, 'Peak ÷ effective')).toHaveText('5.8')
})
