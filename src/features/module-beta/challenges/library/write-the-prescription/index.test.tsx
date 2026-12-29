import { fireEvent, render, screen } from '@testing-library/react'
import { challengeBySlug } from '../../catalog'
import WriteThePrescription from './index'
import { SETTINGS, expertPath, patientOf, variantOf, type Prescription } from './logic'
import meta from './meta'

beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn()
})

const item = challengeBySlug('write-the-prescription')!
/** Builder and scoring words the site's copy rules refuse in learner copy. */
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i

/** Everything on screen except the module's own drawing (its hidden descriptions are the module's). */
function ownCopy(container: HTMLElement) {
  const copy = container.cloneNode(true) as HTMLElement
  for (const node of copy.querySelectorAll('section[data-presentation]')) node.remove()
  const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT)
  const words: string[] = []
  for (let node = walker.nextNode(); node; node = walker.nextNode())
    words.push(node.textContent ?? '')
  return words.join(' ')
}

const mount = (variant: string, track = jest.fn()) =>
  render(<WriteThePrescription item={item} locale="en" variant={variant} track={track} />)

function enter(container: HTMLElement, settings: Partial<Prescription>) {
  for (const id of SETTINGS) {
    const value = settings[id]
    const input = container.querySelector<HTMLInputElement>(`#prescription-${id}`)!
    if (value === undefined || input.disabled) continue
    fireEvent.change(input, { target: { value: String(value) } })
    fireEvent.blur(input)
  }
}
const writeIt = (container: HTMLElement) =>
  fireEvent.click(container.querySelector('[data-write]')!)
const value = (container: HTMLElement, target: string) =>
  container.querySelector(`[data-result="${target}"] [data-value]`)!.textContent

describe.each(meta.variants)('write-the-prescription on screen: %s', (id) => {
  const variant = variantOf(id)

  it('opens on the running prescription with nothing done and no answer given', () => {
    const { container } = mount(variant)
    expect(container.querySelectorAll('[data-task][data-done="true"]')).toHaveLength(0)
    expect(container.querySelector('[data-comparison]')).toBeNull()
    expect(container.querySelector<HTMLButtonElement>('[data-write]')!.disabled).toBe(true)
    expect(ownCopy(container)).not.toMatch(refused)
    expect(ownCopy(container)).not.toMatch(/expert would|held this one back/i)
  })

  it('the expert prescription typed into the controls reaches a debrief with every row met', () => {
    const track = jest.fn()
    const { container } = mount(variant, track)
    enter(container, patientOf(variant).expert)
    writeIt(container)
    const debrief = container.querySelector('[data-challenge-debrief]')!
    expect(debrief).not.toBeNull()
    expect(debrief.textContent).not.toMatch(/differs/)
    expect(container.querySelectorAll('[data-comparison] thead th')).toHaveLength(4)
    expect(track).toHaveBeenCalledWith('explanation')
    expect(ownCopy(container)).not.toMatch(refused)
    expect(container.querySelector('#prescription-removal')!.matches(':disabled')).toBe(true)
  })

  it('Show me the expert path gives the steps and one prescription', () => {
    const { container } = mount(variant)
    fireEvent.click(screen.getByRole('button', { name: /Show me the expert path/ }))
    for (const step of expertPath(variant)) expect(screen.getByText(step)).toBeTruthy()
    expect(container.querySelectorAll('[data-debrief-row]')).toHaveLength(0)
    expect(container.querySelectorAll('[data-comparison] thead th')).toHaveLength(3)
    expect(ownCopy(container)).not.toMatch(refused)
  })
})

it('works the numbers out as the settings change, and draws the lines in use', () => {
  const { container } = mount('case-2')
  expect(value(container, 'net')).toBe('+1,180 mL')
  fireEvent.click(screen.getByRole('button', { name: 'Raise patient fluid removal by 10 mL/h' }))
  expect(value(container, 'net')).toBe('+960 mL')
  const pre = () => container.querySelector('svg [data-path="pre-filter-replacement"]')
  expect(pre()!.getAttribute('data-active')).toBe('false')
  fireEvent.click(screen.getByRole('button', { name: 'Raise pre-filter replacement by 50 mL/h' }))
  expect(pre()!.getAttribute('data-active')).toBe('true')
})

it('says what a written prescription still misses without giving the setting', () => {
  const { container } = mount('case-2')
  enter(container, { removal: 140 })
  writeIt(container)
  const notes = [...container.querySelectorAll('[role="status"]')]
    .map((node) => node.textContent)
    .join(' ')
  expect(notes).toMatch(/Delivered dose works out at/)
  expect(notes).not.toMatch(/dialysate|pre-filter replacement/i)
  expect(ownCopy(container)).not.toMatch(refused)
  expect(container.querySelector('[data-task="net"]')!.getAttribute('data-done')).toBe('true')
  expect(container.querySelector('[data-challenge-debrief]')).toBeNull()
})

it('follows each keystroke, before the learner leaves the box', () => {
  const { container } = render(
    <WriteThePrescription item={item} locale="en" variant="case-1" track={jest.fn()} />,
  )
  const write = container.querySelector<HTMLButtonElement>('[data-write]')!
  const flow = container.querySelector<HTMLInputElement>('#prescription-bloodFlow')!
  expect(write.disabled).toBe(true)
  fireEvent.change(flow, { target: { value: '180' } })
  expect(write.disabled).toBe(false)
  // Half a number stays in the box and is not a setting.
  fireEvent.change(flow, { target: { value: '18' } })
  expect(flow.value).toBe('18')
  expect(container.textContent).toContain('180 mL/min')
})
