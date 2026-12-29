/** @jest-environment node */
import type {
  AirwayLabel,
  ScopeCommand,
} from '@/features/bronchoscopy-foundations/components/scope/types'
import { bronchLearnerCopyErrors } from '@/features/bronchoscopy-foundations/content/learnerCopy'
import { scopeViewErrors } from '@/features/bronchoscopy-foundations/engine/scope/scopeViewErrors'
import { ScopePilot } from '@/features/bronchoscopy-foundations/test-support/scopePilot'
import { teachingCase } from '@/features/bronchoscopy-foundations/test-support/teachingCase'
import { labelAncestry } from '@/features/bronchoscopy-foundations/content/airwayTree'
import meta from './meta'
import {
  HELP_OFF,
  LANDMARKS,
  NOTES,
  anteriorDeg,
  claimStart,
  drawTree,
  drive,
  expertSteps,
  fromHand,
  handState,
  isUpright,
  landmarkAt,
  landmarkIds,
  markStart,
  nameLandmark,
  nameSpots,
  openSession,
  patients,
  shownMessage,
  treeViews,
  uprightRotationDeg,
  wayOut,
  whereDebrief,
  whereTasks,
  whereTeaching,
  whereView,
  type LandmarkId,
  type WhereSession,
  type WhereVariant,
} from './logic'

const scopeCase = teachingCase()
const upright = uprightRotationDeg(scopeCase)
const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i

/** A learner's hands on the challenge's own controls. */
function begin(variant: WhereVariant) {
  let session: WhereSession = openSession(variant, scopeCase)
  const pilot = new ScopePilot({
    view: whereView(variant),
    scopeCase,
    get state() {
      return session.scope
    },
    send(command: ScopeCommand) {
      session = drive(variant, session, command, 'pointer', scopeCase)
    },
  })
  return {
    pilot,
    get session() {
      return session
    },
    get done() {
      return whereTasks(session.run).map((task) => task.done)
    },
    get rows() {
      return whereDebrief(variant, session)
    },
    get clocks() {
      return wayOut(variant, session.run, session.scope.inputs.rotationDeg, scopeCase)
    },
    turn: (deg: number) => pilot.send({ type: 'set-rotation', deg }),
    capture: () => pilot.send({ type: 'capture' }),
    name(id: LandmarkId) {
      session = nameLandmark(session, id, scopeCase)
      return session.note
    },
    mark(label: AirwayLabel) {
      session = markStart(session, label)
      return session.note
    },
    claim() {
      session = claimStart(variant, session)
      return session.note
    },
  }
}

function expert(variant: WhereVariant) {
  const run = begin(variant)
  run.pilot.withdrawTo('TR')
  run.name('main')
  run.turn(upright)
  run.capture()
  run.mark(patients[variant].start)
  run.pilot.goInto(patients[variant].start)
  run.claim()
  return run
}

const row = (run: ReturnType<typeof begin>, label: string) =>
  run.rows.find((candidate) => candidate.label === label)!

