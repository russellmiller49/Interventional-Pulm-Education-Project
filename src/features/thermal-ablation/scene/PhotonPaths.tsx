import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ShaderMaterial } from 'three'

import type { Flight } from '../engine/photons'
import { relief } from './Bench'

const DRAWN = 150
/** Length of light path drawn per second, mm. */
const SPEED = 16

const material = (points: boolean) =>
  new ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColour: { value: new Color() } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: /* glsl */ `
attribute float flown;
attribute float kind;
varying float vFlown;
varying float vKind;
void main() {
  vFlown = flown;
  vKind = kind;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  ${points ? 'gl_PointSize = 7.0;' : ''}
}`,
    fragmentShader: /* glsl */ `
uniform float uTime;
uniform vec3 uColour;
varying float vFlown;
varying float vKind;
void main() {
  if (vFlown > uTime) discard;
  ${
    points
      ? 'float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; gl_FragColor = vec4(mix(uColour, vec3(1.0), 0.65), 0.9 * smoothstep(0.5, 0.2, r));'
      : 'float head = smoothstep(2.5, 0.0, uTime - vFlown); gl_FragColor = vec4(mix(uColour, vec3(1.0), 0.25 + 0.6 * head), (vKind > 0.5 ? 0.16 : 0.34) + 0.5 * head);'
  }
}`,
  })

/** Paths of photons on the cut face, drawn as they fly. */
export function PhotonPaths({
  flight,
  tint,
  tumor,
  still,
}: {
  flight: Flight
  tint: string
  tumor: number
  still: boolean
}) {
  const invalidate = useThree((state) => state.invalidate)
  const time = useRef(0)
  const made = useMemo(() => {
    const corners: number[] = []
    const flown: number[] = []
    const kind: number[] = []
    const ends: number[] = []
    const endFlown: number[] = []
    let longest = 0
    const ground = (x: number, z: number) => [x, relief(x, 0, tumor) - z, 0.05]
    flight.photons.slice(0, DRAWN).forEach(({ path, end }, n) => {
      let s = (n % 30) * 0.22
      for (let i = 1; i < path.length && s < 90; i += 1) {
        const [a, b] = [path[i - 1], path[i]]
        const length = Math.max(0.05, Math.hypot(a[0] - b[0], a[1] - b[1]))
        if (Math.abs(b[0]) < 11 && b[1] < 15) {
          corners.push(...ground(...a), ...ground(...b))
          flown.push(s, s + length)
          kind.push(end === 'returned' ? 1 : 0, end === 'returned' ? 1 : 0)
        }
        s += length
      }
      const last = path[path.length - 1]
      if (end === 'returned') {
        // Out of the tissue again.
        const lean = last[0] * 0.25 + Math.sin(n * 2.4) * 1.6
        const up = [last[0] + lean, relief(last[0], 0, tumor) + 3.2, 0.05]
        corners.push(...ground(...last), ...up)
        flown.push(s, s + 3.5)
        kind.push(1, 1)
      } else if (end === 'absorbed' && Math.abs(last[0]) < 11 && last[1] < 15) {
        ends.push(...ground(last[0], last[1]))
        endFlown.push(s)
      }
      longest = Math.max(longest, s + 4)
    })
    const build = (position: number[], ages: number[], kinds: number[]) => {
      const g = new BufferGeometry()
      g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
      g.setAttribute('flown', new BufferAttribute(new Float32Array(ages), 1))
      g.setAttribute('kind', new BufferAttribute(new Float32Array(kinds), 1))
      return g
    }
    return {
      lines: build(corners, flown, kind),
      dots: build(
        ends,
        endFlown,
        endFlown.map(() => 0),
      ),
      ray: material(false),
      dot: material(true),
      longest,
    }
  }, [flight, tumor])
  useEffect(() => {
    time.current = still ? 1e3 : 0
    invalidate()
    return () => {
      for (const part of [made.lines, made.dots, made.ray, made.dot]) part.dispose()
    }
  }, [invalidate, made, still])
  useFrame((_, delta) => {
    time.current += Math.min(delta, 0.05) * SPEED
    for (const { uniforms } of [made.ray, made.dot]) {
      uniforms.uTime.value = time.current
      uniforms.uColour.value.set(tint)
    }
    if (time.current < made.longest + 5) invalidate()
  })
  return (
    <>
      <lineSegments
        geometry={made.lines}
        material={made.ray}
        renderOrder={8}
        frustumCulled={false}
      />
      <points geometry={made.dots} material={made.dot} renderOrder={9} frustumCulled={false} />
    </>
  )
}
