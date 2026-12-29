'use client'

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useLinkedCt, type CtSliceImage } from '@/components/airway-anatomy/LinkedCtWorkspace'
import type { CtPreviewAsset, Vec3 } from '@/lib/airway-anatomy/types'
import {
  orientationLabel,
  patientToSlicePixel,
  slicePixelToPatient,
} from '@/lib/bronchoscopy-core/ct'
import { makeFrame, plus, times } from '@/lib/bronchoscopy-core/frame'
import sim from '../../kit/sim.module.css'
import styles from './match-the-ct.module.css'

/**
 * The module's linked CT held on one fixed point, the crosshair, in place of the scope tip it
 * follows on the module's own page. The slices, the window and the patient directions come from
 * the module's reslicer (`useLinkedCt`); this pane draws them, takes the learner's pin, and shows
 * the tip only once the challenge is over.
 */

export type LoadedCt = { readonly asset: CtPreviewAsset; readonly volume: Int16Array }

type Plane = 'axial' | 'coronal' | 'sagittal'
const PLANES: readonly Plane[] = ['axial', 'coronal', 'sagittal']

/** Which patient axis each plane steps through, and what its two ends are called. */
const STEP: Record<Plane, { axis: 0 | 1 | 2; low: string; high: string }> = {
  axial: { axis: 2, low: 'Feet', high: 'Head' },
  coronal: { axis: 1, low: 'Front', high: 'Back' },
  sagittal: { axis: 0, low: 'Right', high: 'Left' },
}

/** Twice the size of the whole chest: both main bronchi and the marked airway stay in the picture. */
const ZOOM = 2
/** A mark is drawn on the slices this close to it. */
const NEAR_MM = 3
const PIN_STEP_MM = 1.5
const PIN_KEYS: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

const sliceOf = (ct: CtPreviewAsset, axis: 0 | 1 | 2, at: Vec3) =>
  Math.round((at[axis] - ct.originLps[axis]) / ct.spacingXyzMm[axis])

type Drawn = {
  readonly pin: Vec3 | null
  readonly marks: readonly Vec3[]
  readonly tip: Vec3 | null
  readonly crosshair: Vec3
}

function draw(canvas: HTMLCanvasElement, image: CtSliceImage, drawn: Drawn) {
  const { plane, rgba } = image
  canvas.width = plane.width
  canvas.height = plane.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.putImageData(new ImageData(new Uint8ClampedArray(rgba), plane.width, plane.height), 0, 0)

  const cross = patientToSlicePixel(plane, drawn.crosshair)
  const onSlice = Math.abs(cross.offPlaneMm) < 1
  // The lines stop short of the airway they mark, so its lumen stays visible.
  const gap = 9
  ctx.strokeStyle = onSlice ? '#67e8f9' : 'rgba(251, 191, 36, 0.55)'
  ctx.lineWidth = 1
  ctx.setLineDash(onSlice ? [] : [4, 5])
  ctx.beginPath()
  ctx.moveTo(cross.x, 0)
  ctx.lineTo(cross.x, cross.y - gap)
  ctx.moveTo(cross.x, cross.y + gap)
  ctx.lineTo(cross.x, plane.height)
  ctx.moveTo(0, cross.y)
  ctx.lineTo(cross.x - gap, cross.y)
  ctx.moveTo(cross.x + gap, cross.y)
  ctx.lineTo(plane.width, cross.y)
  ctx.stroke()
  ctx.setLineDash([])

  ctx.font = 'bold 12px system-ui'
  ctx.textAlign = 'left'
  const spot = (at: Vec3, color: string, label: string) => {
    const p = patientToSlicePixel(plane, at)
    if (Math.abs(p.offPlaneMm) > NEAR_MM) return
    ctx.strokeStyle = color
    ctx.fillStyle = color
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillText(label, p.x + 9, p.y - 6)
  }
  drawn.marks.forEach((at, i) => spot(at, '#76d69b', String(i + 1)))
  if (drawn.pin) spot(drawn.pin, '#ffbf62', 'Pin')
  if (drawn.tip) spot(drawn.tip, '#ffffff', 'Tip')

  ctx.fillStyle = '#e2e8f0'
  ctx.font = '13px system-ui'
  ctx.textAlign = 'center'
  // Outlined, so the letters stay readable over white soft tissue as well as over lung.
  ctx.strokeStyle = '#07141a'
  ctx.lineWidth = 3
  const letter = (text: string, x: number, y: number) => {
    ctx.strokeText(text, x, y)
    ctx.fillText(text, x, y)
  }
  letter(orientationLabel(times(plane.down, -1)), plane.width / 2, 16)
  letter(orientationLabel(plane.down), plane.width / 2, plane.height - 6)
  letter(orientationLabel(times(plane.right, -1)), 12, plane.height / 2 - 6)
  letter(orientationLabel(plane.right), plane.width - 12, plane.height / 2 - 6)
}

