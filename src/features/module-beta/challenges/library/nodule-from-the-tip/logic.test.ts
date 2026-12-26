import { flaggedLearnerCopyTerms } from '@/features/learning-module/activity/clinicalLearningItem'
import { drillDebrief } from '@/features/peripheral-imaging/content/airwayDrill'
import {
  DRILL_ORBIT_LIMIT,
  type AirwayDrillCase,
  type DrillAnswer,
} from '@/features/peripheral-imaging/lib/airwayDrill'
import meta from './meta'
import {
  HEART_SPINE_RULE,
  ORIENTATION_TEACHING,
  PARALLAX_TEACHING,
  WITHDRAWALS,
  authoredCopy,
  canPlace,
  currentPosition,
  debriefFocus,
  finalCallOpen,
  nextPosition,
  noduleComplete,
  noduleDebrief,
  noduleStart,
  noduleTasks,
  obliqueNote,
  placeNodule,
  positionsFor,
  turnCarm,
  withdrawTo,
  withdrawalAnswer,
  type NoduleRun,
  type NoduleVariant,
} from './logic'

const variants = meta.variants as readonly NoduleVariant[]

/** The C-arm to each oblique and back, as the obliquity slider reports it. */
function lookBothWays(run: NoduleRun) {
  let next = run
  for (const angle of [-10, -20, -DRILL_ORBIT_LIMIT, 0, 15, DRILL_ORBIT_LIMIT, 0])
    next = turnCarm(next, angle)
  return next
}

function flip(answer: DrillAnswer, half: 'depth' | 'side'): DrillAnswer {
  const [depth, side] = answer.split('-')
  return half === 'depth'
    ? (`${depth === 'anterior' ? 'posterior' : 'anterior'}-${side}` as DrillAnswer)
    : (`${depth}-${side === 'medial' ? 'lateral' : 'medial'}` as DrillAnswer)
}

/** The expert path, through the same functions the challenge's controls call. */
function expertRun(variant: NoduleVariant) {
  const entries = positionsFor(variant)
  let run = noduleStart(variant)
  entries.forEach((entry, i) => {
    run = lookBothWays(run)
    const placed = placeNodule(variant, run, entry.answer)
    expect(placed.outcome).toBe('placed')
    run = placed.run
    if (i < entries.length - 1) run = nextPosition(run)
  })
  return withdrawTo(run, withdrawalAnswer(entries[entries.length - 1]))
}

describe('the position sets', () => {
  it('each hold three different answers: in front and behind, medial and lateral', () => {
    for (const variant of variants) {
      const answers = positionsFor(variant).map((entry) => entry.answer)
      expect(new Set(answers).size).toBe(3)
      const depths = new Set(answers.map((answer) => answer.split('-')[0]))
      const sides = new Set(answers.map((answer) => answer.split('-')[1]))
      expect([...depths].sort()).toEqual(['anterior', 'posterior'])
      expect([...sides].sort()).toEqual(['lateral', 'medial'])
    }
  })

  it('end on a different withdrawal each, and every one is a choice on screen', () => {
    const finals = variants.map((variant) => withdrawalAnswer(positionsFor(variant).at(-1)!))
    expect(new Set(finals).size).toBe(variants.length)
    for (const final of finals) expect(WITHDRAWALS).toContain(final)
  })

  it('use all four answers across the sets', () => {
    const all = new Set(
      variants.flatMap((variant) => positionsFor(variant).map((entry) => entry.answer)),
    )
    expect(all.size).toBe(4)
  })
})

describe.each(variants)('nodule-from-the-tip: %s', (variant) => {
  it('opens frontal, on position 1, with no task done and nothing to place yet', () => {
    const run = noduleStart(variant)
    expect(run.orbit).toBe(0)
    expect(run.index).toBe(0)
    expect(noduleTasks(run).some((task) => task.done)).toBe(false)
    expect(canPlace(run)).toBe(false)
    expect(finalCallOpen(run)).toBe(false)
  })

  it('is finished by the expert path, every task done and every debrief row met', () => {
    const run = expertRun(variant)
    expect(noduleComplete(run)).toBe(true)
    expect(noduleTasks(run).map((task) => task.done)).toEqual([true, true, true, true])
    const rows = noduleDebrief(variant, run)
    expect(rows).toHaveLength(4)
    expect(rows.every((row) => row.met)).toBe(true)
    // The debrief opens on the last position when nothing was missed.
    expect(debriefFocus(variant, run)).toBe(2)
  })

  it('says only words the site allows', () => {
    const builderWords =
      /\b(modell?ed|model target|teaching (model|CT|plane)|CT-derived|simulat\w*|authored|schematic|synthetic|engine|reducer|seed|preset|state)\b/i
    for (const run of [noduleStart(variant), expertRun(variant)])
      for (const text of authoredCopy(variant, run)) {
        expect(`${text} → ${flaggedLearnerCopyTerms(text).join(', ')}`).toBe(`${text} → `)
        expect(text).not.toMatch(builderWords)
      }
  })
})

