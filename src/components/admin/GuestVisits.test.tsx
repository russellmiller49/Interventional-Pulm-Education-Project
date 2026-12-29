/** @jest-environment jsdom */
import { fireEvent, render, screen, within } from '@testing-library/react'

import { supabaseAdmin } from '@/lib/supabase/admin'

import { channelName, guestName, share } from './guestReport'
import { GuestVisits } from './GuestVisits'

jest.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { rpc: jest.fn() } }))
const rpc = jest.mocked(supabaseAdmin!.rpc)

const report = {
  from: '2027-01-04',
  to: '2027-01-10',
  periods: {
    current: { visits: 40, learning: 18, median_seconds: 74 },
    previous: { visits: 25, learning: 9, median_seconds: 20 },
  },
  daily: [
    { day: '2027-01-09', visits: 12, learning: 5 },
    { day: '2027-01-10', visits: 28, learning: 13 },
  ],
  channels: [
    { name: 'linkedin', visits: 25, learning: 14 },
    { name: 'search', visits: 6, learning: 1 },
  ],
  campaigns: [],
  landings: [{ name: 'home', visits: 30, learning: 12 }],
  modules: [
    {
      name: 'rigid-bronchoscopy',
      group: 'public',
      visits: 11,
      used: 8,
      median_seconds: 312,
      finished: 3,
    },
  ],
  home: { landed: 30, chose: 21, opened: 17, learning: 12 },
  actions: { signup_select: 4, challenge_open: 9, challenge_finish: 6 },
  subjects: [],
  collection: {
    stored: 210,
    malformed: 1,
    over_limit: 2,
    last_stored_at: '2027-01-11T17:05:00Z',
    first_day: '2026-12-20',
  },
}

const answer = (activity: unknown, error: unknown = null) =>
  rpc.mockImplementation(((name: string) =>
    Promise.resolve(
      name === 'guest_activity_report' ? { data: activity, error } : { data: [], error: null },
    )) as never)

const show = async () => render(await GuestVisits())

it('shows the period, its change, and where learning started', async () => {
  answer(report)
  await show()
  const week = within(screen.getByText('Last 7 days').closest('details')!)
  expect(week.getByText('15 more than before')).toBeInTheDocument()
  expect(week.getByText('45%')).toBeInTheDocument()
  expect(week.getByRole('row', { name: 'LinkedIn 25 14 56%' })).toBeInTheDocument()
  // Six visits are too few for a share.
  expect(week.getByRole('row', { name: 'Search engine 6 1 –' })).toBeInTheDocument()
  expect(week.getByRole('row', { name: 'Opened a learning page 17 57%' })).toBeInTheDocument()
  expect(week.getByRole('row', { name: 'Rigid Bronchoscopy 11 8 3 5.2 min' })).toBeInTheDocument()
  expect(week.getByText(/210 stored in these days, 3 refused/)).toBeInTheDocument()
})

it('does not compare with days before counting began', async () => {
  answer({ ...report, collection: { ...report.collection, first_day: '2027-01-02' } })
  await show()
  expect(screen.queryByText(/than before/)).not.toBeInTheDocument()
})

it('gives every day in the chart by keyboard and in a table', async () => {
  answer(report)
  await show()
  const chart = screen.getAllByRole('img')[0]
  fireEvent.keyDown(chart, { key: 'ArrowRight' })
  expect(screen.getByRole('status')).toHaveTextContent('Jan 912Visits5Started learning')
  expect(screen.getAllByRole('row', { name: 'Jan 10 28 13', hidden: true })).not.toHaveLength(0)
})

it('tells no visits from no data', async () => {
  answer({ ...report, periods: null })
  const { unmount } = await show()
  expect(screen.getAllByText('No guest visits in these days yet.')).toHaveLength(2)
  unmount()
  answer(null, { code: 'PGRST202' })
  await show()
  expect(screen.getByRole('alert')).toHaveTextContent('has been applied')
})

it('names pages and sources in words', () => {
  expect(guestName('board-prep:airway-stents')).toBe('IP Board Prep: Airway stents')
  expect(guestName('catalog:fluoroview')).toMatch(/\(overview\)$/)
  expect(guestName('search')).toBe('Search')
  expect(channelName('search')).toBe('Search engine')
  expect(share(1, 19)).toBeNull()
})
