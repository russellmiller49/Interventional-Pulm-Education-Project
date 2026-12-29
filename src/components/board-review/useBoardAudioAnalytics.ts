'use client'

import { useEffect, type RefObject } from 'react'

import { addAudioRange, audioPlaybackDelta, MAX_AUDIO_SECONDS, type AudioRange } from '@/lib/board-review-audio'

/** One cumulative session per open player. No telemetry for metadata loads. */
export function useBoardAudioAnalytics(
  ref: RefObject<HTMLAudioElement | null>, chapterSlug: string, enabled: boolean,
) {
  useEffect(() => {
    const audio = ref.current
    if (!enabled || !audio || typeof crypto.randomUUID !== 'function') return

    const sessionId = crypto.randomUUID()
    let anchor: { media: number; wall: number } | null = null
    let listened = 0
    let ranges: AudioRange[] = []
    let active = false
    let lastSent = 0
    let lastCoverageSent = 0
    let sending = false

    function sample() {
      if (!audio) return
      const next = { media: audio.currentTime, wall: performance.now() }
      if (active && anchor && !audio.seeking) {
        const seconds = audioPlaybackDelta(
          anchor.media, next.media, (next.wall - anchor.wall) / 1000, audio.playbackRate,
        )
        if (seconds > 0) {
          listened += seconds
          ranges = addAudioRange(ranges, anchor.media, next.media)
        }
      }
      anchor = active ? next : null
    }

    function flush(final = false) {
      if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0 ||
          audio.duration > MAX_AUDIO_SECONDS) return
      const listenedSeconds = Math.min(MAX_AUDIO_SECONDS, Math.floor(listened))
      const durationSeconds = Math.ceil(audio.duration)
      const coveredSeconds = Math.min(durationSeconds, Math.floor(
        ranges.reduce((total, [start, end]) => total + end - start, 0),
      ))
      if (!coveredSeconds || !listenedSeconds || (listenedSeconds <= lastSent && coveredSeconds <= lastCoverageSent) || (sending && !final)) return
      sending = true
      void fetch('/api/board-review-audio/playback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ chapterSlug, sessionId, listenedSeconds, coveredSeconds, durationSeconds }),
      }).then((response) => {
        if (response.ok) {
          lastSent = Math.max(lastSent, listenedSeconds)
          lastCoverageSent = Math.max(lastCoverageSent, coveredSeconds)
        }
      }).catch(() => { /* Best-effort analytics must not affect playback. */ })
        .finally(() => { sending = false })
    }

    function resume() {
      if (!audio || active || audio.paused || audio.seeking) return
      active = true
      anchor = { media: audio.currentTime, wall: performance.now() }
    }
    function stop() {
      sample()
      active = false
      anchor = null
      flush(true)
    }
    function seek() {
      // currentTime may already be at the destination. Never count the jump.
      active = false
      anchor = null
      flush()
    }
    function afterSeek() {
      if (audio && audio.readyState >= 3) resume()
    }
    function changeRate() {
      anchor = active && audio ? { media: audio.currentTime, wall: performance.now() } : null
    }
    function heartbeat() {
      sample()
      flush()
    }
    const listeners = [
      ['playing', resume], ['timeupdate', sample], ['pause', stop], ['waiting', stop],
      ['ended', stop], ['error', stop], ['seeking', seek], ['seeked', afterSeek],
      ['ratechange', changeRate],
    ] as const
    for (const [event, listener] of listeners) audio.addEventListener(event, listener)
    window.addEventListener('pagehide', stop)
    window.addEventListener('pageshow', afterSeek)
    const timer = window.setInterval(heartbeat, 15_000)
    return () => {
      stop()
      window.clearInterval(timer)
      window.removeEventListener('pagehide', stop)
      window.removeEventListener('pageshow', afterSeek)
      for (const [event, listener] of listeners) audio.removeEventListener(event, listener)
    }
  }, [ref, chapterSlug, enabled])
}
