/** @jest-environment jsdom */
import { act, fireEvent, render } from '@testing-library/react'

import { recordGuestEvent } from '@/lib/guest-metrics/events'
import {
  GUEST_VISIT_ENDPOINT,
  GUEST_VISIT_STORAGE_KEY,
  OLD_GUEST_VISIT_STORAGE_KEY,
} from '@/lib/guest-visits'
import { resolveGuestReport } from '@/lib/guest-visits.server'

import { GuestVisitTracker } from './GuestVisitTracker'

let mockPathname = '/en/tnm-9-staging'
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }))

const VISIT_ID = 'eed88a84-f45c-4bc9-af7a-35a5092ecde8'
const origin = { source: null, medium: null, campaign: null, referrer: 'none' }
const fetchMock = jest.fn()
const reports = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body))
const wait = (seconds: number) => act(() => void jest.advanceTimersByTime(seconds * 1_000))

const page = () => (
  <main id="main-content">
    <button type="button">Next</button>
    <a href="#elsewhere">FluoroView</a>
    <GuestVisitTracker />
  </main>
)

function setCookie(value: string) {
  document.cookie = value
}

function setSignal(name: string, value: unknown) {
  Object.defineProperty(navigator, name, { configurable: true, value })
}

let views = 0

beforeEach(() => {
  jest.useFakeTimers()
  mockPathname = '/en/tnm-9-staging'
  fetchMock.mockReset().mockResolvedValue({ ok: true })
  global.fetch = fetchMock
  setSignal('sendBeacon', undefined)
  setSignal('globalPrivacyControl', undefined)
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: {
      randomUUID: () => `0d1f3f2c-6d53-4a0c-8f5c-${String((views += 1)).padStart(12, '0')}`,
    },
  })
  // Every page in these tests is a new tab except where a visit is already stored.
  window.sessionStorage.setItem(
    GUEST_VISIT_STORAGE_KEY,
    JSON.stringify({ id: VISIT_ID, landing: 'home', origin, views: 1, events: [] }),
  )
})

afterEach(() => {
  setCookie('sb-project-auth-token.0=; expires=Thu, 01 Jan 1970 00:00:00 GMT')
  window.sessionStorage.clear()
  jest.useRealTimers()
})

it('sends the name of the page, never its address, in a report the server accepts', () => {
  render(page())
  expect(fetchMock).not.toHaveBeenCalled()
  wait(5)
  expect(fetchMock.mock.calls[0][0]).toBe(GUEST_VISIT_ENDPOINT)
  const [report] = reports()
  expect(report).toMatchObject({
    visit: VISIT_ID,
    position: 2,
    page: 'tnm-9-staging',
    lesson: null,
    landing: 'home',
    locale: 'en',
    interface: 'current',
    seconds: 5,
    interacted: false,
    origin,
    events: [],
  })
  expect(JSON.stringify(report)).not.toContain('/')
  expect(resolveGuestReport(report)).not.toBeNull()
})

it('reports a long read as it goes on, less and less often', () => {
  render(page())
  wait(660)
  const seconds = reports().map((report) => report.seconds)
  expect(seconds.slice(0, 5)).toEqual([5, 30, 60, 120, 180])
  expect(seconds.at(-1)).toBe(600)
  expect(new Set(reports().map((report) => report.view)).size).toBe(1)
})

it('stops the clock while the page is hidden', () => {
  render(page())
  const visibility = jest.spyOn(document, 'visibilityState', 'get')
  wait(12)
  visibility.mockReturnValue('hidden')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  expect(reports().at(-1).seconds).toBe(12)
  const sent = fetchMock.mock.calls.length
  wait(600)
  expect(fetchMock).toHaveBeenCalledTimes(sent)
  visibility.mockReturnValue('visible')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
  wait(20)
  expect(reports().at(-1).seconds).toBeGreaterThanOrEqual(30)
  expect(reports().at(-1).seconds).toBeLessThanOrEqual(32)
  visibility.mockRestore()
})

it('gives each look at a page its own total, so two lessons add up', () => {
  mockPathname = '/en/rigid-bronchoscopy/learn/instrument'
  const { rerender, unmount } = render(page())
  wait(20)
  mockPathname = '/en/rigid-bronchoscopy/learn/candidates'
  rerender(page())
  wait(20)
  unmount()

  const totals = new Map(reports().map((report) => [report.view, report]))
  expect([...totals.values()].map(({ lesson, seconds, position }) => [lesson, seconds, position]))
    // The ids are the module's own; the server checks them.
    .toEqual([
      ['instrument', 20, 2],
      ['candidates', 20, 3],
    ])
  expect(new Set(reports().map((report) => report.visit))).toEqual(new Set([VISIT_ID]))
})

it('counts a press on the page as use, but not following a link or moving the focus', () => {
  const { getByRole, unmount } = render(page())
  wait(6)
  fireEvent.pointerDown(getByRole('link'))
  fireEvent.keyDown(getByRole('button'), { key: 'Tab' })
  wait(30)
  expect(reports().at(-1).interacted).toBe(false)
  fireEvent.pointerDown(getByRole('button'))
  unmount()
  expect(reports().at(-1).interacted).toBe(true)
})

it('sends an action at once, and once in a visit', () => {
  render(page())
  act(() => recordGuestEvent('card_select', 'fluoroview'))
  act(() => recordGuestEvent('card_select', 'fluoroview'))
  act(() => recordGuestEvent('signup_select', 'header'))
  expect(reports().map((report) => report.events)).toEqual([
    [{ event: 'card_select', subject: 'fluoroview' }],
    [{ event: 'signup_select', subject: 'header' }],
  ])
})

it('reduces a campaign link to known words before keeping it, and drops the older record', () => {
  window.sessionStorage.clear()
  window.sessionStorage.setItem(
    OLD_GUEST_VISIT_STORAGE_KEY,
    JSON.stringify({ id: VISIT_ID, campaign: 'someone@example.com' }),
  )
  window.history.replaceState({}, '', '/?utm_source=linkedin&utm_campaign=someone@example.com')
  render(page())
  wait(5)
  expect(reports()[0].origin).toMatchObject({ source: 'linkedin', campaign: 'other' })
  expect(JSON.stringify({ ...window.sessionStorage })).not.toContain('someone')
  expect(JSON.stringify(reports())).not.toContain('someone')
  window.history.replaceState({}, '', '/')
})

it('ignores a page that was opened and left at once', () => {
  render(page()).unmount()
  expect(fetchMock).not.toHaveBeenCalled()
})

it.each([
  ['signs in', () => setCookie('sb-project-auth-token.0=x')],
  ['switches Global Privacy Control on', () => setSignal('globalPrivacyControl', true)],
])('stops when the visitor %s part-way', (_change, arrange) => {
  const { unmount } = render(page())
  wait(5)
  expect(fetchMock).toHaveBeenCalledTimes(1)
  arrange()
  act(() => recordGuestEvent('card_select', 'fluoroview'))
  wait(60)
  unmount()
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it.each([
  ['a signed-in learner', () => setCookie('sb-project-auth-token.0=x')],
  ['a browser with Global Privacy Control', () => setSignal('globalPrivacyControl', true)],
  ['a page that is not counted', () => void (mockPathname = '/en/preference-cards/share/token')],
])('reports nothing for %s', (_visitor, arrange) => {
  arrange()
  const { unmount } = render(page())
  wait(10)
  unmount()
  expect(fetchMock).not.toHaveBeenCalled()
})
