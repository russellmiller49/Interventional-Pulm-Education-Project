'use client'

import { useEffect, useRef } from 'react'

import { useReducedMotion } from '@/features/tracheostomy/scene/useReducedMotion'

import type { Anatomy, Port } from '../engine/anatomy'
import { portFrame } from '../engine/scope'
import { type SeptumSpec, septumHeight } from '../engine/pockets'
import { add, clamp, distance, type Vec3 } from '../engine/vec'

export interface Scan {
  /** How far open the lung lies: more fluid, less lung. */
  open: number
  /** Where the lung is stuck to the chest wall. */
  stuck?: { space: number; line: Port['line']; radius: number }[]
  /** Fibrin strands in the fluid. */
  strands?: boolean
  /** Septa that divide the fluid into pockets. */
  septa?: SeptumSpec[]
}

/** Chest wall in front of the parietal pleura, mm. */
const WALL = 24
const DEEP = 125
const RAYS = 150
const GATES = 220
const SPREAD = 0.52
/** Probe face radius, mm. */
const FACE = 46

/** Distance to the lung surface, with any stuck patch pulled up to the wall. */
function lungGap(anatomy: Anatomy, scan: Scan, p: Vec3) {
  let gap = anatomy.lung(p, scan.open)
  for (const { space, line, radius } of scan.stuck ?? []) {
    const at = anatomy.port(space, line)
    gap = Math.min(gap, distance(p, add(at.p, at.inward, radius * 0.72)) - radius)
  }
  return gap
}

export interface SiteReading {
  /** Fluid between pleura and lung straight below the probe, mm. */
  fluid: number
  /** Height of the site above the edge of the diaphragm, mm. */
  diaphragm: number
  stuck: boolean
}

/** Does a patch of stuck lung, and not the free lung, lie against the wall here? */
function inPatch(anatomy: Anatomy, scan: Scan, port: Port) {
  const p = add(port.p, port.inward, 3)
  return lungGap(anatomy, scan, p) < 0 && anatomy.lung(p, scan.open) >= 0
}

export function readSite(anatomy: Anatomy, scan: Scan, port: Port): SiteReading {
  let fluid = 0
  for (let s = 1; s < 90; s += 1) {
    const p = add(port.p, port.inward, s)
    if (lungGap(anatomy, scan, p) < 0 || anatomy.wall(p) > 0) break
    fluid = s
  }
  return {
    fluid,
    diaphragm: Math.max(0, port.diaphragm),
    stuck: fluid < 3 && inPatch(anatomy, scan, port),
  }
}

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
/** Speckle that belongs to the tissue, so it moves with it. */
function speckle(u: number, v: number) {
  const x = Math.floor(u)
  const y = Math.floor(v)
  const fx = u - x
  const fy = v - y
  const top = hash(x, y) * (1 - fx) + hash(x + 1, y) * fx
  const low = hash(x, y + 1) * (1 - fx) + hash(x + 1, y + 1) * fx
  return top * (1 - fy) + low * fy
}