describe.each(meta.variants)('where-am-i: %s', (variant) => {
  const { start } = patients[variant]

  it('opens lost: in the starting airway, rolled, with no help on and nothing done', () => {
    expect(scopeViewErrors(whereView(variant))).toEqual([])
    const run = begin(variant)
    expect(run.session.scope.location.label).toBe(start)
    expect(run.session.scope.inputs.branchLabels).toBe(false)
    expect(isUpright(anteriorDeg(run.session.scope))).toBe(false)
    expect(landmarkAt(run.session.scope, scopeCase)).toBeNull()
    expect(handState(variant, run.session.scope).inputs.rotationDeg).toBe(0)
    expect(run.done).toEqual([false, false, false, false])
    expect(run.clocks).toEqual([])
  })

  it('is solved by the expert path, with every row met', () => {
    const run = expert(variant)
    expect(run.done).toEqual([true, true, true, true])
    expect(run.session.run.finished).toBe(true)
    expect(run.rows).toHaveLength(5)
    expect(run.rows.filter((entry) => !entry.met)).toEqual([])
    expect(run.session.scope.events).not.toContain('wall-contact')
  })

  it('cannot be finished from where it opens by pressing everything', () => {
    const run = begin(variant)
    for (const id of landmarkIds) expect(run.name(id)).toBe(NOTES.noLandmark)
    run.turn(upright)
    run.capture()
    expect(run.mark(start)).toBe(NOTES.guess)
    expect(run.claim()).toBe(NOTES.claimLandmark)
    expect(run.done).toEqual([false, false, false, false])
  })

  it('names a lucky guess on the tree in the debrief', () => {
    const run = begin(variant)
    run.mark(start)
    run.pilot.withdrawTo('TR')
    run.name('main')
    run.turn(upright)
    run.capture()
    expect(run.claim()).toBe(NOTES.claimMark)
    run.mark(start)
    run.pilot.goInto(start)
    run.claim()
    expect(run.session.run.finished).toBe(true)
    expect(row(run, 'The mark on the tree').met).toBe(false)
    expect(row(run, 'The mark on the tree').yours).toContain('lucky guess')
  })

  it('freezes once finished', () => {
    const run = expert(variant)
    const { run: record } = run.session
    run.pilot.withdrawTo('TR')
    run.turn(120)
    run.capture()
    run.name('left-main-end')
    run.mark('LB10')
    run.claim()
    expect(run.session.run).toBe(record)
    expect(run.session.scope.location.label).toBe('TR')
  })

  it('turns the rotation control without giving the roll away', () => {
    const run = begin(variant)
    run.pilot.send(fromHand(variant, { type: 'set-rotation', deg: 40 }))
    expect(handState(variant, run.session.scope).inputs.rotationDeg).toBeCloseTo(40)
    run.pilot.send(fromHand(variant, { type: 'rotate', deg: 5 }))
    expect(handState(variant, run.session.scope).inputs.rotationDeg).toBeCloseTo(45)
  })

  it('draws the starting airway in the view the expert path sends the learner to', () => {
    expect(
      drawTree(patients[variant].bestView, scopeCase).anchors[patients[variant].start],
    ).toBeDefined()
    expect(expertSteps(variant, scopeCase)).toHaveLength(5)
  })

  it('keeps the names of the way in off one another on every view', () => {
    const way = labelAncestry(patients[variant].start).filter((label) => label !== 'TR')
    for (const view of treeViews) {
      const spots = nameSpots(way, drawTree(view.id, scopeCase).anchors)
      spots.forEach((spot, i) =>
        spots.slice(i + 1).forEach((other) => {
          const apart =
            Math.abs(spot.at[1] - other.at[1]) >= 8 ||
            spot.at[0] >= other.at[0] + other.label.length * 5 ||
            other.at[0] >= spot.at[0] + spot.label.length * 5
          expect(apart).toBe(true)
        }),
      )
    }
  })

  it('writes plain learner copy', () => {
    const lost = begin(variant)
    const wrongWay = begin(variant)
    wrongWay.mark('RB1')
    wrongWay.pilot.advance()
    wrongWay.pilot.withdrawTo('TR')
    wrongWay.name('left-main-end')
    const copy = [
      patients[variant].brief,
      HELP_OFF,
      ...Object.values(NOTES),
      ...landmarkIds.map((id) => LANDMARKS[id].button),
      ...treeViews.map((view) => view.caption),
      ...expertSteps(variant, scopeCase),
      ...whereTeaching(variant).flatMap((block) => [block.heading, block.body]),
      ...whereTasks(lost.session.run).flatMap((task) => [task.label, task.detail ?? task.label]),
      ...[lost, wrongWay, expert(variant)].flatMap((run) =>
        run.rows.flatMap((entry) => [entry.label, entry.yours, entry.expected]),
      ),
    ]
    for (const line of copy) {
      expect(bronchLearnerCopyErrors('challenge copy', line)).toEqual([])
      expect(line).not.toMatch(refused)
    }
    // Neither the brief nor an answer to an action names the airway.
    for (const line of [patients[variant].brief, HELP_OFF, ...Object.values(NOTES)])
      expect(line).not.toMatch(/\b[RL]B\d|upper lobe|middle lobe|lower lobe|left main|right main/i)
  })
})

describe('the way out, read upright', () => {
  it.each([
    ['case-1', ['RMSB', 'RUL', 'RB3']],
    ['case-2', ['RMSB', 'BI', 'RML', 'RB4']],
    ['case-3', ['LMSB', 'LLL', 'LB6']],
  ] as const)('%s', (variant, airways) => {
    const run = begin(variant)
    run.pilot.withdrawTo('TR')
    run.turn(upright)
    expect(run.clocks).toHaveLength(airways.length)
    // The main bronchi sit level: the patient's right on the right, the left on the left.
    const side = run.clocks.at(-1)!
    if (variant === 'case-3') expect([8, 9, 10]).toContain(side)
    else expect([2, 3, 4]).toContain(side)
    const steps = expertSteps(variant, scopeCase)[2]
    expect(steps).toContain(`near ${side} o’clock`)
  })
})

