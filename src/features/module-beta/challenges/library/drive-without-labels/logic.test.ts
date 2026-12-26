/** @jest-environment node */
import type { ScopeCommand } from '@/features/bronchoscopy-foundations/components/scope/types'
import { bronchLearnerCopyErrors } from '@/features/bronchoscopy-foundations/content/learnerCopy'
import { scopeViewErrors } from '@/features/bronchoscopy-foundations/engine/scope/scopeViewErrors'
import type { ScopeRuntimeState } from '@/features/bronchoscopy-foundations/engine/scope/scopeRuntime'
import { ScopePilot } from '@/features/bronchoscopy-foundations/test-support/scopePilot'
import { teachingCase } from '@/features/bronchoscopy-foundations/test-support/teachingCase'
import meta from './meta'
import {
  allTargetsNamed,
  driveCommand,
  driveDebrief,
  driveStart,
  driveTasks,
  driveTeaching,
  driveView,
  emptyRun,
  expertSteps,
  legDetours,
  nameTip,
  patients,
  pickerGroups,
  tipAirway,
  type DriveRun,
  type DriveVariant,
} from './logic'

/** The challenge's own controls, over the module's reducer, with a learner's hands on them. */
function drive(variant: DriveVariant) {
  const scopeCase = teachingCase()
  let state: ScopeRuntimeState = driveStart(variant, scopeCase)
  let run: DriveRun = emptyRun
  let seconds = 0
  const transport = {
    view: driveView(variant),
    scopeCase,
    get state() {
      return state
    },
    send(command: ScopeCommand) {
      seconds += 1
      state = driveCommand(variant, state, command, 'pointer', scopeCase)
    },
  }
  const pilot = new ScopePilot(transport)
  return {
    pilot,
    get state() {
      return state
    },
    get run() {
      return run
    },
    name(label: Parameters<typeof nameTip>[3]) {
      const outcome = nameTip(variant, state, run, label, seconds)
      run = outcome.run
      return outcome.note
    },
  }
}

describe.each(meta.variants)('drive-without-labels: %s', (variant) => {
  const { start, targets } = patients[variant]

  it('opens where the brief puts the tip, with the names off and no task done', () => {
    expect(scopeViewErrors(driveView(variant))).toEqual([])
    const state = driveStart(variant, teachingCase())
    expect(tipAirway(state)).toBe(start.label)
    expect(state.inputs.branchLabels).toBe(false)
    expect(driveTasks(variant, emptyRun).some((task) => task.done)).toBe(false)
    // Every target can be named from the picker.
    const offered = pickerGroups(variant).flatMap((group) => group.labels)
    for (const target of targets) expect(offered).toContain(target.label)
  })

  it('is solved by the expert path, and the debrief says so', () => {
    const run = drive(variant)
    for (const target of targets) {
      run.pilot.goInto(target.label)
      expect(tipAirway(run.state)).toBe(target.label)
      expect(run.name(target.label)).toMatch(/^Yes\. This is /)
    }
    expect(driveTasks(variant, run.run).map((task) => task.done)).toEqual([true, true, true])
    expect(allTargetsNamed(variant, run.run)).toBe(true)
    targets.forEach((_, index) =>
      expect(legDetours(variant, run.state, run.run, index)).toEqual([]),
    )
    const rows = driveDebrief(variant, run.state, run.run, false)
    expect(rows).toHaveLength(4)
    expect(rows.every((row) => row.met)).toBe(true)
    // Guided travel registers no wall contact and no blind advance.
    expect(run.state.events).not.toContain('wall-contact')
    expect(run.state.events).not.toContain('advanced-blind')
  })

  it('names a target only from inside it: from its parent the name is kept as a misname', () => {
    const run = drive(variant)
    const first = targets[0].label
    const origin = teachingCase().originEdge.get(first)!
    const parentEdge = teachingCase().index.nodesById.get(
      teachingCase().index.edgesById.get(origin)!.startNodeId,
    )!.parentEdgeId!
    run.pilot.goToEdge(parentEdge)
    expect(tipAirway(run.state)).not.toBe(first)
    expect(run.name(first)).toMatch(/^Not this segment/)
    expect(driveTasks(variant, run.run)[0].done).toBe(false)
    run.pilot.goInto(first)
    run.name(first)
    expect(driveTasks(variant, run.run)[0].done).toBe(true)
    const naming = driveDebrief(variant, run.state, run.run, false).at(-1)!
    expect(naming.met).toBe(false)
    expect(naming.yours).toContain('1 name did not match')
  })

  it('writes learner copy the course’s copy gate accepts', () => {
    const copy = [
      ...patients[variant].brief,
      ...driveTasks(variant, emptyRun).flatMap((task) => [task.label, task.detail ?? '']),
      ...targets.flatMap((_, index) => expertSteps(variant, index)),
      ...driveTeaching(variant).flatMap((block) => [block.heading, block.body]),
      ...driveDebrief(variant, { events: [] }, emptyRun, false).flatMap((row) => [
        row.label,
        row.yours,
        row.expected,
      ]),
    ]
    const builderWords =
      /\b(simulat\w*|modell?ed|authored|preset|teaching model|synthetic|engine|reducer|seed|state|exam|quiz|competen\w*)\b/i
    for (const text of copy) {
      expect(bronchLearnerCopyErrors('challenge copy', text)).toEqual([])
      expect(text).not.toMatch(builderWords)
    }
  })
})