export function CtPane({
  ct,
  crosshair,
  marks,
  tip,
  onMark,
}: {
  readonly ct: LoadedCt
  readonly crosshair: Vec3
  /** The marks that lay on the tip. */
  readonly marks: readonly Vec3[]
  /** The scope tip, handed over only once the challenge is finished. */
  readonly tip: Vec3 | null
  /** Absent when there is nothing to mark. */
  readonly onMark?: (at: Vec3) => void
}) {
  const { asset, volume } = ct
  const [frame] = useState(() => makeFrame(crosshair, [0, 0, -1], [0, -1, 0]))
  const lung = asset.windowPresets.find((preset) => preset.id === 'lung') ?? asset.windowPresets[0]
  const linked = useLinkedCt(asset, volume, frame, lung.low, lung.high)
  const { setZoom, setAxis, setOffset, result, error } = linked
  const [plane, setPlane] = useState<Plane>('axial')
  const [slices, setSlices] = useState<Record<Plane, number>>(() => ({
    axial: sliceOf(asset, 2, crosshair),
    coronal: sliceOf(asset, 1, crosshair),
    sagittal: sliceOf(asset, 0, crosshair),
  }))
  const [pin, setPin] = useState<Vec3 | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  const { axis, low, high } = STEP[plane]
  const slice = slices[plane]
  const last = asset.sizeXyz[axis] - 1
  const image = result?.images.find((entry) => entry.plane.axis === plane)

  // The module's reslicer takes the plane and its distance from the crosshair. The sagittal
  // plane's normal points to the patient's right, so its distance runs the other way.
  const at = asset.originLps[axis] + slice * asset.spacingXyzMm[axis]
  const offset = (at - crosshair[axis]) * (plane === 'sagittal' ? -1 : 1)
  // The picture follows the slider by a moment. A pin placed before it arrives would sit on the
  // slice still showing, under the number of another.
  const arrived = image !== undefined && Math.abs(image.plane.center[axis] - at) < 0.01
  useEffect(() => {
    setZoom(ZOOM)
  }, [setZoom])
  useEffect(() => {
    setAxis(plane)
    setOffset(offset)
  }, [plane, offset, setAxis, setOffset])

  const step = useCallback(
    (by: number) =>
      setSlices((all) => ({
        ...all,
        [plane]: Math.max(0, Math.min(last, all[plane] + by)),
      })),
    [plane, last],
  )

  useEffect(() => {
    if (canvas.current && image) draw(canvas.current, image, { pin, marks, tip, crosshair })
  }, [image, pin, marks, tip, crosshair])

  const drawnYet = image !== undefined
  // Not passive: over the picture the wheel turns slices and the page stays where it is.
  useEffect(() => {
    const target = canvas.current
    if (!target) return
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey) return
      event.preventDefault()
      step(event.deltaY > 0 ? -1 : 1)
    }
    target.addEventListener('wheel', wheel, { passive: false })
    return () => target.removeEventListener('wheel', wheel)
  }, [step, drawnYet])

  function goTo(point: Vec3) {
    setSlices({
      axial: sliceOf(asset, 2, point),
      coronal: sliceOf(asset, 1, point),
      sagittal: sliceOf(asset, 0, point),
    })
  }

  function keys(event: KeyboardEvent) {
    if (event.altKey || event.metaKey || event.ctrlKey) return
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault()
      step(event.key === 'PageUp' ? 1 : -1)
      return
    }
    const move = PIN_KEYS[event.key]
    if (!move || !image || !arrived || !onMark) return
    event.preventDefault()
    const by = PIN_STEP_MM * (event.shiftKey ? 5 : 1)
    const from = pin ?? crosshair
    const next = plus(
      plus(from, times(image.plane.right, move[0] * by)),
      times(image.plane.down, move[1] * by),
    )
    next[axis] = at
    setPin(next)
  }

  return (
    <div className={styles.pane} data-ct-pane={plane} data-ct-slice={slice}>
      <div className={sim.row} role="group" aria-label="CT plane">
        {PLANES.map((entry) => (
          <button
            key={entry}
            type="button"
            className={sim.button}
            aria-pressed={plane === entry}
            onClick={() => setPlane(entry)}
          >
            {entry[0].toUpperCase() + entry.slice(1)}
          </button>
        ))}
        <button type="button" className={sim.button} onClick={() => goTo(crosshair)}>
          To crosshair
        </button>
      </div>
      <div className={styles.picture}>
        {image ? (
          <canvas
            ref={canvas}
            tabIndex={0}
            role="img"
            aria-label={`${plane} CT, slice ${slice}. ${onMark ? 'Click an airway to place the pin, or move it with the arrow keys. ' : ''}Page Up and Page Down change the slice.`}
            style={{ aspectRatio: image.plane.width / image.plane.height }}
            onKeyDown={keys}
            onClick={(event) => {
              if (!onMark || !arrived) return
              const box = event.currentTarget.getBoundingClientRect()
              if (!box.width || !box.height) return
              setPin(
                slicePixelToPatient(
                  image.plane,
                  ((event.clientX - box.left) / box.width) * (image.plane.width - 1),
                  ((event.clientY - box.top) / box.height) * (image.plane.height - 1),
                ),
              )
            }}
          />
        ) : (
          <p className={styles.waiting}>{error ?? 'Loading CT…'}</p>
        )}
      </div>
      <div className={styles.slider}>
        <button type="button" className={sim.button} onClick={() => step(-1)}>
          {low}
        </button>
        <input
          type="range"
          aria-label="CT slice"
          min={0}
          max={last}
          step={1}
          value={slice}
          onChange={(event) =>
            setSlices((all) => ({ ...all, [plane]: Number(event.target.value) }))
          }
        />
        <button type="button" className={sim.button} onClick={() => step(1)}>
          {high}
        </button>
      </div>
      <p className={sim.note}>
        Slice {slice}.{' '}
        {!arrived
          ? 'Drawing it now.'
          : Math.abs(at - crosshair[axis]) < 1
            ? 'The crosshair lies on this slice.'
            : 'Dashed lines: the crosshair is on another slice.'}
      </p>
      {onMark ? (
        <div className={sim.row}>
          <button
            type="button"
            className={`${sim.button} ${styles.primary}`}
            disabled={!pin}
            onClick={() => {
              if (!pin) return
              onMark(pin)
              setPin(null)
            }}
          >
            The tip is here
          </button>
          <span className={sim.note}>
            {pin
              ? 'Pin placed. Move it, or mark it as the tip.'
              : 'Click an airway to place a pin.'}
          </span>
        </div>
      ) : null}
      {tip ? (
        <div className={sim.row}>
          <button type="button" className={sim.button} onClick={() => goTo(tip)}>
            Take the CT to the tip
          </button>
        </div>
      ) : null}
    </div>
  )
}
