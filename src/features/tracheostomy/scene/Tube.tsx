import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type ReactNode } from 'react'
import { DoubleSide, MathUtils, Vector2, type Group, type Mesh } from 'three'

import {
  tracheostomyPartColors,
  type TracheostomyPartId,
  type TracheostomySetupMode,
} from '../content/modelParts'
import {
  axisHeight,
  cuffCenter,
  cuffGeometry,
  end,
  hub,
  neckPlate,
  pilotLine,
  shaftRadius,
  sleeve,
  tip,
} from './geometry'

export interface TubeProps {
  inflated: boolean
  reducedMotion: boolean
  cut?: boolean
  exploded?: boolean
  setupMode?: TracheostomySetupMode
  selected?: TracheostomyPartId
  onSelect?: (part: TracheostomyPartId) => void
}

function Sleeve({
  start,
  stop,
  inner,
  outer,
  cut,
  children,
}: {
  start: number
  stop: number
  inner: number
  outer: number
  cut: boolean
  children: ReactNode
}) {
  const geometry = useMemo(
    () => sleeve(start, stop, inner, outer, cut),
    [start, stop, inner, outer, cut],
  )
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      {children}
    </mesh>
  )
}

function Cuff({ inflated, reducedMotion, cut = false, selected }: TubeProps) {
  const mesh = useRef<Mesh>(null)
  const geometry = useMemo(() => cuffGeometry(cut), [cut])
  const progress = useRef(Number(inflated))
  const dim = selected && selected !== 'whole' && selected !== 'cuff'
  useFrame(({ invalidate }, delta) => {
    if (!mesh.current?.morphTargetInfluences) return
    const target = Number(inflated)
    // In the airflow view the route and its cuff state must switch together.
    progress.current =
      reducedMotion || cut || Math.abs(target - progress.current) < 0.001
        ? target
        : MathUtils.damp(progress.current, target, 6.5, Math.min(delta, 0.05))
    mesh.current.morphTargetInfluences[0] = progress.current
    if (progress.current !== target) invalidate()
  })
  return (
    <group>
      <mesh ref={mesh} args={[geometry]} renderOrder={2} receiveShadow>
        <meshPhysicalMaterial
          color={dim ? '#94b7c4' : '#36dacc'}
          roughness={0.23}
          clearcoat={0.8}
          clearcoatRoughness={0.16}
          specularIntensity={0.85}
          side={DoubleSide}
          emissive="#11988c"
          emissiveIntensity={selected === 'cuff' ? 0.4 : 0.055}
          transparent
          opacity={dim ? 0.18 : cut ? 0.88 : 0.61}
          depthWrite={false}
        />
      </mesh>
      {[-1, 1].map((sign) => (
        <mesh
          key={sign}
          position={[0, cuffCenter + sign * 0.485, 0]}
          rotation={[Math.PI / 2, 0, Math.PI / 2]}
        >
          <torusGeometry args={[0.271, 0.016, 10, 64, cut ? Math.PI : Math.PI * 2]} />
          <meshStandardMaterial color="#52cfc3" roughness={0.27} />
        </mesh>
      ))}
    </group>
  )
}

function Removable({
  installed,
  exploded,
  side,
  reducedMotion,
  children,
}: {
  installed: boolean
  exploded: boolean
  side: number
  reducedMotion: boolean
  children: ReactNode
}) {
  const group = useRef<Group>(null)
  const progress = useRef(exploded || !installed ? 1 : 0)
  useFrame(({ invalidate }, dt) => {
    if (!group.current) return
    const target = exploded || !installed ? 1 : 0
    const t = (progress.current =
      reducedMotion || Math.abs(progress.current - target) < 0.001
        ? target
        : MathUtils.damp(progress.current, target, 4.4, Math.min(dt, 0.05)))
    // In this exploded illustration only the installed piece lifts away.
    // The alternative is presented separately, never nested inside it.
    const spread = MathUtils.smoothstep(t, 0.08, 0.96)
    group.current.position.set(
      side * 1.82 * spread,
      side * 0.51 * spread,
      0.75 * Math.sin(Math.PI * t) - side * 1.52 * spread,
    )
    group.current.rotation.y = 0.31 * spread
    if (t !== target) invalidate()
  })
  return (
    <group ref={group} visible={installed || exploded}>
      {children}
    </group>
  )
}

