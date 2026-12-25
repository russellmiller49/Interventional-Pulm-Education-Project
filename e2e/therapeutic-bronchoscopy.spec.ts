import { expect, type Page, test } from '@playwright/test'

import { events } from '../src/features/therapeutic-bronchoscopy/content/aftercare'
import { webSteps } from '../src/features/therapeutic-bronchoscopy/content/balloon'
import { bleedSteps } from '../src/features/therapeutic-bronchoscopy/content/bleeding'
import { cases } from '../src/features/therapeutic-bronchoscopy/content/cases'
import { cryoSteps } from '../src/features/therapeutic-bronchoscopy/content/cold'
import { pdtSteps } from '../src/features/therapeutic-bronchoscopy/content/delayed'
import { fireActions } from '../src/features/therapeutic-bronchoscopy/content/fire'
import { coringSteps } from '../src/features/therapeutic-bronchoscopy/content/mechanical'
import { questions } from '../src/features/therapeutic-bronchoscopy/content/questions'
import {
  metalSteps,
  siliconeSteps,
  ySteps,
} from '../src/features/therapeutic-bronchoscopy/content/stents'
import { course, type LessonId } from '../src/features/therapeutic-bronchoscopy/course'
import { simPatients } from '../src/features/therapeutic-bronchoscopy/sim/patients'

test.use({ channel: 'chromium' })

const { base, lessons } = course
let errors: string[]

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/api/analytics', (route) => route.fulfill({ status: 204 }))
})

test.afterEach(() => expect(errors).toEqual([]))

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

async function openLesson(page: Page, id: LessonId) {
  await page.goto(`/en${base}/learn/${id}`)
  await expect(page.getByRole('region', { name: 'Lesson text' })).toBeVisible({ timeout: 30_000 })
}

