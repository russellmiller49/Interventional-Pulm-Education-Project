import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { axe } from 'jest-axe'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

import { PleuralUltrasoundSimulator } from '../components/PleuralUltrasoundSimulator'
import { progress } from '../state/progress'

let webgl = true
jest.mock('../engine/renderer', () => {
  const actual = jest.requireActual<typeof import('../engine/renderer')>('../engine/renderer')
  return {
    ...actual,
    UltrasoundRenderer: class {
      constructor() {
        if (!webgl) throw new Error('No WebGL 2')
      }
      setAnatomy() {}
      setInterior() {}
      clearTrace() {}
      render() {}
      dispose() {}
    },
  }
})
jest.mock('next/dynamic', () => () => {
  const Scene = () => <div data-testid="patient-3d" />
  return Scene
})

const SLOW = { timeout: 6000 }

/** The picture's own clock, moved by hand so the scan advances only when a test says so. */
let clock = 0
let queue: FrameRequestCallback[] = []
const run = (seconds: number) =>
  act(() => {
    for (let t = 0; t < seconds; t += 0.05) {
      clock += 50
      const due = queue
      queue = []
      due.forEach((draw) => draw(clock))
    }
  })

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 700 })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 600 })
  HTMLCanvasElement.prototype.getContext = (() => null) as never
  globalThis.fetch = (async (url: string) => {
    const file = path.join(process.cwd(), 'public', url)
    const raw = fs.readFileSync(file)
    const bytes = file.endsWith('.bin') ? zlib.gunzipSync(raw) : raw
    return {
      ok: true,
      status: 200,
      json: async () => JSON.parse(bytes.toString('utf8')) as unknown,
      arrayBuffer: async () => new Uint8Array(bytes).buffer,
    }
  }) as never
})

beforeEach(() => {
  clock = performance.now()
  queue = []
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation((draw) => queue.push(draw))
  jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {
    queue = []
  })
  webgl = true
  window.localStorage.clear()
  progress.set({ finished: [] })
})