describe('the carina that looks like the main one', () => {
  it('sits level on the rolled picture, and is not level in the standard view', () => {
    const run = begin('case-3')
    run.pilot.withdrawTo('LMSB')
    expect(landmarkAt(run.session.scope, scopeCase)).toBe('left-main-end')
    expect(run.clocks.at(-1)).toBe(3)
    run.turn(upright)
    expect(run.clocks.at(-1)).toBe(5)
  })

  it('called the main carina, it is sent back for a look behind and named in the debrief', () => {
    const run = begin('case-3')
    run.pilot.withdrawTo('LMSB')
    expect(run.name('main')).toBe(NOTES.lookBehind)
    // Trying the rest of the list from the same spot gets nowhere.
    for (const id of landmarkIds) expect(run.name(id)).toBe(NOTES.lookBehind)
    expect(run.done[0]).toBe(false)
    run.mark('RUL')
    run.pilot.withdrawTo('TR')
    expect(run.name('main')).toBe(NOTES.named)
    run.turn(upright)
    run.capture()
    run.mark('RUL')
    run.pilot.goInto('RUL')
    expect(run.claim()).toBe(NOTES.elsewhere)
    run.pilot.goInto('LB6')
    expect(run.claim()).toBe(NOTES.markElsewhere)
    run.mark('LB6')
    run.claim()
    expect(run.session.run.finished).toBe(true)
    expect(row(run, 'Naming the landmark')).toMatchObject({
      met: false,
      yours:
        'You called the end of the left main bronchus the main carina. You then named the main carina.',
    })
    expect(row(run, 'The mark on the tree').yours).toContain(
      'From the landmark you first marked the right upper lobe bronchus.',
    )
    expect(row(run, 'The way back').yours).toContain(
      'You said the right upper lobe bronchus was the start.',
    )
  })

  it('can be used as the landmark when it is named for what it is', () => {
    const run = begin('case-3')
    run.pilot.withdrawTo('LMSB')
    expect(run.name('left-main-end')).toBe(NOTES.named)
    run.turn(upright)
    run.capture()
    run.mark('LB6')
    run.pilot.goInto('LB6')
    run.claim()
    expect(run.session.run.finished).toBe(true)
    expect(run.rows.every((entry) => entry.met)).toBe(true)
  })
})

describe('other mistakes', () => {
  it('going deeper first, and capturing a rolled picture', () => {
    const run = begin('case-2')
    // On through the next fork, into one of the smaller branches.
    run.pilot.goToEdge(38)
    run.pilot.withdrawTo('TR')
    run.name('main')
    run.turn(155)
    run.capture()
    expect(run.session.note).toBe(NOTES.captureRolled)
    expect(run.done[1]).toBe(false)
    expect(row(run, 'First move').met).toBe(false)
    expect(row(run, 'First move').yours).toMatch(/mm deeper/)
    expect(row(run, 'The standard view').yours).toMatch(/still rolled by about 13\d°/)
  })

  it('sweeping the scope through upright does not set the view', () => {
    const run = begin('case-1')
    run.pilot.withdrawTo('TR')
    run.name('main')
    for (let deg = -120; deg <= 120; deg += 5) run.turn(deg)
    expect(run.done[1]).toBe(false)
  })

  it('a detour on the way back is listed', () => {
    const run = begin('case-1')
    run.pilot.withdrawTo('TR')
    run.name('main')
    run.turn(upright)
    run.capture()
    run.mark('RB3')
    run.pilot.goInto('BI')
    run.pilot.goInto('RB3')
    run.claim()
    expect(row(run, 'The way back')).toMatchObject({ met: false })
    expect(row(run, 'The way back').yours).toContain('you entered the bronchus intermedius')
  })

  it('says the airway has ended without speaking of the software', () => {
    const run = begin('case-1')
    for (let i = 0; i < 20; i += 1) run.pilot.advance()
    run.pilot.send({ type: 'set-deflection', deg: 0 })
    expect(shownMessage(run.pilot.advance().message) ?? '').not.toMatch(refused)
  })
})