function Pilot({ inflated, reducedMotion, dim }: TubeProps & { dim: boolean }) {
  const balloon = useRef<Mesh>(null)
  const line = useMemo(() => pilotLine(), [])
  const profile = useMemo(
    () =>
      [
        [0.048, -0.33],
        [0.06, -0.3],
        [0.115, -0.26],
        [0.15, -0.2],
        [0.17, -0.13],
        [0.175, 0],
        [0.17, 0.13],
        [0.15, 0.2],
        [0.115, 0.26],
        [0.063, 0.3],
        [0.042, 0.33],
      ].map(([r, y]) => new Vector2(r, y)),
    [],
  )
  useFrame(({ invalidate }, dt) => {
    if (!balloon.current) return
    const target = inflated ? 1 : 0.46
    const current = balloon.current.scale.x
    const radius =
      reducedMotion || Math.abs(current - target) < 0.001
        ? target
        : MathUtils.damp(current, target, 7, Math.min(dt, 0.05))
    balloon.current.scale.set(radius, 1, radius)
    if (radius !== target) invalidate()
  })
  const color = dim ? '#7192a6' : '#188acf'
  return (
    <group>
      <mesh castShadow>
        <tubeGeometry args={[line, 116, 0.024, 12, false]} />
        <meshPhysicalMaterial color={color} roughness={0.21} clearcoat={0.5} />
      </mesh>
      <group position={[2.24, -1.01, 0.74]} rotation={[0.32, 0, -0.08]}>
        <mesh ref={balloon} position={[0, -0.32, 0]} castShadow>
          <latheGeometry args={[profile, 48]} />
          <meshPhysicalMaterial
            color={color}
            roughness={0.23}
            clearcoat={0.85}
            clearcoatRoughness={0.15}
          />
        </mesh>
        <mesh position={[0, -0.76, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.09, 0.26, 40]} />
          <meshPhysicalMaterial color="#e2eef9" roughness={0.29} />
        </mesh>
        {[-0.68, -0.81, -0.86].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation-x={Math.PI / 2}>
            <torusGeometry args={[0.085, 0.012, 8, 36]} />
            <meshStandardMaterial color="#96b3c4" />
          </mesh>
        ))}
        <mesh position={[0, -0.93, 0]}>
          <cylinderGeometry args={[0.063, 0.055, 0.09, 32]} />
          <meshStandardMaterial color="#1a4162" />
        </mesh>
      </group>
    </group>
  )
}

