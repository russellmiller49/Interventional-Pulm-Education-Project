import { useEffect, useRef } from 'react'

import { type DeviceSim, type DeviceState, deviceState, WINDOW } from '../engine/device'

const HEIGHT = 128

/** The monitor: ECG above, pulse waveform below. It keeps the time of the patient. */
export function DeviceStrip({
  sim,
  down,
  onState,
}: {
  sim: DeviceSim
  down: boolean
  onState: (state: DeviceState) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const pedal = useRef(down)
  useEffect(() => {
    pedal.current = down
  }, [down])
  useEffect(() => {
    let frame = 0
    let last = performance.now()
    let told = 0
    const run = (now: number) => {
      frame = requestAnimationFrame(run)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      sim.step(dt, pedal.current)
      if (now - told > 120) {
        told = now
        onState(deviceState(sim))
      }
      const el = canvas.current
      const draw = el?.getContext('2d')
      if (!el || !draw) return
      const ratio = Math.min(2, window.devicePixelRatio || 1)
      const width = el.clientWidth
      if (el.width !== Math.round(width * ratio)) {
        el.width = Math.round(width * ratio)
        el.height = HEIGHT * ratio
      }
      draw.setTransform(ratio, 0, 0, ratio, 0, 0)
      draw.clearRect(0, 0, width, HEIGHT)
      const left = 62
      const at = (t: number) => left + ((t - (sim.t - WINDOW)) / WINDOW) * (width - left - 8)
      draw.fillStyle = '#cbd5e1'
      draw.font = '600 12px system-ui, sans-serif'
      draw.fillText('ECG', 10, 40)
      draw.fillText('Pulse', 10, 98)
      draw.lineWidth = 1.7
      draw.lineJoin = 'round'
      for (const [key, colour, base, scale] of [
        ['ecg', '#86efac', 42, 19],
        ['pulse', '#fca5a5', 116, 34],
      ] as const) {
        draw.strokeStyle = colour
        draw.beginPath()
        sim.samples.forEach((sample, i) => {
          const y = base - sample[key] * scale
          if (i) draw.lineTo(at(sample.t), y)
          else draw.moveTo(at(sample.t), y)
        })
        draw.stroke()
      }
    }
    frame = requestAnimationFrame(run)
    return () => cancelAnimationFrame(frame)
  }, [onState, sim])
  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label="Monitor with an ECG and a pulse waveform. The reading above the controls says what they show."
      className="block w-full"
      style={{ height: HEIGHT }}
    />
  )
}