async function openSimulator() {
  const view = render(<PleuralUltrasoundSimulator />)
  await settled()
  return view
}
async function settled() {
  await waitFor(() => expect(screen.queryByText(/Bringing in the patient/)).toBeNull(), SLOW)
  run(0.4)
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const panel = () => within(screen.getByTestId('activity'))

describe('choosing what to do', () => {
  it('lists the lessons, the patients without their diagnoses, and free scanning', async () => {
    const { container } = await openSimulator()
    const menu = () => within(screen.getByRole('region', { name: 'Choose what to do' }))
    expect(menu().getAllByRole('listitem')).toHaveLength(6)
    press('Patients')
    expect(menu().getAllByRole('listitem')).toHaveLength(8)
    expect(menu().queryByText(/pneumothorax|hemothorax|ascites/i)).toBeNull()
    press('Free scan')
    expect(menu().getAllByRole('listitem')).toHaveLength(9)
    expect(await axe(container)).toHaveNoViolations()
  })

  it('says what is needed when the browser has no WebGL 2', async () => {
    webgl = false
    render(<PleuralUltrasoundSimulator />)
    expect(await screen.findByText(/needs WebGL 2/)).toBeInTheDocument()
  })
})

describe('the machine', () => {
  it('changes probe, freezes, and holds the probe still while frozen', async () => {
    await openSimulator()
    press('Linear')
    expect(screen.getByRole('img', { name: /linear probe, 4.5 cm deep/ })).toBeInTheDocument()
    press('Rotate counterclockwise')
    press('Freeze')
    expect(screen.getByText('FROZEN')).toBeInTheDocument()
    const tilt = () => screen.getByText('Tilt').parentElement?.textContent
    const before = tilt()
    press('Tilt one way')
    expect(tilt()).toBe(before)
    press('Unfreeze')
    press('Tilt one way')
    expect(tilt()).not.toBe(before)
    press('Level')
    expect(tilt()).toMatch(/Square$/)
  })

  it('measures and aims the M-mode line from the keyboard', async () => {
    await openSimulator()
    press('Measure')
    expect(screen.getByText('20 mm')).toBeInTheDocument()
    const end = screen.getByRole('button', { name: /^Caliper two/ })
    for (let i = 0; i < 5; i += 1) fireEvent.keyDown(end, { key: 'ArrowRight' })
    expect(screen.getByText('25 mm')).toBeInTheDocument()
    press('Measure')
    press('M-mode')
    const line = screen.getByRole('slider', { name: 'M-mode line' })
    const before = Number(line.getAttribute('aria-valuenow'))
    fireEvent.keyDown(line, { key: 'ArrowRight' })
    expect(Number(line.getAttribute('aria-valuenow'))).toBe(before + 4)
  })
})

describe('a lesson', () => {
  it('waits for the view, answers each choice, and is remembered', async () => {
    const { container } = await openSimulator()
    press(/Hold the probe and find the pleura/)
    await settled()
    expect(panel().queryByRole('button', { name: 'Continue' })).toBeNull()
    press('Show me')
    run(1.6)
    await panel().findByText(/^Head is now on the left/, {}, SLOW)
    press('Continue')
    expect(panel().getByText('Frame two ribs')).toBeInTheDocument()
    expect(panel().queryByRole('button', { name: 'Continue' })).toBeNull()
    press('Show me')
    run(1.6)
    await panel().findByText(/the bat sign/, {}, SLOW)
    press('Continue')

    // The question hides the names until it is answered.
    expect(screen.queryByRole('button', { name: 'Names' })).toBeNull()
    press('The brightest line, whatever its depth')
    expect(panel().getByText(/Brightness depends on gain/)).toBeInTheDocument()
    expect(panel().queryByRole('button', { name: 'Finish' })).toBeNull()
    press(/^The line just below the ribs/)
    expect(panel().getByText(/The ribs fix the depth/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Names' })).toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
    press('Finish')
    expect(panel().getByText('Take away')).toBeInTheDocument()
    expect(panel().getByRole('button', { name: /^Next: Lung sliding/ })).toBeInTheDocument()
    press('All lessons')
    expect(screen.getByLabelText('Finished')).toBeInTheDocument()
    expect(window.localStorage.getItem('pleural-ultrasound-simulator:finished')).toContain(
      'orientation',
    )
  }, 25_000)

  it('stops the needle at bone and settles once the tip is in fluid', async () => {
    await openSimulator()
    press(/Follow the needle in/)
    press('The upper border of the lower rib')
    press('Continue')
    const advance = (times: number) => {
      for (let i = 0; i < times; i += 1) press('Advance the needle')
    }
    expect(panel().getByText('The tip is at the skin.')).toBeInTheDocument()
    advance(45)
    expect(panel().getByText(/^Bone\./)).toBeInTheDocument()
    press('Stop here')
    expect(panel().queryByRole('button', { name: 'Finish' })).toBeNull()
    fireEvent.change(panel().getByRole('slider', { name: /^Angle/ }), { target: { value: '30' } })
    expect(panel().getByText('0 mm in')).toBeInTheDocument()
    advance(58)
    expect(panel().getByText(/^The tip is \d+ mm into the fluid/)).toBeInTheDocument()
    press('Stop here')
    expect(panel().getByText(/^Fluid returns/)).toBeInTheDocument()
    expect(panel().getByRole('button', { name: 'Finish' })).toBeInTheDocument()
  }, 25_000)
})

describe('a patient', () => {
  it('keeps names and the inside view closed until the diagnosis is given', async () => {
    await openSimulator()
    press('Patients')
    press(/Pale and tachycardic after a tap/)
    expect(screen.queryByRole('button', { name: 'Names' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Inside' })).toBeNull()
    expect(panel().queryByText(/hemothorax/i)).toBeNull()
    await settled()
    press('Show me')
    run(1.6)
    await panel().findByText(/^Two layers/, {}, SLOW)
    press('Continue')
    press(/^Give blood, reverse the apixaban/)
    press('Continue')
    press(/^The intercostal artery is often exposed/)
    press('Finish')
    expect(panel().getByText('Left hemothorax with a settled red cell layer')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Names' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Inside' })).toBeInTheDocument()
    press('All patients')
    expect(screen.getByText('Left hemothorax with a settled red cell layer')).toBeInTheDocument()
  }, 25_000)
})
