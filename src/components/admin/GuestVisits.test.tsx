import { render, screen, within } from '@testing-library/react'

import { GuestVisits } from './GuestVisits'

const mockRpc = jest.fn()
jest.mock('@/lib/supabase/admin', () => ({
  supabaseAdmin: { rpc: (...args: unknown[]) => mockRpc(...args) },
}))

const row = (page: string | null, source: string | null, visits: number, used: number) => ({
  page,
  source,
  visits,
  used_visits: used,
  active_seconds: visits * 90,
})

it('reports guest visits by page and by source, busiest first', async () => {
  mockRpc.mockResolvedValue({
    data: [
      row('home', null, 5, 1),
      row('tnm-9-staging', null, 8, 6),
      row(null, 'www.linkedin.com', 7, 5),
      row(null, null, 12, 7),
    ],
    error: null,
  })
  render(await GuestVisits())

  expect(screen.getByText(/12 visits · 7 used a page · 1.5 min/)).toBeVisible()
  const pages = within(screen.getByRole('table', { name: 'Guest visits by page' }))
  expect(pages.getAllByRole('row').map((item) => item.textContent)).toEqual([
    'PageVisitsUsedAverage time',
    'tnm-9-staging861.5 min',
    'home511.5 min',
  ])
  expect(
    within(screen.getByRole('table', { name: 'Guest visits by source' })).getByText(
      'www.linkedin.com',
    ),
  ).toBeVisible()
})

it('says so when the table is missing or empty', async () => {
  mockRpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } })
  const { unmount } = render(await GuestVisits())
  expect(screen.getByText('Guest visit data is unavailable.')).toBeVisible()
  unmount()

  mockRpc.mockResolvedValue({ data: [row(null, null, 0, 0)], error: null })
  render(await GuestVisits())
  expect(screen.getByText('No guest visits recorded yet.')).toBeVisible()
})