function scanLine(
  anatomy: Anatomy,
  scan: Scan,
  port: Port,
  slide: number,
  ray: number,
  out: Float32Array,
) {
  const { inward, head } = portFrame(port)
  const a = (ray / (RAYS - 1) - 0.5) * 2 * SPREAD
  // Head on the left of the picture.
  const side = -Math.sin(a)
  const down = Math.cos(a)
  const row = ray * GATES
  let shadow = 1
  let inside = false
  let done: 'lung' | 'below' | null = null
  let met = 0
  for (let g = 0; g < GATES; g += 1) {
    const r = FACE + (g / GATES) * DEEP
    const across = r * side
    const depth = r * down - FACE - WALL
    const p = add(add(port.p, inward, depth), head, across)
    const mm = (g / GATES) * DEEP
    const grain = 0.55 + 0.9 * speckle(across * 1.1, depth * 2.6 + across * 0.2)
    let v = 0
    if (done === 'lung') {
      const past = mm - met
      const step = met + 4
      const echo = Math.exp(-(((past % step) - 0) ** 2) / 3) * Math.exp(-past / 55)
      v =
        0.34 * Math.exp(-past / 26) * (0.5 + speckle(across * 0.7 + slide * 6, past * 0.5)) +
        0.4 * echo
    } else if (done === 'below') {
      const past = mm - met
      v = past < 2.4 ? 0.95 : 0.36 * grain
    } else {
      const wall = anatomy.wall(p)
      if (!inside && wall < 0) inside = true
      if (!inside) {
        const rib = anatomy.ribNumber(p)
        const off = (rib - Math.round(rib)) / 0.19
        const bone = wall > 0.5 && Math.abs(off) < 1 && wall < 3 + 5.5 * Math.sqrt(1 - off * off)
        if (bone && shadow > 0.5) {
          shadow = 0.06
          v = 1
        } else {
          const layer = 0.5 + 0.5 * Math.sin(depth * 0.95 + Math.sin(across * 0.09) * 1.4)
          v = depth < -WALL + 3 ? 0.75 : (0.3 + 0.32 * layer) * grain
          if (wall < 1.2) v = 0.8
        }
      } else if (lungGap(anatomy, scan, add(p, head, slide * 0.4)) < 0) {
        done = 'lung'
        met = mm
        v = 1
      } else if (wall > 0) {
        done = 'below'
        met = mm
        v = 1
      } else {
        const web = scan.strands
          ? Math.abs(Math.sin(across * 0.13 + Math.sin(depth * 0.11) * 1.7))
          : 1
        // A septum: a bright line that waves a little as the patient breathes.
        const sheet = scan.septa?.some(
          (septum) =>
            Math.abs(
              p[1] - septumHeight(septum, p[0], p[2]) - slide * 0.35 * Math.sin(depth * 0.06),
            ) <
            0.8 + 0.7 * speckle(depth * 0.3, 4),
        )
        v = sheet
          ? 0.5 + 0.4 * speckle(depth * 0.5, across * 0.5)
          : wall > -1.3
            ? 0.9
            : web < 0.06
              ? 0.45
              : 0.035 + 0.05 * speckle(across * 0.8, depth * 0.8)
      }
    }
    out[row + g] = v * shadow * (shadow < 0.5 && v === 1 ? 20 : 1)
  }
}

/** A long-axis scan at one site, drawn from the chest itself. */
export function Ultrasound({
  anatomy,
  scan,
  port,
  className,
}: {
  anatomy: Anatomy
  scan: Scan
  port: Port
  className?: string
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const still = useReducedMotion()
  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const { width: w, height: h } = canvas
    const image = context.createImageData(w, h)
    const lines = new Float32Array(RAYS * GATES)
    const scale = (FACE * (1 - Math.cos(SPREAD)) + DEEP + 6) / h
    // Which gate each pixel shows, worked out once.
    const at = new Float32Array(w * h * 2)
    for (let y = 0; y < h; y += 1)
      for (let x = 0; x < w; x += 1) {
        const X = (x - w / 2) * scale
        const Y = y * scale + FACE * Math.cos(SPREAD) - 2
        const r = Math.hypot(X, Y)
        at[(y * w + x) * 2] = ((Math.atan2(X, Y) / SPREAD + 1) / 2) * (RAYS - 1)
        at[(y * w + x) * 2 + 1] = ((r - FACE) / DEEP) * GATES
      }
    const draw = (slide: number) => {
      for (let ray = 0; ray < RAYS; ray += 1) scanLine(anatomy, scan, port, slide, ray, lines)
      for (let i = 0; i < w * h; i += 1) {
        const ray = at[i * 2]
        const gate = at[i * 2 + 1]
        let v = 0.02
        if (ray >= 0 && ray <= RAYS - 1 && gate >= 0 && gate < GATES - 1) {
          const a = Math.min(RAYS - 2, Math.floor(ray))
          const g = Math.floor(gate)
          const f = ray - a
          const k = gate - g
          const mix = (n: number) => lines[n] * (1 - k) + lines[n + 1] * k
          v = mix(a * GATES + g) * (1 - f) + mix((a + 1) * GATES + g) * f
        }
        const c = 255 * clamp(v) ** 0.85
        image.data[i * 4] = c * 0.96
        image.data[i * 4 + 1] = c
        image.data[i * 4 + 2] = c * 1.03
        image.data[i * 4 + 3] = 255
      }
      context.putImageData(image, 0, 0)
    }
    draw(0)
    if (still) return
    let phase = 0
    const timer = setInterval(() => {
      if (document.hidden) return
      phase += 0.36
      draw(4 * Math.sin(phase))
    }, 110)
    return () => clearInterval(timer)
  }, [anatomy, port, scan, still])
  return (
    <canvas
      ref={ref}
      width={300}
      height={270}
      role="img"
      aria-label="Ultrasound picture at the chosen site, head to the left"
      className={className}
    />
  )
}

/** Sites from which the scan shows room for a trocar. */
export function goodSite({ fluid, diaphragm, stuck }: SiteReading) {
  return !stuck && fluid >= 20 && diaphragm >= 25
}
