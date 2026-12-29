import { addAudioRange, audioPlaybackDelta, resolveBoardAudioSnapshot } from './board-review-audio'

describe('Board Review Audio Companion measurements', () => {
  it('records real listening time at normal and accelerated speed', () => {
    expect(audioPlaybackDelta(0, 5, 5, 1)).toBe(5)
    expect(audioPlaybackDelta(0, 8, 4, 2)).toBe(4)
  })

  it('does not credit seeks, repeated positions or invalid values as time listened', () => {
    expect(audioPlaybackDelta(4, 120, 0.1, 1)).toBe(0)
    expect(audioPlaybackDelta(40, 2, 1, 1)).toBe(0)
    expect(audioPlaybackDelta(40, 40, 15, 1)).toBe(0)
    expect(audioPlaybackDelta(0, Infinity, 3, 1)).toBe(0)
  })

  it('counts replay coverage once and leaves skipped sections uncovered', () => {
    let ranges = addAudioRange([], 0, 20)
    ranges = addAudioRange(ranges, 10, 25)
    ranges = addAudioRange(ranges, 98, 100)
    expect(ranges).toEqual([[0, 25], [98, 100]])
    expect(addAudioRange(ranges, 25, 98)).toEqual([[0, 100]])
  })

  it('requires positive playback, a known chapter, and bounded cumulative values', () => {
    const valid = {
      chapterSlug: 'ebus', sessionId: 'eed88a84-f45c-4bc9-af7a-35a5092ecde8',
      listenedSeconds: 6, coveredSeconds: 12, durationSeconds: 120,
    }
    const known = (value: string) => value === 'ebus'
    expect(resolveBoardAudioSnapshot(valid, known)).toEqual(valid)
    for (const invalid of [
      { chapterSlug: 'unknown' }, { sessionId: 'no' }, { listenedSeconds: 0 },
      { coveredSeconds: 121 }, { listenedSeconds: 3.4 }, { durationSeconds: 99999 },
    ]) {
      expect(resolveBoardAudioSnapshot({ ...valid, ...invalid }, known)).toBeNull()
    }
  })
})