export function Tube(props: TubeProps) {
  const {
    cut = false,
    selected = 'whole',
    setupMode = 'in-use',
    onSelect,
    reducedMotion,
    exploded = false,
  } = props
  const flange = useMemo(() => neckPlate(), [])
  const muted = (id: TracheostomyPartId) => selected !== 'whole' && selected !== id
  const material = (id: TracheostomyPartId, color: string, opacity = 1) => {
    const alpha = muted(id) ? Math.min(opacity, 0.21) : opacity
    return (
      <meshPhysicalMaterial
        color={muted(id) ? '#6192b2' : color}
        side={DoubleSide}
        metalness={0.04}
        roughness={0.29}
        clearcoat={0.5}
        clearcoatRoughness={0.2}
        emissive={tracheostomyPartColors[id]}
        emissiveIntensity={selected === id ? 0.19 : 0}
        transparent={alpha < 1}
        opacity={alpha}
        depthWrite={alpha === 1}
      />
    )
  }
  const part = (id: TracheostomyPartId, children: ReactNode) => (
    <group
      name={id}
      onClick={
        onSelect &&
        ((event) => {
          if (event.delta > 4) return
          event.stopPropagation()
          onSelect(id)
        })
      }
    >
      {children}
    </group>
  )
  return (
    <>
      {part(
        'outer-cannula',
        <>
          <Sleeve start={-0.99} stop={end} inner={0.217} outer={shaftRadius} cut={cut}>
            <meshPhysicalMaterial
              vertexColors
              color={muted('outer-cannula') ? '#7c9bb0' : '#b7e6f4'}
              transparent={!cut}
              opacity={cut ? 1 : muted('outer-cannula') ? 0.1 : 0.62}
              clearcoat={0.7}
              roughness={0.24}
              side={DoubleSide}
              depthWrite={cut}
            />
          </Sleeve>
          {[-0.51, -0.66, -0.81].map((start) => (
            <Sleeve
              key={start}
              start={start}
              stop={start + 0.08}
              inner={0.26}
              outer={0.29}
              cut={cut}
            >
              {material('outer-cannula', '#c5e4ea')}
            </Sleeve>
          ))}
        </>,
      )}
      {part('cuff', <Cuff {...props} />)}
      {part(
        'flange',
        cut ? (
          <Sleeve start={-0.68} stop={-0.48} inner={0.27} outer={0.42} cut>
            {material('flange', '#bfd9e2')}
          </Sleeve>
        ) : (
          <mesh position={[0, axisHeight, 1.41]} castShadow receiveShadow>
            <extrudeGeometry
              args={[
                flange,
                {
                  depth: 0.084,
                  bevelSegments: 5,
                  bevelSize: 0.025,
                  bevelThickness: 0.025,
                  curveSegments: 26,
                },
              ]}
            />
            {material('flange', '#e5edf1', 0.94)}
          </mesh>
        ),
      )}
      {part(
        'connector',
        <>
          <Sleeve start={hub} stop={-0.9} inner={0.218} outer={0.329} cut={cut}>
            {material('connector', '#91c2e1')}
          </Sleeve>
          {[hub, -1.15, -1.04].map((start) => (
            <Sleeve
              key={start}
              start={start}
              stop={start + 0.09}
              inner={0.319}
              outer={start === hub ? 0.35 : 0.397}
              cut={cut}
            >
              {material('connector', start === -1.15 ? '#187d9a' : '#dbeafa')}
            </Sleeve>
          ))}
          {!cut &&
            Array.from({ length: 20 }, (_, i) => (
              <group key={i} position={[0, axisHeight, 2.01]} rotation-z={(i * Math.PI) / 10}>
                <mesh position={[0, 0.392, 0]}>
                  <boxGeometry args={[0.026, 0.018, 0.103]} />
                  {material('connector', '#c8dfeb')}
                </mesh>
              </group>
            ))}
        </>,
      )}
      <Removable
        installed={setupMode === 'in-use'}
        exploded={exploded}
        side={-1}
        reducedMotion={reducedMotion}
      >
        {part(
          'inner-cannula',
          <>
            <Sleeve start={hub - 0.027} stop={end - 0.055} inner={0.155} outer={0.205} cut={cut}>
              <meshPhysicalMaterial
                vertexColors
                color={muted('inner-cannula') ? '#69869a' : '#fafafa'}
                side={DoubleSide}
                transparent={muted('inner-cannula')}
                opacity={muted('inner-cannula') ? 0.25 : 1}
                roughness={0.32}
                clearcoat={0.55}
              />
            </Sleeve>
            <Sleeve start={hub - 0.08} stop={hub} inner={0.155} outer={0.238} cut={cut}>
              {material('inner-cannula', '#def6fc')}
            </Sleeve>
          </>,
        )}
      </Removable>
      {!cut && (
        <>
          <Removable
            installed={setupMode === 'insertion'}
            exploded={exploded}
            side={1}
            reducedMotion={reducedMotion}
          >
            {part(
              'obturator',
              <>
                <Sleeve
                  start={hub - 0.09}
                  stop={end + 0.135}
                  inner={0.001}
                  outer={0.18}
                  cut={false}
                >
                  {material('obturator', '#f4ac40')}
                </Sleeve>
                <mesh position={[0, tip - 0.03, 0]} scale={[1, 1.57, 1]}>
                  <sphereGeometry args={[0.201, 36, 24]} />
                  {material('obturator', '#ffbc52')}
                </mesh>
                <mesh position={[0, axisHeight, 2.7]} scale={[1.45, 0.9, 1]}>
                  <torusGeometry args={[0.204, 0.055, 16, 56]} />
                  {material('obturator', '#ffbf55')}
                </mesh>
              </>,
            )}
          </Removable>
          {part('pilot-balloon', <Pilot {...props} dim={muted('pilot-balloon')} />)}
        </>
      )}
    </>
  )
}