describe('turning the C-arm', () => {
  it('holds the angle to what the room allows', () => {
    const run = noduleStart('set-a')
    expect(turnCarm(run, -75).orbit).toBe(-DRILL_ORBIT_LIMIT)
    expect(turnCarm(run, 44).orbit).toBe(DRILL_ORBIT_LIMIT)
  })

  it('one oblique is not enough: placing stays closed until the other side is seen', () => {
    let run = turnCarm(noduleStart('set-a'), -DRILL_ORBIT_LIMIT)
    expect(currentPosition(run).lao).toBe(true)
    expect(canPlace(run)).toBe(false)
    // Short of the room's limit on the other side.
    run = turnCarm(run, DRILL_ORBIT_LIMIT - 5)
    expect(canPlace(run)).toBe(false)
    const early = placeNodule('set-a', run, positionsFor('set-a')[0].answer)
    expect(early.outcome).toBe('not-yet')
    expect(currentPosition(early.run).first).toBeNull()
    expect(noduleTasks(early.run)[0].done).toBe(false)
    run = turnCarm(run, DRILL_ORBIT_LIMIT)
    expect(canPlace(run)).toBe(true)
  })

  it('says when each oblique is first reached, and nothing in between', () => {
    const start = noduleStart('set-b')
    const lao = turnCarm(start, -DRILL_ORBIT_LIMIT)
    expect(obliqueNote(currentPosition(start), currentPosition(lao))).toBe(
      'LAO 30° seen. Now turn to RAO 30°.',
    )
    const between = turnCarm(lao, 10)
    expect(obliqueNote(currentPosition(lao), currentPosition(between))).toBeNull()
    const both = turnCarm(between, DRILL_ORBIT_LIMIT)
    expect(obliqueNote(currentPosition(between), currentPosition(both))).toMatch(
      /^RAO 30° seen\. Both obliques seen/,
    )
  })

  it('starts each position frontal, with its obliques still to see', () => {
    const entry = positionsFor('set-c')[0]
    let run = lookBothWays(noduleStart('set-c'))
    run = turnCarm(run, 20)
    run = placeNodule('set-c', run, entry.answer).run
    run = nextPosition(run)
    expect(run.index).toBe(1)
    expect(run.orbit).toBe(0)
    expect(canPlace(run)).toBe(false)
  })
})

describe('a typical misread', () => {
  // The depth read backwards: the nodule taken to move with the heart when it moved with the spine.
  const variant: NoduleVariant = 'set-a'
  const entry: AirwayDrillCase = positionsFor(variant)[1]
  const misread = flip(entry.answer, 'depth')

  it('is named by its half, keeps the task open and is recorded as the first placement', () => {
    const run = lookBothWays(noduleStart(variant))
    const { run: after, outcome } = placeNodule(
      variant,
      run,
      flip(positionsFor(variant)[0].answer, 'depth'),
    )
    expect(outcome).toBe('depth')
    expect(noduleTasks(after)[0].done).toBe(false)
    expect(currentPosition(after).first).toBe(flip(positionsFor(variant)[0].answer, 'depth'))
    expect(canPlace(after)).toBe(true)
  })

  it('leaves its debrief row unmet, with the depth reading as the expert path', () => {
    const entries = positionsFor(variant)
    let run = noduleStart(variant)
    run = placeNodule(variant, lookBothWays(run), entries[0].answer).run
    run = lookBothWays(nextPosition(run))
    expect(placeNodule(variant, run, misread).outcome).toBe('depth')
    run = placeNodule(variant, run, misread).run
    run = placeNodule(variant, run, entry.answer).run
    run = lookBothWays(nextPosition(run))
    run = placeNodule(variant, run, entries[2].answer).run
    run = withdrawTo(run, withdrawalAnswer(entries[2]))
    expect(noduleTasks(run).every((task) => task.done)).toBe(true)
    const row = noduleDebrief(variant, run)[1]
    expect(row.met).toBe(false)
    expect(row.yours).toMatch(/at first: the depth differed\. Then /)
    expect(row.expected).toContain(drillDebrief(entry).depth)
    expect(row.expected).not.toContain(drillDebrief(entry).side)
    expect(debriefFocus(variant, run)).toBe(1)
  })

  it('a side read backwards is named as the side', () => {
    const run = lookBothWays(noduleStart('set-b'))
    const answer = positionsFor('set-b')[0].answer
    expect(placeNodule('set-b', run, flip(answer, 'side')).outcome).toBe('side')
    expect(placeNodule('set-b', run, flip(flip(answer, 'side'), 'depth')).outcome).toBe('both')
  })
})

describe('the final call', () => {
  it('opens only once the last position is placed, and is made once', () => {
    const variant: NoduleVariant = 'set-b'
    const entries = positionsFor(variant)
    let run = noduleStart(variant)
    expect(withdrawTo(run, 'LMB')).toBe(run)
    entries.forEach((entry, i) => {
      run = placeNodule(variant, lookBothWays(run), entry.answer).run
      if (i < 2) run = nextPosition(run)
    })
    expect(finalCallOpen(run)).toBe(true)
    const answer = withdrawalAnswer(entries[2])
    const other = WITHDRAWALS.find((choice) => choice !== answer)!
    run = withdrawTo(run, other)
    expect(noduleComplete(run)).toBe(true)
    expect(withdrawTo(run, answer).withdrawal).toBe(other)
    const row = noduleDebrief(variant, run)[3]
    expect(row.met).toBe(false)
    expect(row.expected).toBe(drillDebrief(entries[2]).next)
  })

  it('is the bronchus the course names for each last position', () => {
    expect(withdrawalAnswer(positionsFor('set-a')[2])).toBe('LB7+8')
    expect(withdrawalAnswer(positionsFor('set-b')[2])).toBe('LLL-bronchus')
    expect(withdrawalAnswer(positionsFor('set-c')[2])).toBe('LMB')
  })
})

it('teaches from the course’s own Projection section', () => {
  expect(PARALLAX_TEACHING).toMatch(/Rotating the C-arm produces parallax/)
  expect(HEART_SPINE_RULE).toBe(
    'What moves with the heart lies in front of the nodule; what moves with the spine lies behind it.',
  )
  expect(ORIENTATION_TEACHING.title).toBe('Verify orientation conventions')
})
