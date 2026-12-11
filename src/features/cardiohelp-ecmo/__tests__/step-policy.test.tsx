import { fireEvent, render, screen } from '@testing-library/react'
import type { AnchorHTMLAttributes, ReactNode } from 'react'

import { readUnitOutcomes, stepRequiredNotice, syncStepPolicies } from '@/features/lms/step-policy'

import { FoundationStageHost } from '../components/stage/FoundationStageHost'
import {
  buildDrillStageLesson,
  resolveGuidedLesson,
} from '../components/stage/adapters/drillStageAdapter'
import { buildFoundationStageLesson } from '../components/stage/adapters/foundationStageAdapter'
import { ecmoFoundationLearningItemsFor } from '../content/foundationLearningItems'
import {
  advanceFoundationOnce,
  currentFoundationStep,
  reachFoundationStep,
} from '../test-support/foundationJourney'
import {
  awaitDoneAndAdvance,
  latestState,
  mountDrill,
  nowPrimary,
  predictionChoice,
  resetStageHarness,
} from '../test-support/learnStageHarness'

/*
 * The step policy on the two Learn hosts (owner decision 2026-11-29).
 *
 * Open is the default and is what every other suite in this folder exercises. These cases switch
 * the module to `required` the way the shell does, through the cached policy in localStorage, and
 * read the result off the rendered stage: no Skip, no answer shown before the learner's own, no
 * row that jumps ahead, and a Continue that waits for the step to be attempted, never for it to be
 * right. Both policies report the finished section to the outcomes store.
 */

jest.setTimeout(30_000)

jest.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
    href: string | { pathname: string; query?: Record<string, string> }
    children: ReactNode
  }) => (
    <a href={typeof href === 'string' ? href : href.pathname} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), refresh: jest.fn() }),
  usePathname: () => '/cardiohelp-ecmo/learn',
}))

const MODULE_ID = 'cardiohelp-ecmo'
const NOTICE = stepRequiredNotice('Test Program')

// Unit outcomes are written where the rebuilt interface is showing, or where every step is required.
beforeEach(() => document.documentElement.setAttribute('data-interface', 'next'))
afterEach(() => document.documentElement.removeAttribute('data-interface'))

beforeEach(() => {
  resetStageHarness()
  global.fetch = jest.fn().mockResolvedValue({ ok: true })
})

function requireEveryStep() {
  syncStepPolicies({ [MODULE_ID]: { policy: 'required', programName: 'Test Program' } })
}

function rows(): HTMLButtonElement[] {
  return [...document.querySelectorAll<HTMLButtonElement>('[data-step-list] button')]
}

function row(stepId: string): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>(`[data-step-id="${stepId}"] button`)
  if (!button) throw new Error(`No row for ${stepId}`)
  return button
}

function notices(): string[] {
  return [...document.querySelectorAll('[data-step-policy-notice]')].map(
    (node) => node.textContent ?? '',
  )
}

function button(name: string | RegExp): HTMLButtonElement | null {
  return screen.queryByRole<HTMLButtonElement>('button', { name })
}

/** A choice that is not the keyed one, by its label. */
function unkeyedChoice(
  sectionId: Parameters<typeof ecmoFoundationLearningItemsFor>[0],
  which: 'prediction' | 'transfer',
) {
  const item = ecmoFoundationLearningItemsFor(sectionId)[which]
  const choice = item.choices.find((candidate) => !item.correctChoiceIds.includes(candidate.id))
  if (!choice) throw new Error(`Every choice of ${item.id} is keyed`)
  return choice
}

