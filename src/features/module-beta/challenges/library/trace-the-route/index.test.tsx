import { useEffect } from 'react'
import { act, fireEvent, render, screen } from '@testing-library/react'
import {
  divisionBearings,
  lesionShowPoint,
} from '@/features/bronchial-branch-tracing/engine/plan-session'
import { routeOption } from '@/features/bronchial-branch-tracing/engine/nav-session'
import { challengeBySlug, type Challenge } from '../../catalog'
import TraceTheRoute from './index'
import { routeCase, type RouteVariant } from './logic'
import meta from './meta'

// jsdom has no WebGL: the module's scope canvas is replaced, everything around it is real.
jest.mock('@/features/bronchial-branch-tracing/components/ScopeView', () => ({
  ScopeView: ({
    onReady,
    phase,
    openings,
  }: {
    onReady?: (ready: boolean) => void
    phase: string
    openings: { text: string; caption?: string }[]
  }) => {
    useEffect(() => onReady?.(true), [onReady])
    return (
      <div data-scope-stub={phase}>
        {openings.map((o) => `${o.text}${o.caption ?? ''}`).join(' ')}
      </div>
    )
  },
}))

beforeAll(() => {
  jest.useFakeTimers()
  Element.prototype.scrollIntoView = jest.fn()
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: query.includes('reduced-motion'),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    }),
  })
})
afterAll(() => jest.useRealTimers())

const item = challengeBySlug('trace-the-route') as Challenge
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i

const open = (variant: RouteVariant, track = jest.fn()) =>
  render(<TraceTheRoute item={item} locale="en" variant={variant} track={track} />)

/** Every slice picture asked for has arrived. */
function loadCt(container: HTMLElement) {
  for (let i = 0; i < 4; i += 1)
    container.querySelectorAll('[data-ct-viewer] image').forEach((image) => fireEvent.load(image))
}
function goTo(container: HTMLElement, slice: number) {
  fireEvent.change(screen.getByLabelText('CT slice'), { target: { value: String(slice) } })
  loadCt(container)
}
/** Lets every leg of the drive that is under way arrive. */
function settle() {
  for (let i = 0; i < 12; i += 1)
    act(() => {
      jest.advanceTimersByTime(20)
    })
}
const button = (container: HTMLElement, selector: string) =>
  container.querySelector(selector) as HTMLButtonElement
const doneCount = (container: HTMLElement) =>
  container.querySelectorAll('[data-task][data-done="true"]').length

/** Marks the airway with the viewer's own keyboard cursor, from the middle of the field. */
function markAirway(container: HTMLElement, variant: RouteVariant) {
  const { trace, target } = routeCase(variant)
  const point = lesionShowPoint(trace)
  goTo(container, point.slice)
  const ct = container.querySelector('[data-ct-image] svg') as SVGSVGElement
  const steps = (axis: 0 | 1) => Math.round(((point.pixel[axis] - target.pixel[axis]) * 100) / 190)
  const press = (n: number, less: string, more: string) => {
    for (let i = 0; i < Math.abs(n); i += 1) fireEvent.keyDown(ct, { key: n < 0 ? less : more })
  }
  press(steps(0), 'ArrowLeft', 'ArrowRight')
  press(steps(1), 'ArrowUp', 'ArrowDown')
  fireEvent.keyDown(ct, { key: 'Enter' })
}
function drawDivision(
  container: HTMLElement,
  variant: RouteVariant,
  division: number,
  onward = true,
) {
  const { trace, target } = routeCase(variant)
  const bearings = divisionBearings(trace, target, division, 0)
  bearings.forEach((bearing) =>
    fireEvent.click(button(container, `[data-route-side="${bearing.sector}"]`)),
  )
  const index = bearings.findIndex((bearing) => bearing.onRoute === onward)
  fireEvent.click(button(container, `[data-route-leads-on="${index + 1}"]`))
  fireEvent.click(button(container, '[data-route-check]'))
}

