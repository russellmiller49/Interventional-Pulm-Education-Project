import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import type { ScopePaneProps } from '@/features/bronchoscopy-foundations/components/scope/types'
import { challengeBySlug } from '../../catalog'
import WhereAmI from './index'
import meta from './meta'

// The scope view is WebGL; it is replaced at its boundary by a stand-in that says what it was asked
// to draw. The dock, the engine and the tree are the real ones.
jest.mock('@/features/bronchoscopy-foundations/components/scope/ScopeScene', () => ({
  __esModule: true,
  default: function SceneStandIn(
    props: ScopePaneProps & { onStatus: (status: 'loading' | 'ready' | 'failed') => void },
  ) {
    const { onStatus } = props
    useEffect(() => onStatus('ready'), [onStatus])
    return (
      <div
        data-scene
        data-scene-marks={props.treeAnswer ? 'off' : 'on'}
        data-scene-names={props.referenceLabels?.on ? 'on' : 'off'}
        data-scene-choices={props.treeAnswer?.choices.length ?? 0}
      />
    )
  },
}))
jest.mock('@/features/bronchoscopy-foundations/components/stage/scopeCaseLoader', () => ({
  loadStageScopeCase: async () => {
    const { teachingCase } = jest.requireActual(
      '@/features/bronchoscopy-foundations/test-support/teachingCase',
    )
    return teachingCase()
  },
}))

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: () => ({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() }),
  })
})
afterEach(cleanup)

const item = challengeBySlug('where-am-i')!
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i

async function open(variant: string, track = jest.fn()) {
  const view = render(<WhereAmI item={item} locale="en" variant={variant} track={track} />)
  await act(async () => {})
  return { ...view, track }
}

const press = (name: string, times = 1) => {
  for (let i = 0; i < times; i += 1) fireEvent.click(screen.getByRole('button', { name }))
}
const slide = (name: 'Rotation' | 'Deflection', value: number) =>
  fireEvent.change(screen.getByRole('slider', { name }), { target: { value: String(value) } })
const mark = (airway: string) => {
  fireEvent.click(document.querySelector(`[data-tree-branch="${airway}"]`)!)
  fireEvent.click(screen.getByRole('button', { name: /Mark this airway|Move my mark here/ }))
}
const steer = (advances: number, rotation: number, deflection: number) => {
  press('Advance', advances)
  slide('Rotation', rotation)
  slide('Deflection', deflection)
  press('Advance')
}
const done = () =>
  [...document.querySelectorAll('[data-task]')].map((node) => node.getAttribute('data-done'))

describe.each(meta.variants)('where-am-i on screen: %s', (variant) => {
  it('opens with every help off and names no airway', async () => {
    const { container } = await open(variant)
    const scene = container.querySelector<HTMLElement>('[data-scene]')!
    expect(scene.dataset).toMatchObject({ sceneMarks: 'off', sceneNames: 'off', sceneChoices: '0' })
    expect(done()).toEqual(['false', 'false', 'false', 'false'])
    expect(container.textContent).not.toMatch(refused)
    expect(container.textContent).not.toMatch(/\b[RL]B\d/)
    expect(container.querySelector('output')!.textContent).toBe('0°')
    // The tree is drawn without a name or a sign of where the tip is.
    expect(container.querySelector('[data-airway-tree] text')).toBeNull()
    expect(container.querySelector('[data-where-location]')).toBeNull()
    expect(container.querySelectorAll('[data-tree-branch]').length).toBeGreaterThan(28)
  })

  it('shows the expert path at any time', async () => {
    const { container, track } = await open(variant)
    press('Show me the expert path')
    expect(container.querySelectorAll('[data-challenge-debrief] ol li')).toHaveLength(5)
    expect(track).toHaveBeenCalledWith('explanation')
    expect(container.querySelector<HTMLElement>('[data-scene]')!.dataset).toMatchObject({
      sceneMarks: 'on',
      sceneNames: 'on',
    })
    expect(container.querySelector('[data-challenge-text]')!.textContent).not.toMatch(refused)
    press('Start over')
    expect(done()).toEqual(['false', 'false', 'false', 'false'])
  })
})

/** The expert path as control settings: presses, then the hand's rotation and the lever. */
const routes = {
  'case-1': {
    out: 12,
    upright: 139,
    start: 'RB3',
    back: [
      [0, -135, 35],
      [6, -140, 40],
      [4, 75, 35],
    ],
  },
  'case-2': {
    out: 23,
    upright: -136,
    start: 'RB4',
    back: [
      [0, -50, 35],
      [6, 130, 35],
      [7, -135, 30],
      [6, -10, 25],
    ],
  },
  'case-3': {
    out: 19,
    upright: -56,
    start: 'LB6',
    back: [
      [0, -150, 35],
      [15, 95, 30],
      [2, 155, 35],
    ],
  },
} as const

it.each(meta.variants)('the real controls take %s to a debrief with every row met', async (id) => {
  const { container } = await open(id)
  const route = routes[id]
  press('Withdraw', route.out)
  press('Main carina')
  slide('Rotation', route.upright)
  press('Capture an image')
  mark(route.start)
  expect(done()).toEqual(['true', 'true', 'true', 'false'])
  expect(container.textContent).not.toMatch(/\b[RL]B\d/)
  for (const [advances, rotation, deflection] of route.back) steer(advances, rotation, deflection)
  press('This is where I started')
  expect(container.querySelectorAll('[data-debrief-row]')).toHaveLength(5)
  expect(container.querySelector('[data-challenge-debrief]')!.textContent).not.toMatch(/differs/)
  expect(container.querySelector('[data-challenge-text]')!.textContent).not.toMatch(refused)
  expect(container.querySelector('[data-where-location]')!.textContent).toContain(route.start)
})

it('answers a guess on the tree, and the carina that is not the main one', async () => {
  const { container } = await open('case-3')
  mark('LB6')
  expect(container.textContent).toContain('so it is a guess')
  press('This is where I started')
  expect(container.textContent).toContain('First withdraw to a landmark you trust')
  press('Withdraw', 4)
  press('Main carina')
  expect(container.textContent).toContain('Look at the airway behind you')
  expect(done()[0]).toBe('false')
})