describe('foundation sections', () => {
  const sectionId = 'why-extracorporeal-support'
  const lesson = buildFoundationStageLesson(sectionId, 'vv')
  const stepId = (index: number) => lesson.steps[index].id

  it('offers Skip, the answer and every row under the default policy', () => {
    render(<FoundationStageHost sectionId={sectionId} supportMode="vv" />)
    reachFoundationStep(sectionId, 'predict')

    expect(button('Skip')).toBeInTheDocument()
    expect(button('Show answer')).toBeInTheDocument()
    expect(rows().every((entry) => !entry.disabled)).toBe(true)
    expect(notices()).toEqual([])
    expect(document.querySelector('[data-step-state="locked"]')).toBeNull()
  })

  it('holds a question until it is attempted, and never until it is keyed', () => {
    requireEveryStep()
    render(<FoundationStageHost sectionId={sectionId} supportMode="vv" />)

    // A reading step is done once it is shown, so the next row opens; the rows past it do not.
    expect(row(stepId(1))).toBeEnabled()
    for (const index of [2, 3, 4]) {
      expect(row(stepId(index))).toBeDisabled()
      expect(row(stepId(index)).closest('li')).toHaveAttribute('data-step-state', 'locked')
    }
    fireEvent.click(row(stepId(4)))
    expect(currentFoundationStep()).toBe(stepId(0))

    reachFoundationStep(sectionId, 'predict')
    expect(button('Skip')).not.toBeInTheDocument()
    expect(button('Show answer')).not.toBeInTheDocument()
    expect(notices()).toEqual([NOTICE])
    expect(nowPrimary()).toBeDisabled()
    expect(row(stepId(3))).toBeDisabled()
    // Back is always open.
    expect(row(stepId(0))).toBeEnabled()

    const choice = unkeyedChoice(sectionId, 'prediction')
    fireEvent.click(screen.getByRole('radio', { name: choice.label }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit answer' }))

    // An answer that is not the keyed one is still an answer: the way on is open.
    expect(button('Try again')).toBeInTheDocument()
    expect(button('Skip')).not.toBeInTheDocument()
    expect(row(stepId(3))).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(currentFoundationStep()).toBe(stepId(3))
  })

  it('reports a section finished with every step done', () => {
    requireEveryStep()
    render(<FoundationStageHost sectionId={sectionId} supportMode="vv" />)

    reachFoundationStep(sectionId, 'transfer')
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})
    expect(button('Skip')).not.toBeInTheDocument()
    const choice = unkeyedChoice(sectionId, 'transfer')
    fireEvent.click(screen.getByRole('radio', { name: choice.label }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit answer' }))

    const outcome = readUnitOutcomes(MODULE_ID)[`vv:${sectionId}`]
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toEqual(expect.any(String))
    expect(Object.keys(readUnitOutcomes(MODULE_ID))).toEqual([`vv:${sectionId}`])
  })

  it('reports a section left by Skip as finished with its undone steps, per track', () => {
    render(<FoundationStageHost sectionId={sectionId} supportMode="va" />)

    fireEvent.click(rows().at(-1)!)
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }))

    // The first reading step was shown; the other four were never done.
    const outcome = readUnitOutcomes(MODULE_ID)[`va:${sectionId}`]
    expect(outcome.lastUndoneSteps).toBe(lesson.steps.length - 1)
    expect(outcome.completedAt).toBeUndefined()
    expect(readUnitOutcomes(MODULE_ID)[`vv:${sectionId}`]).toBeUndefined()
  })

  it('holds a step of bounded actions until one of them is run', () => {
    requireEveryStep()
    render(<FoundationStageHost sectionId="vv-normal-state" supportMode="vv" />)

    // The first step is read in parts, so nothing ahead opens until it is read through.
    expect(row('vv-normal-state-predict')).toBeDisabled()
    reachFoundationStep('vv-normal-state', 'act')

    expect(nowPrimary()).toHaveTextContent('Continue')
    expect(nowPrimary()).toBeDisabled()
    expect(document.querySelector('[data-now-disabled-reason]')).toHaveTextContent(NOTICE)
    expect(notices()).toEqual([])
    fireEvent.click(nowPrimary())
    expect(currentFoundationStep()).toBe('vv-normal-state-act')

    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-guided-action]')!)
    expect(nowPrimary()).toBeEnabled()
    fireEvent.click(nowPrimary())
    expect(currentFoundationStep()).toBe('vv-normal-state-observe')
  })

  it('leaves that step open under the default policy', () => {
    render(<FoundationStageHost sectionId="vv-normal-state" supportMode="vv" />)
    reachFoundationStep('vv-normal-state', 'act')

    expect(nowPrimary()).toBeEnabled()
    expect(document.querySelector('[data-now-disabled-reason]')).toBeNull()
  })

  it('asks for the story answer before the comparison that shows it', () => {
    requireEveryStep()
    const section = 'blood-flow-versus-sweep'
    render(<FoundationStageHost sectionId={section} supportMode="vv" />)
    reachFoundationStep(section, 'sweep-story')

    expect(document.querySelector('[data-comparison-run]')).toBeNull()
    expect(button('Run comparison without answering')).not.toBeInTheDocument()
    expect(button('Show answer')).not.toBeInTheDocument()
    expect(button('Skip')).not.toBeInTheDocument()
    expect(notices()).toEqual([NOTICE])
    expect(nowPrimary()).toHaveTextContent('Submit answer')
    expect(nowPrimary()).toBeDisabled()

    // The helper answers with the first listed option, whichever that is, then runs the comparison.
    advanceFoundationOnce()
    expect(document.querySelector('[data-comparison-run]')).not.toBeNull()
    expect(button('Continue')).not.toBeInTheDocument()
    advanceFoundationOnce()
    advanceFoundationOnce()
    expect(currentFoundationStep()).toBe(`${section}-speed-story`)
  })

  it('still offers the comparison without an answer under the default policy', () => {
    const section = 'blood-flow-versus-sweep'
    render(<FoundationStageHost sectionId={section} supportMode="vv" />)
    fireEvent.click(row(`${section}-sweep-story`))

    expect(button('Run comparison without answering')).toBeInTheDocument()
    expect(button('Show answer')).toBeInTheDocument()
    expect(button('Skip')).toBeInTheDocument()
  })
})

