import type { Vec3 } from '../engine/geometry'
import type { View } from './types'

const rad = Math.PI / 180

/**
 * A direction into the chest, by angle around the trunk: 0 from straight behind, 90 from the
 * patient's right, -90 from the left, 180 from the front.
 */
const into = (angle: number): Vec3 => [Math.sin(angle * rad), -Math.cos(angle * rad), 0]

const view = (
  probe: View['probe'],
  at: Vec3,
  angle: number,
  rotation = 0,
  rest: Partial<View> = {},
): View => ({ probe, at, into: into(angle), rotation, ...rest })

/** Named probe positions. Right side is negative x, back is less negative y, head is up in z. */
export const VIEWS = {
  frontAcross: view('linear', [-64, -311, -292], 146, 68, { depthCm: 6 }),
  // Deep enough to show the first A-line, at twice the depth of the pleura.
  frontOneRib: view('linear', [-62, -311, -262], 150, 0, { depthCm: 6 }),
  frontRibs: view('linear', [-75, -309, -312], 143, 0, { traceBeam: 0.3, depthCm: 6 }),
  frontLateral: view('linear', [-140, -262, -330], 118, 40),
  lungPoint: view('linear', [-173, -183, -352], 88, 60),
  frontCurved: view('curvilinear', [-57, -314, -304], 150),
  frontCurvedOff: view('curvilinear', [-70, -300, -262], 142, 60),

  rightUpper: view('curvilinear', [-110, -60, -290], 38, 0),
  rightHigh: view('curvilinear', [-128, -80, -350], 50, 24),
  rightBase: view('curvilinear', [-150, -95, -434], 60, 14),
  rightFluid: view('curvilinear', [-58, -34, -420], 25, -10, { tilt: 12, traceBeam: -0.6 }),
  rightFluidSide: view('curvilinear', [-165, -162, -408], 81, -10, { tilt: 12 }),
  // The side of the chest, away from the spine, where a needle should go.
  rightSite: view('curvilinear', [-160, -126, -405], 70, 20),
  rightSepta: view('curvilinear', [-163, -142, -405], 75, 14, { tilt: -12 }),
  rightEdemaBase: view('curvilinear', [-133, -70, -450], 51),
  rightAscites: view('curvilinear', [-172, -183, -454], 88, 10, { tilt: 12 }),
  rightNearSpine: view('curvilinear', [-28, -34, -400], 8, 0),

  leftUpper: view('curvilinear', [130, -60, -280], -40, 0),
  leftHigh: view('curvilinear', [140, -80, -345], -50, -20),
  leftSmall: view('curvilinear', [152, -83, -440], -52, -10, { tilt: -12 }),
  leftNodules: view('curvilinear', [168, -128, -394], -68, 10),
  leftBlood: view('curvilinear', [162, -105, -404], -60, 0),
} as const satisfies Record<string, View>
