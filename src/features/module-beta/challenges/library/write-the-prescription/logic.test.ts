import {
  SETTINGS,
  SETTING_SPEC,
  TARGETS,
  VARIANT_IDS,
  expertPath,
  meets,
  missed,
  orderComplete,
  orderNote,
  orderReducer,
  orderRows,
  orderStart,
  orderTasks,
  orderTeaching,
  patientOf,
  resultsOf,
  variantOf,
  type OrderState,
  type Prescription,
  type Variant,
} from './logic'

/** Set every control, then write, through the actions the controls dispatch. */
function write(state: OrderState, change: Partial<Prescription>): OrderState {
  const set = SETTINGS.reduce((next, setting) => {
    const value = change[setting]
    return value === undefined ? next : orderReducer(next, { type: 'SET', setting, value })
  }, state)
  return orderReducer(set, { type: 'WRITE' })
}
const start = (variant: Variant) => patientOf(variant).start
const row = (state: OrderState, label: RegExp) =>
  orderRows(state).find((item) => label.test(item.label))!

describe('the prescriptions already running', () => {
  it('miss a different target in each patient', () => {
    expect(missed('case-1', start('case-1'))).toEqual(['fraction'])
    expect(missed('case-2', start('case-2'))).toEqual(['net'])
    expect(missed('case-3', start('case-3'))).toEqual(['dose', 'net'])
  })

  it('look alike: the same effluent rate', () => {
    for (const variant of VARIANT_IDS)
      expect(resultsOf(variant, start(variant)).effluent).toBe(2150)
  })

  it('look adequate while running in the patient who loses five hours', () => {
    const r = resultsOf('case-3', start('case-3'))
    expect(r.prescribedDose).toBeGreaterThan(20)
    expect(r.deliveredDose).toBeLessThan(20)
  })
})

describe('the settings pull against each other', () => {
  it('case-1 needs both more blood flow and pre-filter fluid', () => {
    expect(missed('case-1', { ...start('case-1'), bloodFlow: 180 })).toEqual(['fraction'])
    expect(missed('case-1', { ...start('case-1'), pre: 2100, post: 0 })).toEqual(['fraction'])
    expect(missed('case-1', { ...start('case-1'), bloodFlow: 180, pre: 2100, post: 0 })).toEqual([])
  })

  it('case-2: reaching the balance with removal alone breaks dose and filtration fraction', () => {
    for (const removal of [130, 140])
      expect(missed('case-2', { ...start('case-2'), removal })).toEqual(['dose', 'fraction'])
  })

  it('case-3: reaching the balance breaks the fraction, and post-filter fluid makes it worse', () => {
    const balanced = { ...start('case-3'), removal: 120 }
    expect(missed('case-3', balanced)).toEqual(['dose', 'fraction'])
    const more = { ...balanced, post: 1350 }
    expect(missed('case-3', more)).toEqual(['fraction'])
    expect(resultsOf('case-3', more).fraction).toBeGreaterThan(
      resultsOf('case-3', balanced).fraction,
    )
    // Dialysate adds dose and leaves the fraction alone.
    expect(resultsOf('case-3', { ...balanced, dialysate: 1350 }).fraction).toBeCloseTo(
      resultsOf('case-3', balanced).fraction,
      10,
    )
  })
})

describe.each(VARIANT_IDS)('%s', (variant) => {
  it('has nothing done at the start, and writing the running prescription does nothing', () => {
    const state = orderStart(variant)
    expect(orderTasks(state).some((task) => task.done)).toBe(false)
    expect(orderReducer(state, { type: 'WRITE' })).toBe(state)
  })

  it('the expert prescription meets every task and every row in one go', () => {
    const state = write(orderStart(variant), patientOf(variant).expert)
    expect(orderTasks(state).every((task) => task.done)).toBe(true)
    expect(orderComplete(state)).toBe(true)
    expect(orderRows(state).filter((item) => !item.met)).toEqual([])
    expect(orderRows(state).length).toBeLessThanOrEqual(6)
    expect(orderTeaching(variant).length).toBeLessThanOrEqual(4)
    for (const id of SETTINGS)
      expect(expertPath(variant).join(' ')).toContain(
        `${SETTING_SPEC[id].label} ${patientOf(variant).expert[id]} `,
      )
  })

  it('keeps net removal at or under 1.75 mL/kg/h in the expert prescription', () => {
    const { expert, weightKg } = patientOf(variant)
    expect(expert.removal / weightKg).toBeLessThanOrEqual(1.75)
  })

  it('freezes once a prescription meets every target', () => {
    const end = write(orderStart(variant), patientOf(variant).expert)
    expect(write(end, { removal: 0, bloodFlow: 100 })).toBe(end)
  })

  it('is not met by every control at its lowest or highest', () => {
    for (const bound of ['min', 'max'] as const) {
      const all = Object.fromEntries(SETTINGS.map((id) => [id, SETTING_SPEC[id][bound]]))
      expect(orderComplete(write(orderStart(variant), all))).toBe(false)
    }
  })
})

it('accepts a different prescription that meets the targets', () => {
  const state = write(orderStart('case-3'), {
    bloodFlow: 140,
    pre: 1000,
    post: 0,
    dialysate: 1300,
    removal: 130,
  })
  expect(orderComplete(state)).toBe(true)
})

it('names leaving the intake out of the balance', () => {
  // 700 mL over 24 hours is about 30 mL/h, with the intake forgotten.
  const first = write(orderStart('case-2'), { removal: 30 })
  expect(orderComplete(first)).toBe(false)
  expect(orderNote(first)).toMatch(/going in and out over 24 hours/)
  const end = write(first, patientOf('case-2').expert)
  expect(row(end, /Fluid balance/)).toMatchObject({ met: false })
  expect(row(end, /Fluid balance/).yours).toMatch(/^\+1,620 mL at first, then −800 mL$/)
  expect(row(end, /Prescriptions written/)).toMatchObject({ met: false, yours: '2' })
})

it('names a fix that breaks another target', () => {
  const first = write(orderStart('case-2'), { removal: 140 })
  expect(orderNote(first)).toMatch(/Delivered dose works out at 25\.7/)
  expect(orderNote(first)).toMatch(/Filtration fraction works out at 25\.8%/)
  const end = write(first, patientOf('case-2').expert)
  expect(row(end, /Delivered dose/).met).toBe(false)
  expect(row(end, /Filtration fraction/).met).toBe(false)
  expect(row(end, /Fluid balance/).met).toBe(true)
})

it('names a blood flow the catheter cannot give', () => {
  const first = write(orderStart('case-2'), { ...patientOf('case-2').expert, bloodFlow: 200 })
  expect(missed('case-2', first.draft)).toEqual(['catheter'])
  expect(orderNote(first)).toMatch(/will not give 200 mL\/min/)
})

it('keeps dialysate at zero on the set that has no dialysate line', () => {
  expect(
    orderReducer(orderStart('case-1'), { type: 'SET', setting: 'dialysate', value: 1000 }).draft
      .dialysate,
  ).toBe(0)
})

it('judges each target on its own', () => {
  const r = resultsOf('case-1', patientOf('case-1').expert)
  for (const target of TARGETS) expect(meets('case-1', target, r)).toBe(true)
  expect(variantOf('nope')).toBe('case-1')
})
