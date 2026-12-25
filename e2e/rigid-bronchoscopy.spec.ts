import { expect, type Page, test } from '@playwright/test'

import { cases } from '../src/features/rigid-bronchoscopy/course/cases'
import { rigidCourse } from '../src/features/rigid-bronchoscopy/course/course'
import { intubationSteps } from '../src/features/rigid-bronchoscopy/course/intubation'
import { ways } from '../src/features/rigid-bronchoscopy/course/otherWays'
import { questions } from '../src/features/rigid-bronchoscopy/course/questions'
import { connections } from '../src/features/rigid-bronchoscopy/course/trainer'
import { troubles } from '../src/features/rigid-bronchoscopy/course/troubles'
import { findings } from '../src/features/rigid-bronchoscopy/course/ventilation'
import {
  type Hands,
  move,
  type NextMove,
  nextMove,
  START,
} from '../src/features/rigid-bronchoscopy/sim/trainer'

test.use({ channel: 'chromium' })

const { lessons } = rigidCourse
let errors: string[]

test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('**/api/analytics', (route) => route.fulfill({ status: 204 }))
})

test.afterEach(() => expect(errors).toEqual([]))

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: typeof name === 'string' })

async function openLesson(page: Page, id: (typeof lessons)[number]['id']) {
  await page.goto(`/en/rigid-bronchoscopy/learn/${id}`)
  await expect(page.getByRole('region', { name: 'Lesson text' })).toBeVisible({ timeout: 30_000 })
}

test('the module page starts at lesson 1 and continues after it', async ({ page }) => {
  await page.goto('/en/rigid-bronchoscopy')
  await page.getByRole('link', { name: 'Start lesson 1' }).click()
  await expect(page).toHaveURL(/learn\/instrument$/)
  await page.getByRole('link', { name: `Next: ${lessons[1].title}` }).click()
  await expect(page).toHaveURL(/learn\/candidates$/)
  await page.goto('/en/rigid-bronchoscopy')
  await expect(page.getByRole('link', { name: `Continue: ${lessons[1].title}` })).toBeVisible()
  await expect(page.getByText('1 of 13 lessons done')).toBeVisible()
})

test('the old lesson address leads to the first lesson', async ({ page }) => {
  await page.goto('/en/rigid-bronchoscopy/learn')
  await expect(page).toHaveURL(/learn\/instrument$/)
})

test('the intubation plays through its steps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'intubation')
  await expect(page.locator('canvas').first()).toBeVisible()
  for (let step = 2; step <= intubationSteps.length; step++) {
    await button(page, /Next step/).click()
    await expect(page.getByRole('slider', { name: `Move through step ${step}` })).toBeVisible()
  }
  await expect(button(page, /Next step/)).toHaveCount(0)
})

test('each other way in plays through its steps', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'other-ways')
  for (const { tab, steps } of ways) {
    await button(page, tab).click()
    await expect(page.getByRole('heading', { name: steps[0].title })).toBeVisible()
    await expect(page.locator('canvas').first()).toBeVisible()
    for (const { title } of steps.slice(1)) {
      await button(page, /Next step/).click()
      await expect(page.getByRole('heading', { name: title })).toBeVisible()
    }
    await expect(button(page, /Next step/)).toHaveCount(0)
  }
})

