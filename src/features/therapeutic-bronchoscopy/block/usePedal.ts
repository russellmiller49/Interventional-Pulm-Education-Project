import { type KeyboardEvent, useEffect, useState } from 'react'

/** Press and hold, by pointer or keyboard. Letting go anywhere lifts the pedal. */
export function usePedal(onChange: (down: boolean) => void) {
  const [down, setDown] = useState(false)
  const set = (next: boolean) => {
    setDown(next)
    onChange(next)
  }
  useEffect(() => {
    if (!down) return
    const up = () => {
      setDown(false)
      onChange(false)
    }
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('blur', up)
    return () => {
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', up)
    }
  }, [down, onChange])
  const isKey = (event: KeyboardEvent) => event.key === ' ' || event.key === 'Enter'
  return {
    down,
    props: {
      onPointerDown: () => set(true),
      onKeyDown: (event: KeyboardEvent) => {
        if (!isKey(event)) return
        event.preventDefault()
        if (!event.repeat) set(true)
      },
      onKeyUp: (event: KeyboardEvent) => {
        if (isKey(event)) set(false)
      },
    },
  }
}
