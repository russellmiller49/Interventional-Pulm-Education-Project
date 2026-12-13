import * as THREE from 'three'

import { getStationHotspots } from '../components/explorer/StentExplorerScene'
import {
  bifurcationPoint,
  createLimbSurface,
  updateLimbSurface,
} from '../explorer/bifurcationGeometry'
import { getStentExplorerPose } from '../explorer/pose'
import { buildExplorerScaffoldPaths, releaseAt } from '../explorer/scaffoldGeometry'
import { calculateMetric, SECTION_PROFILES } from '../explorer/sectionMetrics'
import { stentExplorerStations } from '../explorer/stations'
import {
  SHELL_COLUMNS,
  SHELL_ROWS,
  surfaceGrid,
  updateShell,
  updateWires,
} from '../explorer/surfaceGeometry'

function expectValidMesh(mesh: THREE.BufferGeometry) {
  for (const key of ['position', 'normal', 'color']) {
    expect(mesh.attributes[key].array.every(Number.isFinite)).toBe(true)
  }
  expect(mesh.index?.array.every((index) => index < mesh.attributes.position.count)).toBe(true)
  expect(mesh.boundingSphere?.radius).toBeGreaterThan(0)
}

describe('airway-stent explorer surfaces', () => {
  it('provides a real anchor for each hotspot in every station', () => {
    for (const station of stentExplorerStations) {
      for (const option of station.architectureOptions) {
        for (const hotspot of getStationHotspots(station, option.id)) {
          expect(hotspot.position).toHaveLength(3)
          expect(hotspot.position.every(Number.isFinite)).toBe(true)
        }
      }
    }
  })

  it('advances the release front, with the distal section opening first', () => {
    const at = (progress: number) =>
      getStentExplorerPose('deploy-rescue', 'laser-cut-covered', progress)
    expect(releaseAt(at(0), -0.5)).toBe(0)
    expect(releaseAt(at(0.5), -0.25)).toBe(1)
    expect(releaseAt(at(0.5), 0)).toBeCloseTo(0.5)
    expect(releaseAt(at(0.5), 0.25)).toBe(0)
    expect(releaseAt(at(1), 0.5)).toBe(1)
  })

  it('keeps the wall aligned with the measured section and caps the longitudinal edges', () => {
    const pose = {
      ...getStentExplorerPose('architecture-lumen', 'solid-silicone', 0),
      deployment: 1,
    }
    const mesh = surfaceGrid(SHELL_COLUMNS, SHELL_ROWS, true)
    for (const occupancy of [0, 0.5, 1]) {
      const inner = calculateMetric(SECTION_PROFILES['solid-silicone'], occupancy).innerToOuterRatio
      updateShell(mesh, { kind: 'silicone', pose, inner, outer: 1, cutaway: true })
      expectValidMesh(mesh)
      const points = mesh.attributes.position
      const at = (row: number) =>
        new THREE.Vector3().fromBufferAttribute(points, row * (SHELL_COLUMNS + 1))
      expect(at(SHELL_ROWS / 4).length()).toBeCloseTo(1)
      expect(at((SHELL_ROWS * 3) / 4).length()).toBeCloseTo(inner)
      expect(mesh.index!.count).toBeGreaterThan(6 * SHELL_COLUMNS * SHELL_ROWS)
      expect(
        Array.from({ length: points.count }, (_, i) => points.getZ(i)).every((z) => z <= 1e-6),
      ).toBe(true)
    }
  })

  it.each([
    'free-crossing-braid',
    'hook-cross-covered',
    'single-wire-knit-partial-cover',
    'laser-cut-covered',
    'balloon-expanded-metal',
  ] as const)(
    'reuses buffers and restores the intact %s after scrubbing through fracture',
    (id) => {
      const mesh = new THREE.BufferGeometry()
      const draw = (t: number) =>
        updateWires(
          mesh,
          buildExplorerScaffoldPaths(id, {
            ...getStentExplorerPose('fracture-cover-failure', id, t),
            deployment: 1,
          }),
        )
      draw(0)
      const positions = mesh.attributes.position
      const baseline = positions.array.slice()
      draw(0.2)
      expect(mesh.attributes.position).toBe(positions)
      draw(1)
      expectValidMesh(mesh)
      expect(mesh.attributes.position.count).toBeLessThan(positions.count)
      draw(0)
      expect(mesh.attributes.position.array.every((value, i) => value === baseline[i])).toBe(true)
    },
  )

  it('joins both hollow limbs to one saddle and keeps both openings clear', () => {
    const model = {
      architectureId: 'dynamic-y' as const,
      pose: { ...getStentExplorerPose('y-stent', 'dynamic-y', 0.5), deployment: 1 },
    }
    for (const inset of [0, 0.16]) {
      for (const theta of [0, 0.5, Math.PI / 2]) {
        const trunk = bifurcationPoint(model, 0, 0, theta, inset)
        expect(bifurcationPoint(model, 1, 0, theta, inset).distanceTo(trunk)).toBeCloseTo(0)
        const saddle = bifurcationPoint(model, -1, 0, Math.PI - theta, inset)
        expect(
          saddle.distanceTo(bifurcationPoint(model, 1, 0, Math.PI - theta, inset)),
        ).toBeCloseTo(0)
      }
    }
    for (const limb of [-1, 0, 1] as const) {
      const mesh = createLimbSurface(true)
      updateLimbSurface(mesh, model, limb, true)
      expectValidMesh(mesh)
      expect(
        bifurcationPoint(model, limb, 1, 0, 0.16).distanceTo(
          bifurcationPoint(model, limb, 1, Math.PI, 0.16),
        ),
      ).toBeGreaterThan(0.5)
    }
  })
})