describe('guided drills', () => {
  const drillId = 'gas-source-interruption'
  const lesson = buildDrillStageLesson(resolveGuidedLesson(drillId), 'vv')
  const predictionStep = lesson.steps[lesson.predictionStepIndex]

  it('offers Skip and every row under the default policy', async () => {
    await mountDrill(drillId)

    expect(button('Skip')).toBeInTheDocument()
    expect(rows().every((entry) => !entry.disabled)).toBe(true)
    expect(notices()).toEqual([])
  })

  it('has no way past a task or a prediction that has not been attempted', async () => {
    requireEveryStep()
    await mountDrill(drillId)

    // A task on the simulator: no Skip, the policy's sentence in its place, help still offered.
    expect(button('Skip')).not.toBeInTheDocument()
    expect(notices()).toEqual([NOTICE])
    expect(button('Show answer')).toBeInTheDocument()
    expect(button(/^Next step$/)).not.toBeInTheDocument()
    for (const step of lesson.steps.slice(1)) expect(row(step.id)).toBeDisabled()
    fireEvent.click(row(predictionStep.id))
    expect(document.querySelector('[data-stage]')).toHaveAttribute('data-stage', lesson.steps[0].id)

    fireEvent.click(nowPrimary())
    fireEvent.click(screen.getByRole('button', { name: /^Next step$/ }))

    // The prediction: neither Skip nor the answer until the learner has committed one.
    expect(button('Skip')).not.toBeInTheDocument()
    expect(button('Show answer')).not.toBeInTheDocument()
    expect(notices()).toEqual([NOTICE])
    expect(nowPrimary()).toBeDisabled()
    expect(row(lesson.steps[2].id)).toBeDisabled()

    const unkeyed = predictionChoice(drillId, 'incorrect-mechanism')
    fireEvent.click(screen.getByRole('radio', { name: unkeyed.label }))
    fireEvent.click(screen.getByRole('button', { name: /Commit this prediction/ }))

    expect(button('Try again')).toBeInTheDocument()
    expect(nowPrimary()).toHaveTextContent('Continue')
    expect(nowPrimary()).toBeEnabled()
    expect(row(lesson.steps[2].id)).toBeEnabled()
    // The sentence is on screen once: now under the task list, as the reason its rows are held.
    expect(notices()).toEqual([NOTICE])
    const held = row(lesson.steps[3].id)
    expect(held).toBeDisabled()
    expect(document.getElementById(held.getAttribute('aria-describedby') ?? '')).toHaveTextContent(
      NOTICE,
    )
  })

  it('reports a drill worked through to its end with every step done', async () => {
    requireEveryStep()
    await mountDrill(drillId)

    fireEvent.click(nowPrimary())
    fireEvent.click(screen.getByRole('button', { name: /^Next step$/ }))
    const choice = predictionChoice(drillId, 'incorrect-mechanism')
    fireEvent.click(screen.getByRole('radio', { name: choice.label }))
    fireEvent.click(screen.getByRole('button', { name: /Commit this prediction/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    fireEvent.click(screen.getByRole('button', { name: /Restore verified gas source/ }))
    await awaitDoneAndAdvance()
    fireEvent.click(nowPrimary())
    fireEvent.click(screen.getByRole('button', { name: /^Next step$/ }))
    fireEvent.click(screen.getByRole('button', { name: /I have read what explains it/ }))
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})

    // The protective clamp of the air event is a simulator control and does not read the policy.
    fireEvent.click(screen.getByRole('button', { name: 'Start guided activity' }))
    const clamp = screen.getByRole('button', { name: /^Return clamp/ })
    expect(clamp).toBeEnabled()
    fireEvent.click(clamp)
    expect(latestState().circuit.returnClampClosed).toBe(true)

    const outcome = readUnitOutcomes(MODULE_ID)[`vv:${drillId}`]
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toEqual(expect.any(String))
  })

  it('reports a drill left by Skip with the steps that were not done', async () => {
    await mountDrill(drillId)

    fireEvent.click(row(lesson.steps.at(-1)!.id))
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }))

    // Nothing was performed, and no reading step was shown on the way.
    const outcome = readUnitOutcomes(MODULE_ID)[`vv:${drillId}`]
    expect(outcome.lastUndoneSteps).toBe(lesson.steps.length)
    expect(outcome.completedAt).toBeUndefined()
    expect(window.localStorage.getItem('ip-lms-unit-outcomes-v1')).not.toMatch(
      /answer|correct|choice|prediction/i,
    )
  })
})
