import { useEffect, useRef, useState } from 'react'

/** Clock for one animated step: 0 to 1 over `seconds`, restarted whenever `key` changes. */
export function usePlayer(key: string | number, seconds: number, still: boolean) {
  const [t, setT] = useState(still ? 1 : 0)
  const [playing, setPlaying] = useState(!still)
  const time = useRef(t)

  useEffect(() => {
    time.current = still ? 1 : 0
    setT(time.current)
    setPlaying(!still)
  }, [key, still])

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      // A frame can carry a time from just before the clock started.
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000)
      last = now
      time.current = Math.min(1, time.current + dt / seconds)
      setT(time.current)
      if (time.current < 1) frame = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [seconds, playing])

  return {
    t,
    playing,
    seek(value: number) {
      setPlaying(false)
      time.current = value
      setT(value)
    },
    toggle() {
      if (!playing && time.current >= 1) {
        time.current = 0
        setT(0)
      }
      setPlaying(!playing)
    },
  }
}

export type Player = ReturnType<typeof usePlayer>
