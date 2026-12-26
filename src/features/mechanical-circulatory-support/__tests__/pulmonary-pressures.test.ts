import { allMcsScenarios } from '../content/scenarios'
import { createInitialMcsState, mcsReducer, type McsSimulationState } from '../engine'

const settled = (state: McsSimulationState) => {
  let next = state
  for (let i = 0; i < 80; i += 1) next = mcsReducer(next, { type: 'TICK', seconds: 0.25 })
  return next.metrics
}

describe('pulmonary artery pressure on left-sided support', () => {
  // The blood a left-sided pump moves crosses the lungs first. Left out, the diastolic pressure
  // fell below the wedge pressure, which has blood running backward through the lungs.
  it.each(allMcsScenarios.map((scenario) => [scenario.id, scenario] as const))(
    '%s keeps the diastolic pressure at or above the wedge',
    (_id, scenario) => {
      const metrics = settled(createInitialMcsState('practice', scenario.device, scenario))
      expect(metrics.papDiastolicMmHg).toBeGreaterThanOrEqual(metrics.pcwpMmHg)
    },
  )

  it.each(['iabp', 'impella', 'lvad'] as const)('%s does so at its opening settings', (device) => {
    const metrics = settled(createInitialMcsState('practice', device, null))
    expect(metrics.papDiastolicMmHg).toBeGreaterThanOrEqual(metrics.pcwpMmHg)
  })
})