test('the hints lead a learner’s hands from the lips to both lungs', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'your-hands')
  const slider = (name: string) => page.getByRole('slider', { name: new RegExp(`^${name}`) })
  const set = async (hands: Hands, before: Hands) => {
    if (hands.angle !== before.angle) await slider('Handle').fill(String(-hands.angle))
    if (hands.lift !== before.lift) await slider('Lift').fill(String(hands.lift))
    if (hands.roll !== before.roll) await slider('Lip').fill(String(hands.roll))
    if (hands.depth !== before.depth) await slider('Depth').fill(String(hands.depth))
  }
  const act: Record<NextMove, (hands: Hands) => Partial<Hands>> = {
    withdraw: ({ depth }) => ({ depth: depth - 6 }),
    'enter-more': ({ depth }) => ({ depth: depth + 4 }),
    'lower-handle': ({ angle }) => ({ angle: angle - (angle > 6 ? 3 : 1) }),
    'raise-handle': ({ angle }) => ({ angle: angle + 3 }),
    advance: ({ depth }) => ({ depth: depth + 4 }),
    'lip-front': () => ({ roll: 0 }),
    lift: ({ angle, lift }) => ({ angle: Math.max(1, angle - 2), lift: Math.min(2, lift + 1) }),
    'turn-lip': () => ({ roll: 90, lift: 0 }),
    'pass-cords': ({ depth }) => ({ depth: depth + 4 }),
    settle: ({ depth }) => ({ depth: depth + 6 }),
    connect: () => ({}),
  }
  await button(page, 'Connect and ventilate').click()
  await expect(page.getByText(connections['not-in-trachea'].title)).toBeVisible()
  let state = START
  while (nextMove(state) !== 'connect') {
    const next = move(state, act[nextMove(state)](state.hands))
    await set(next.hands, state.hands)
    state = next
  }
  await expect(page.getByText('5 of 5 landmarks')).toBeAttached()
  await button(page, 'Connect and ventilate').click()
  await expect(page.getByText(connections['both-lungs'].title)).toBeVisible()
  await expect(page.getByText('No contact from lips to trachea.')).toBeVisible()
})

test('a jet with the top closed fills a chest that does not fall', async ({ page }) => {
  await openLesson(page, 'ventilation')
  await expect(page.getByText(findings.both.title)).toBeVisible({ timeout: 20_000 })
  await button(page, 'Manual jet').click()
  await button(page, 'Caps off').click()
  await expect(page.getByText(findings.stacking.title)).toBeVisible({ timeout: 40_000 })
})

test('each problem shows its scene and gives a reason for every choice', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await openLesson(page, 'trouble')
  for (const trouble of troubles) {
    await button(page, trouble.tab).click()
    const pick = trouble.options[(trouble.answer + 1) % trouble.options.length]
    await button(page, pick.text).click()
    for (const { why } of [pick, trouble.options[trouble.answer]])
      await expect(page.getByText(why)).toBeVisible()
    await expect(page.getByText(trouble.then[0])).toBeVisible()
  }
})

test('a practice patient explains a costly choice and lets the learner go on', async ({ page }) => {
  await page.goto('/en/rigid-bronchoscopy/practice')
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
  await expect(page.getByText('1 of 10 worked through')).toBeVisible()
})

test('the assessment scores and names the lesson to repeat', async ({ page }) => {
  await page.goto('/en/rigid-bronchoscopy/assessment')
  for (const [i, { options, answer }] of questions.entries()) {
    const pick = i === 0 ? (answer + 1) % options.length : answer
    await button(page, options[pick].text).click()
    await button(page, i < questions.length - 1 ? 'Next question' : 'See your result').click()
  }
  await expect(page.getByRole('heading', { name: '16 of 17' })).toBeVisible()
  const missed = lessons.find(({ id }) => id === questions[0].lesson)!
  await expect(page.getByRole('main').getByRole('link', { name: missed.title })).toBeVisible()
})

test('nothing spills sideways on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const width = () => page.evaluate(() => document.documentElement.scrollWidth)
  for (const path of ['', '/practice', '/assessment', '/references']) {
    await page.goto(`/en/rigid-bronchoscopy${path}`)
    expect(await width()).toBeLessThanOrEqual(390)
  }
  for (const { id } of lessons) {
    await openLesson(page, id)
    expect(await width()).toBeLessThanOrEqual(390)
  }
})

test('without WebGL the text and controls still work', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }),
  )
  await openLesson(page, 'intubation')
  await button(page, /Next step/).click()
  await expect(page.getByRole('slider', { name: 'Move through step 2' })).toBeVisible()
  await openLesson(page, 'ventilation')
  await expect(page.getByText(findings.both.title)).toBeVisible({ timeout: 20_000 })
})
