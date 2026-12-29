import { act, renderHook } from '@testing-library/react'

import { usePlayer } from '../stage/usePlayer'

describe('usePlayer', () => {
  it('never runs backwards when the first frame is older than the clock', () => {
    let frame: FrameRequestCallback = () => undefined
    jest.spyOn(performance, 'now').mockReturnValue(1000)
    jest.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frame = callback
      return 1
    })
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined)
    const { result } = renderHook(() => usePlayer('step', 2, false))
    act(() => frame(992))
    expect(result.current.t).toBe(0)
    act(() => frame(1032))
    expect(result.current.t).toBeCloseTo(0.02)
    jest.restoreAllMocks()
  })
})
