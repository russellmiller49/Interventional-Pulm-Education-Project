/** @jest-environment jsdom */
import { act, fireEvent, render } from '@testing-library/react'

import { GUEST_VISIT_ENDPOINT, GUEST_VISIT_STORAGE_KEY } from '@/lib/guest-visits'

import { GuestVisitTracker } from './GuestVisitTracker'

let mockPathname = '/en/tnm-9-staging'
jest.mock('next/navigation', () => ({ usePathname: () => mockPathname }))

const VISIT_ID = 'eed88a84-f45c-4bc9-af7a-35a5092ecde8'
const fetchMock = jest.fn()
const reports = () => fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body))

function renderPage() {
  return render(
    <main id="main-content">
      <button type="button">Next</button>
      <GuestVisitTracker />
    </main>,
  )
}

function setCookie(value: string) {
  document.cookie = value
}

beforeEach(() => {
  jest.useFakeTimers()
  mockPathname = '/en/tnm-9-staging'
  fetchMock.mockReset().mockResolvedValue({ ok: true })
  global.fetch = fetchMock
  Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: undefined })
  Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: undefined })
  // Every page in these tests is a new tab except where a visit is already stored.
  window.sessionStorage.setItem(GUEST_VISIT_STORAGE_KEY, JSON.stringify({ id: VISIT_ID }))
})

afterEach(() => {
  setCookie('sb-project-auth-token.0=; expires=Thu, 01 Jan 1970 00:00:00 GMT')
  window.sessionStorage.clear()
  jest.useRealTimers()
})

it('reports a page once it has been read for a few seconds, and again with the total', () => {
  const { getByRole, unmount } = renderPage()
  expect(fetchMock).not.toHaveBeenCalled()

  act(() => void jest.advanceTimersByTime(5_000))
  expect(fetchMock.mock.calls[0][0]).toBe(GUEST_VISIT_ENDPOINT)
  expect(reports()).toEqual([
    { activeSeconds: 5, interacted: false, path: '/en/tnm-9-staging', visitId: VISIT_ID },
  ])

  fireEvent.pointerDown(getByRole('button'))
  act(() => void jest.advanceTimersByTime(20_000))
  unmount()
  expect(reports().at(-1)).toMatchObject({ activeSeconds: 25, interacted: true, visitId: VISIT_ID })
})

it('keeps one visit across pages', () => {
  const { rerender } = renderPage()
  act(() => void jest.advanceTimersByTime(6_000))
  mockPathname = '/en/fluoroview'
  rerender(
    <main id="main-content">
      <button type="button">Next</button>
      <GuestVisitTracker />
    </main>,
  )
  act(() => void jest.advanceTimersByTime(6_000))

  const sent = reports()
  expect(new Set(sent.map((report) => report.visitId))).toEqual(new Set([VISIT_ID]))
  expect(sent.at(-1)).toMatchObject({ path: '/en/fluoroview', activeSeconds: 5 })
})

it('ignores a page that was opened and left at once', () => {
  renderPage().unmount()
  expect(fetchMock).not.toHaveBeenCalled()
})

it.each([
  ['a signed-in learner', () => setCookie('sb-project-auth-token.0=x')],
  [
    'a browser with Global Privacy Control',
    () =>
      Object.defineProperty(navigator, 'globalPrivacyControl', { configurable: true, value: true }),
  ],
  ['a page that is not open to guests', () => void (mockPathname = '/en/dashboard')],
])('reports nothing for %s', (_visitor, arrange) => {
  arrange()
  const { unmount } = renderPage()
  act(() => void jest.advanceTimersByTime(10_000))
  unmount()
  expect(fetchMock).not.toHaveBeenCalled()
})