test('the module page starts at lesson 1, continues after it and links the related modules', async ({
  page,
}) => {
  await page.goto(`/en${base}`)
  for (const name of [
    'Rigid bronchoscopy',
    'Thermal ablation lab',
    'Airway stent mechanics',
    'Peripheral ablation',
  ])
    await expect(page.getByRole('main').getByRole('link', { name, exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Start lesson 1' }).click()
  await expect(page).toHaveURL(/learn\/obstruction$/)
  await page.getByRole('link', { name: `Next: ${lessons[1].title}` }).click()
  await expect(page).toHaveURL(/learn\/plan$/)
  await page.goto(`/en${base}`)
  await expect(page.getByRole('link', { name: `Continue: ${lessons[1].title}` })).toBeVisible()
  await expect(page.getByText('1 of 11 lessons done')).toBeVisible()
})

test('the lesson address without a lesson leads to the first one', async ({ page }) => {
  await page.goto(`/en${base}/learn`)
  await expect(page).toHaveURL(/learn\/obstruction$/)
})

test('every guided procedure plays through its steps', async ({ page }) => {
  test.setTimeout(240_000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const walks: [LessonId, string | null, { title: string }[]][] = [
    ['mechanical', null, coringSteps],
    ['cold', 'Freeze and pull', cryoSteps],
    ['balloon', 'Simple web', webSteps],
    ['stents', 'Metal, over a wire', metalSteps],
    ['stents', 'Silicone', siliconeSteps],
    ['stents', 'Y stent', ySteps],
    ['delayed', 'Photodynamic therapy', pdtSteps],
    ['bleeding', 'At the source', bleedSteps],
  ]
  let at: LessonId | undefined
  for (const [id, tab, steps] of walks) {
    if (id !== at) await openLesson(page, id)
    at = id
    if (tab) await button(page, tab).click()
    await expect(page.locator('canvas[data-engine]').first()).toBeVisible()
    for (let step = 2; step <= steps.length; step++) {
      await button(page, /Next step/).click()
      await expect(page.getByRole('slider', { name: `Move through step ${step}` })).toBeVisible()
    }
    await expect(button(page, /Next step/)).toHaveCount(0)
    await expect(page.getByText(steps[steps.length - 1].title).first()).toBeVisible()
  }
})

test('opening the bronchus helps only when the lung can use it', async ({ page }) => {
  await openLesson(page, 'plan')
  await button(page, 'Open the bronchus').click()
  await expect(page.getByText('Worth opening.')).toBeVisible()
  await button(page, 'None').click()
  await button(page, 'Open the bronchus').click()
  await expect(page.getByText('Air without blood.')).toBeVisible()
})

test('a spark in 60% oxygen lights the tube, and the right order puts it out', async ({ page }) => {
  await openLesson(page, 'fire')
  await button(page, 'Activate the cautery').click()
  await expect(page.getByText('A pop, a flash, smoke.')).toBeVisible()
  await button(page, 'Look with the bronchoscope').click()
  await expect(page.getByText(fireActions.tube[0].why)).toBeVisible()
  const order = fireActions.tube
    .filter((action) => action.order !== null)
    .sort((a, b) => a.order! - b.order!)
  for (const { label } of order) await button(page, label).click()
  await expect(page.getByText('The fire is out.')).toBeVisible()
})

test('after a wait at 21% the same spark is safe', async ({ page }) => {
  await openLesson(page, 'fire')
  await page.getByRole('slider', { name: 'Oxygen dial' }).fill('21')
  await expect(page.getByText(/^Out (2|3)\d%$/)).toBeVisible({ timeout: 40_000 })
  await expect(page.getByText(/^In (2|3)\d%$/)).toBeVisible()
  await button(page, 'Activate the cautery').click()
  await expect(page.getByText('A clean, white spot and no flame.')).toBeVisible()
})

test('holding the pedal kills tissue deeper and deeper', async ({ page }) => {
  await openLesson(page, 'heat')
  const depth = page.locator('dd').nth(1)
  await expect(depth).toHaveText('0.0 mm')
  await button(page, 'Hold the pedal').focus()
  await page.keyboard.down(' ')
  await expect(depth).toHaveText(/^[1-9]\.\d mm$/, { timeout: 20_000 })
  await page.keyboard.up(' ')
  await button(page, 'New spot').click()
  await expect(depth).toHaveText('0.0 mm')
})

test('the good lung stays dry behind a blocker', async ({ page }) => {
  await openLesson(page, 'bleeding')
  await button(page, 'Left side down').click()
  await button(page, 'Blocker, left').click()
  await button(page, 'Start the bleeding').click()
  await expect(page.getByText('Lying on the left side, seen from the front')).toBeVisible()
  await expect(button(page, 'Start again')).toBeVisible()
  await page.waitForTimeout(6000)
  expect(Number((await page.locator('dd').first().innerText()).replace('%', ''))).toBeGreaterThan(
    85,
  )
})

test('each emergency is named, then treated', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'aftercare')
  for (const event of events) {
    await button(page, event.tab).click()
    await button(page, 'Go on with the procedure').click()
    const other = event.causes[(event.cause + 1) % event.causes.length]
    await button(page, other.text).click()
    await expect(page.getByText(other.why)).toBeVisible()
    await button(page, event.causes[event.cause].text).click()
    await button(page, event.moves[event.move].text).click()
    await expect(page.getByText(event.next)).toBeVisible()
  }
})

test('the simulator burns at high oxygen, starts again and changes patients', async ({ page }) => {
  await page.goto(`/en${base}/simulator`)
  const scope = page.getByRole('application')
  await expect(scope.locator('canvas')).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(1500)
  await button(page, 'Argon plasma').click()
  await scope.focus()
  await page.keyboard.down(' ')
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 20_000 })
  await page.keyboard.up(' ')
  await button(page, 'Try again').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  for (const { tab, story } of simPatients) {
    await button(page, tab).click()
    await expect(page.getByText(story)).toBeVisible()
  }
  await button(page, 'Finish without a stent').click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('a practice patient explains a costly choice and lets the learner go on', async ({ page }) => {
  await page.goto(`/en${base}/practice`)
  const [first] = cases
  // The first click can land before the page is interactive.
  await expect(async () => {
    const [stage] = first.stages
    const other = stage.options[(stage.answer + 1) % stage.options.length]
    await button(page, new RegExp(`^${other.text}`)).click()
    await expect(page.getByText(other.why)).toBeVisible({ timeout: 1000 })
  }).toPass()
  for (const { scene, options, answer } of first.stages) {
    await expect(page.getByText(scene)).toBeVisible()
    await button(page, options[answer].text).click()
  }
  await expect(page.getByText(first.outcome)).toBeVisible()
  await expect(page.getByText('1 of 8 worked through')).toBeVisible()
})

test('the assessment scores and names the lesson to repeat', async ({ page }) => {
  await page.goto(`/en${base}/assessment`)
  for (const [i, { options, answer }] of questions.entries()) {
    const pick = i === 0 ? (answer + 1) % options.length : answer
    await button(page, options[pick].text).click()
    await button(page, i < questions.length - 1 ? 'Next question' : 'See your result').click()
  }
  await expect(page.getByRole('heading', { name: '15 of 16' })).toBeVisible()
  await expect(page.getByRole('main').getByRole('link', { name: lessons[0].title })).toBeVisible()
})

test('nothing spills sideways on a phone', async ({ page }) => {
  test.setTimeout(180_000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const width = () => page.evaluate(() => document.documentElement.scrollWidth)
  for (const path of ['', '/simulator', '/practice', '/assessment', '/references']) {
    await page.goto(`/en${base}${path}`)
    expect({ path, width: await width() }).toEqual({ path, width: 390 })
  }
  for (const { id } of lessons) {
    await openLesson(page, id)
    expect({ id, width: await width() }).toEqual({ id, width: 390 })
  }
})

test('without WebGL every lesson still teaches, and the simulator points to the cases', async ({
  page,
}) => {
  test.setTimeout(180_000)
  await page.addInitScript(() =>
    Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }),
  )
  for (const { id, title } of lessons) {
    await openLesson(page, id)
    await expect(page.getByRole('heading', { name: title }).first()).toBeVisible()
    // The vital signs monitor is a flat canvas and still runs. three.js marks its own.
    await expect(page.locator('canvas[data-engine]')).toHaveCount(0)
  }
  await openLesson(page, 'mechanical')
  await button(page, /Next step/).click()
  await expect(page.getByRole('slider', { name: 'Move through step 2' })).toBeVisible()
  await page.goto(`/en${base}/simulator`)
  await expect(
    page.getByRole('main').getByRole('link', { name: 'practice patients' }),
  ).toBeVisible()
})
