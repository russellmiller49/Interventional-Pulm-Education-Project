import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

test.use({ channel: 'chromium' })

test.beforeEach(async ({ page, context, baseURL }) => {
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

test('component inspection, cuff lock and reassembly', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/en/tracheostomy/learn#tube-anatomy')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await expect(page.getByTestId('trach-structure').locator('canvas')).toBeVisible()
  await expect(button('Auto rotate')).toBeDisabled()
  await button('Orbit right').press('Enter')
  await button('Zoom in').click()
  await button('Reset camera').click()
  await button('Explode removable parts').click()
  await expect(button('Show anatomy')).toBeDisabled()
  await button('Obturator in').click()
  await expect(button('Hide anatomy')).toBeEnabled()
  await expect(button('Inflate cuff')).toBeDisabled()
  await expect(page.getByText('Not ventilatable', { exact: true })).toBeVisible()
  await button('Inner cannula in').click()
  await button('Inflate cuff').click()
  await expect(button('Deflate cuff')).toBeEnabled()
  await button('Reset lesson').click()
  await expect(button('Whole model')).toHaveAttribute('aria-pressed', 'true')
  expect(errors).toEqual([])
})

test('breath cycles, manual inspection and a narrow viewport', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/en/tracheostomy/learn#airflow')
  const flow = page.getByTestId('trach-airflow')
  const route = page.getByTestId('airflow-route')
  await expect(flow.locator('canvas')).toBeVisible()
  await flow.scrollIntoViewIfNeeded()
  await expect(route).toHaveText('Expiration through the tube', { timeout: 10000 })
  await flow.getByRole('button', { name: 'Expiration' }).click()
  await page.getByRole('radio', { name: /Cuff deflated/ }).click()
  await expect(route).toHaveText('Expiration through the tube and upper airway')
  await page.getByRole('radio', { name: /Speaking valve/ }).click()
  await expect(flow.getByText('Valve closed')).toBeVisible()
  await expect(route).toHaveText('Expiration through the upper airway')
  await expect(page.getByLabel('Cuff pressure', { exact: true })).toBeDisabled()
  await flow.getByRole('button', { name: 'Inspiration' }).click()
  await expect(flow.getByText('Valve open')).toBeVisible()
  await expect(route).toHaveText('Inspiration through the tube')
  await page.getByRole('radio', { name: /Capped/ }).click()
  await expect(route).toHaveText('Inspiration through the upper airway')
  await expect(flow.getByRole('button', { name: 'Play airflow' })).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(flow.getByRole('button', { name: 'Play airflow' })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  expect(errors).toEqual([])
})

test('without WebGL the component descriptions and both phases remain usable', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'WebGL2RenderingContext', { value: undefined }),
  )
  await page.goto('/en/tracheostomy/learn')
  await expect(page.getByText(/interactive 3D view is unavailable/)).toBeVisible()
  const diagram = page
    .getByTestId('trach-airflow')
    .locator('svg')
    .filter({ has: page.locator('polyline') })
  await expect(diagram.locator('polyline')).toHaveCount(1)
  await expect(diagram.locator('text').filter({ hasText: /^Ring / })).toHaveText([
    'Ring 1',
    'Ring 2',
    'Ring 3',
  ])
  await page.getByRole('button', { name: 'Pilot system' }).click()
  await expect(page.getByRole('heading', { name: /Inflation lumen/ })).toBeVisible()
  await page.getByRole('radio', { name: /Capped/ }).click()
  await page.getByRole('button', { name: 'Expiration' }).click()
  await expect(page.getByTestId('airflow-route')).toHaveText('Expiration through the upper airway')
})