describe.each(meta.variants)('trace-the-route on screen: %s', (variant) => {
  const { target, trace, trip, forks, takeoff, takeoffSlice } = routeCase(variant)
  const bronchus = target.segment.bronchusCode

  it('opens on the CT with nothing done and the bronchus not named', () => {
    const { container } = open(variant)
    loadCt(container)
    expect(doneCount(container)).toBe(0)
    expect(container.textContent).not.toMatch(refused)
    expect(container.textContent).not.toContain(bronchus)
    expect(container.innerHTML).not.toContain('Into the nodule')
  })

  it('the expert path on the controls reaches the nodule with every row met', () => {
    const track = jest.fn()
    const { container } = open(variant, track)
    loadCt(container)
    markAirway(container, variant)
    expect(doneCount(container)).toBe(1)

    // Named before it is followed back: asked to look, not told.
    fireEvent.click(button(container, `[data-route-bronchus="${bronchus}"]`))
    expect(doneCount(container)).toBe(1)
    expect(screen.getByText(/Follow the airway back first/)).toBeTruthy()
    goTo(container, takeoffSlice)
    fireEvent.click(button(container, `[data-route-bronchus="${bronchus}"]`))
    expect(doneCount(container)).toBe(2)

    forks.forEach((_, division) => drawDivision(container, variant, division))
    expect(doneCount(container)).toBe(3)
    expect(container.textContent).not.toMatch(refused)
    fireEvent.click(screen.getByRole('button', { name: 'Drive the scope' }))
    settle()

    for (const station of trip.nav!.stations.filter((entry) => !entry.cruise)) {
      // An opening carries its number and nothing else until it is taken.
      expect(container.querySelector('[data-scope-stub]')!.textContent).toMatch(/^[\d ]+$/)
      const option = routeOption(trace, station.checkpointIndex)
      fireEvent.click(button(container, `[data-route-opening="${option + 1}"]`))
      settle()
    }
    expect(container.querySelector('[data-challenge-debrief]')).not.toBeNull()
    expect(track).toHaveBeenCalledWith('explanation')
    expect(container.querySelectorAll('[data-debrief-row]')).toHaveLength(5)
    expect(container.textContent).not.toMatch(/differs/)
    expect(container.textContent).not.toMatch(refused)
  })

  it('an opening that leads away is driven, backed out of and told in the debrief', () => {
    const { container } = open(variant)
    loadCt(container)
    markAirway(container, variant)
    goTo(container, takeoffSlice)
    fireEvent.click(button(container, `[data-route-bronchus="${bronchus}"]`))
    drawDivision(container, variant, 0, false)
    expect(screen.getByText(/Look again at which one is the airway you followed/)).toBeTruthy()
    fireEvent.click(button(container, '[data-route-leads-on]:not([aria-pressed="true"])'))
    fireEvent.click(button(container, '[data-route-check]'))
    forks.slice(1).forEach((_, i) => drawDivision(container, variant, i + 1))
    fireEvent.click(screen.getByRole('button', { name: 'Drive the scope' }))
    settle()
    const away = routeOption(trace, takeoff) === 0 ? 2 : 1
    fireEvent.click(button(container, `[data-route-opening="${away}"]`))
    settle()
    expect(doneCount(container)).toBe(3)
    expect(container.textContent).not.toMatch(refused)
    fireEvent.click(screen.getByRole('button', { name: 'Back out to the fork' }))
    settle()
    expect(button(container, `[data-route-opening="${away}"]`).disabled).toBe(true)
    for (const station of trip.nav!.stations.filter((entry) => !entry.cruise)) {
      const option = routeOption(trace, station.checkpointIndex)
      fireEvent.click(button(container, `[data-route-opening="${option + 1}"]`))
      settle()
    }
    const rows = [...container.querySelectorAll('[data-debrief-row]')].filter((row) =>
      /differs/.test(row.textContent ?? ''),
    )
    expect(rows.map((row) => row.getAttribute('data-debrief-row'))).toEqual([
      'The map',
      'Into the segmental bronchus',
    ])
  })

  it('shows the expert path from the start, and Start over begins again', () => {
    const { container } = open(variant)
    fireEvent.click(screen.getByRole('button', { name: /Show me the expert path/ }))
    expect(screen.getByRole('heading', { name: 'The expert path' })).toBeTruthy()
    expect(container.querySelector('[data-challenge-text]')!.textContent).toContain(
      `Name ${bronchus}.`,
    )
    expect(container.textContent).not.toMatch(refused)
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }))
    expect(doneCount(container)).toBe(0)
  })

  it('asks again for the CT pictures that loaded before the panel was on the page', () => {
    const asked = jest.spyOn(Element.prototype, 'setAttribute')
    const { container } = open(variant)
    const waiting = [...container.querySelectorAll('image')]
    expect(waiting.length).toBeGreaterThan(1)
    waiting.forEach((image) => {
      const times = asked.mock.calls.filter(
        ([name], call) => name === 'href' && asked.mock.contexts[call] === image,
      )
      expect(times).toHaveLength(2)
    })
    asked.mockRestore()
  })

  it('writes nothing to the learner’s progress in the module', () => {
    const write = jest.spyOn(Storage.prototype, 'setItem')
    const { container } = open(variant)
    loadCt(container)
    markAirway(container, variant)
    fireEvent.click(screen.getByRole('button', { name: /Show me the expert path/ }))
    settle()
    expect(write).not.toHaveBeenCalled()
    write.mockRestore()
  })
})
