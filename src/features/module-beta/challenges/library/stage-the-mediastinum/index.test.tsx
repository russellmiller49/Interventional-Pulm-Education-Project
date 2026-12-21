import { fireEvent, render, screen, within } from '@testing-library/react'
import { challengeBySlug } from '../../catalog'
import type { ChallengeProps } from '../../kit/types'
import Challenge from './index'
import { expertRoute, requiredStations, routeNames, stagingCases } from './logic'

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
})

function mount(variant: string) {
  const item = challengeBySlug('stage-the-mediastinum')!
  const track = jest.fn()
  const props: ChallengeProps = { item, locale: 'en', variant, track }
  return { track, ...render(<Challenge {...props} />) }
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const stationsGroup = () => screen.getByRole('group', { name: 'Stations' })
const planGroup = () => screen.getByRole('group', { name: 'Stations on your plan' })

it('runs the EUS-B patient through the board to the debrief', () => {
  const { track } = mount('right-lower-lobe')
  const stations = requiredStations('right-lower-lobe')
  for (const id of stations)
    fireEvent.click(
      within(stationsGroup()).getByRole('button', { name: new RegExp(`^Station ${id},`) }),
    )
  click('Confirm the stations')
  for (const id of stations) fireEvent.click(within(planGroup()).getByRole('button', { name: id }))
  click('Confirm the order')
  for (const id of stations)
    fireEvent.click(
      within(screen.getByRole('group', { name: `Route to ${id}` })).getByRole('button', {
        name: routeNames[expertRoute(id)],
      }),
    )
  click('Confirm the routes')
  for (const id of stations) click(`Sample ${id} by ${routeNames[expertRoute(id)]}`)
  click('Finish sampling')
  click(stagingCases['right-lower-lobe'].key)
  expect(screen.getByRole('heading', { name: /^Done in/ })).toBeTruthy()
  expect(screen.getByText('4 of 4 as an expert would do them.')).toBeTruthy()
  expect(track).toHaveBeenCalledWith('explanation')
})

it('hides the N category and access colours until the debrief, and the map takes taps', () => {
  const { container } = mount('left-upper-lobe')
  expect(screen.queryByText('N3')).toBeNull()
  expect(screen.queryByText('EUS-B')).toBeNull()
  const node = container.querySelector('[data-station="4R"]')!
  expect(node.getAttribute('role')).toBe('button')
  fireEvent.click(node)
  expect(node.getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: 'Show me the expert path' }))
  expect(screen.getByRole('heading', { name: 'The expert path' })).toBeTruthy()
  expect(container.querySelector('[data-station="4R"]')!.getAttribute('role')).toBe('img')
})
