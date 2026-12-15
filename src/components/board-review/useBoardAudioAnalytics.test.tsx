/** @jest-environment jsdom */
import { act, render } from '@testing-library/react'
import { useRef } from 'react'

import { useBoardAudioAnalytics } from './useBoardAudioAnalytics'

function Player() {
  const ref = useRef<HTMLAudioElement | null>(null)
  useBoardAudioAnalytics(ref, 'linear-ebus', true)
  return <audio ref={ref} />
}

it('ignores preload and seeking, and flushes actual playback on pause', async () => {
  const originalFetch = globalThis.fetch
  const fetchMock = jest.fn().mockResolvedValue({ ok: true })
  globalThis.fetch = fetchMock
  const now = jest.spyOn(performance, 'now')
  const uuid = jest.spyOn(crypto, 'randomUUID').mockReturnValue('eed88a84-f45c-4bc9-af7a-35a5092ecde8')
  const { container, unmount } = render(<Player />)
  try {
    const audio = container.querySelector('audio')!
    let position = 0
    let paused = true
    let seeking = false
    Object.defineProperties(audio, {
      currentTime: { get: () => position },
      duration: { get: () => 100 },
      paused: { get: () => paused },
      seeking: { get: () => seeking },
      readyState: { get: () => 4 },
    })
    const event = (type: string) => audio.dispatchEvent(new Event(type))
    event('loadedmetadata')
    expect(fetchMock).not.toHaveBeenCalled()

    await act(async () => {
      now.mockReturnValue(0)
      paused = false
      event('playing')
      now.mockReturnValue(4000)
      position = 4
      event('timeupdate')
      seeking = true
      position = 99
      event('seeking')
      seeking = false
      event('seeked')
      paused = true
      event('pause')
    })
    expect(fetchMock).toHaveBeenCalled()
    for (const [url, options] of fetchMock.mock.calls) {
      expect(url).toBe('/api/board-review-audio/playback')
      expect(JSON.parse(options.body)).toEqual({
        chapterSlug: 'linear-ebus',
        sessionId: 'eed88a84-f45c-4bc9-af7a-35a5092ecde8',
        listenedSeconds: 4,
        coveredSeconds: 4,
        durationSeconds: 100,
      })
    }
  } finally {
    unmount()
    now.mockRestore()
    uuid.mockRestore()
    globalThis.fetch = originalFetch
  }
})
