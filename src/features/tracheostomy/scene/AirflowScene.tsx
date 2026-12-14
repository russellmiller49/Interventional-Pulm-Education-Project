import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { DoubleSide, Object3D, Vector3, type InstancedMesh } from 'three'

import { AirflowDiagram } from './AirflowDiagram'
import { Labels } from './Labels'
import { Airway } from './Airway'
import { Studio } from './Studio'
import { Tube } from './Tube'
import { streamline } from './flow'
import { routes, type AirflowMode, type Phase, type Route } from './routes'
import { axisHeight, hub, sleeve } from './geometry'

interface Props {
  mode: AirflowMode
  phase: Phase
  playing: boolean
  nextPhase: () => void
}

function Attachment({ mode, phase }: Pick<Props, 'mode' | 'phase'>) {
  const valve = mode === 'speaking-valve'
  const housing = useMemo(() => sleeve(hub - 0.6, hub - 0.04, 0.249, 0.423, true), [])
  if (!valve && mode !== 'capped') return null
  const open = valve && phase === 'Inspiration'
  return (
    <>
      <mesh geometry={housing} castShadow>
        <meshPhysicalMaterial
          vertexColors
          side={DoubleSide}
          color={valve ? '#b690fc' : '#ffb734'}
          roughness={0.24}
          clearcoat={0.58}
        />
      </mesh>
      <group position={[0, axisHeight + 0.264, 3.135]} rotation-x={open ? 1.39 : 0}>
        <mesh position={[0, -0.264, 0]} rotation-x={Math.PI / 2} castShadow>
          <cylinderGeometry
            args={[0.275, 0.275, valve ? 0.043 : 0.13, 48, 1, false, Math.PI, Math.PI]}
          />
          <meshStandardMaterial color={valve ? '#e7ceff' : '#ffbd47'} side={DoubleSide} />
        </mesh>
        <mesh position={[0, -0.264, 0]}>
          <boxGeometry args={[0.022, 0.54, valve ? 0.05 : 0.13]} />
          <meshStandardMaterial color={valve ? '#f6daff' : '#ffd56a'} />
        </mesh>
      </group>
    </>
  )
}

const up = new Vector3(0, 1, 0)
function Stream({ route, phase, playing }: Pick<Props, 'phase' | 'playing'> & { route: Route }) {
  const path = useMemo(() => streamline(route), [route])
  const marker = useMemo(() => new Object3D(), [])
  const heads = useRef<InstancedMesh>(null)
  const dots = useRef<InstancedMesh>(null)
  const travel = useRef(0)
  const inspiration = phase === 'Inspiration'
  const color = inspiration ? '#29e5ff' : '#eda8ff'
  const count = 7
  useFrame((_, dt) => {
    if (!heads.current || !dots.current) return
    if (playing) travel.current = (travel.current + Math.min(dt, 0.05) * 1.5) % 1
    for (let i = 0; i < count; i++) {
      for (let j = 0; j < 6; j++) {
        const u = ((i + travel.current + count - j * 0.098) % count) / count
        const t = inspiration ? u : 1 - u
        path.getPointAt(t, marker.position)
        const tangent = path.getTangentAt(t)
        marker.quaternion.setFromUnitVectors(up, inspiration ? tangent : tangent.negate())
        const scale = Math.min(1, u * 36, (1 - u) * 36)
        marker.scale.setScalar(scale * (j === 0 ? 1 : 1 - 0.13 * j))
        marker.updateMatrix()
        if (!j) heads.current.setMatrixAt(i, marker.matrix)
        else dots.current.setMatrixAt(i * 5 + j - 1, marker.matrix)
      }
    }
    heads.current.instanceMatrix.needsUpdate = dots.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <mesh>
        <tubeGeometry args={[path, 110, 0.078, 12, false]} />
        <meshBasicMaterial
          color={color}
          transparent
          depthWrite={false}
          opacity={0.24}
          toneMapped={false}
        />
      </mesh>
      <mesh>
        <tubeGeometry args={[path, 110, 0.014, 8, false]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
      <instancedMesh ref={heads} args={[undefined, undefined, count]} frustumCulled={false}>
        <coneGeometry args={[0.106, 0.218, 24]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.65}
          toneMapped={false}
        />
      </instancedMesh>
      <instancedMesh ref={dots} args={[undefined, undefined, count * 5]} frustumCulled={false}>
        <sphereGeometry args={[0.049, 10, 8]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </instancedMesh>
    </>
  )
}

function Breath({ playing, mode, phase, nextPhase }: Props) {
  const elapsed = useRef(0)
  useFrame((_, dt) => {
    if (!playing) return
    elapsed.current += Math.min(dt, 0.05)
    if (elapsed.current >= 3) {
      elapsed.current = 0
      nextPhase()
    }
  })
  return (
    <>
      <Attachment mode={mode} phase={phase} />
      {routes(mode, phase).map((route) => (
        <Stream key={route} route={route} playing={playing} phase={phase} />
      ))}
    </>
  )
}

export default function AirflowScene(props: Props) {
  return (
    <Studio running={props.playing} cut anatomy fallback={<AirflowDiagram {...props} />}>
      <Airway cut />
      <Tube inflated={props.mode === 'inflated'} reducedMotion cut />
      <Labels mode={props.mode} inflated={props.mode === 'inflated'} />
      <Breath key={props.mode} {...props} />
    </Studio>
  )
}