describe('the classic confusions are recorded', () => {
  it('RB6 filed under the middle lobe: the detour and the misname both stay on the record', () => {
    const run = drive('right-lower')
    // Into the anterior opening at the end of the bronchus intermedius, and on into RB5.
    run.pilot.goInto('RB5')
    expect(run.name('RB6')).toMatch(/^Not this segment/)
    // Recognised: the name of where the tip really is, which is not the target.
    expect(run.name('RB5')).toMatch(/It is not the segment you are driving to now\.$/)
    expect(driveTasks('right-lower', run.run)[0].done).toBe(false)
    run.pilot.goInto('RB6')
    run.name('RB6')
    expect(driveTasks('right-lower', run.run)[0].done).toBe(true)
    expect(legDetours('right-lower', run.state, run.run, 0)).toEqual(['RML', 'RB5'])
    const [rb6, , , naming] = driveDebrief('right-lower', run.state, run.run, false)
    expect(rb6.met).toBe(false)
    expect(rb6.yours).toContain('2 detours into the right middle lobe bronchus, RB5')
    expect(naming.met).toBe(false)
    expect(naming.yours).toContain('RB6 in RB5')
  })

  it('the lingula taken for the upper division: a detour on the way to LB3', () => {
    const run = drive('left')
    run.pilot.goInto('LB4+5')
    run.pilot.goInto('LB3')
    run.name('LB3')
    expect(legDetours('left', run.state, run.run, 0)).toEqual(['LB4+5'])
    // The next leg starts clean: LB4 is reached through the lingula, which is on its way.
    run.pilot.goInto('LB4')
    run.name('LB4')
    expect(legDetours('left', run.state, run.run, 1)).toEqual([])
    run.pilot.goInto('LB10')
    run.pilot.goInto('LB6')
    run.name('LB6')
    expect(legDetours('left', run.state, run.run, 2)).toEqual(['LB10'])
    const rows = driveDebrief('left', run.state, run.run, false)
    expect(rows.map((row) => row.met)).toEqual([false, true, false, true])
  })

  it('a later target named out of turn does not complete the current one', () => {
    const run = drive('right-upper')
    run.pilot.goInto('RB3')
    expect(run.name('RB3')).toMatch(/not the segment you are driving to now/)
    expect(driveTasks('right-upper', run.run).every((task) => !task.done)).toBe(true)
  })

  it('the revealed path leaves the naming row open and lists every step', () => {
    const rows = driveDebrief(
      'right-lower',
      driveStart('right-lower', teachingCase()),
      emptyRun,
      true,
    )
    expect(rows.every((row) => !row.met)).toBe(true)
    expect(expertSteps('right-lower', 0)).toEqual([
      'From the bronchus intermedius.',
      'The right lower lobe bronchus: Runs straight on, past the middle lobe opening.',
      'RB6: Superior segment. Leaves the posterior wall, opposite the middle lobe.',
    ])
    expect(expertSteps('right-lower', 1)[0]).toBe(
      'Withdraw to the bronchus intermedius, where the way to RB4 leaves.',
    )
  })
})
