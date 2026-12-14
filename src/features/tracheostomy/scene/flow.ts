import { CatmullRomCurve3, Vector3 } from 'three'

import { cannulaPoint, end, hub } from './geometry'

import type { Route } from './routes'

// Both curves run toward the lungs. Expiration traverses them in reverse.
export function streamline(route: Route) {
  if (route === 'tube') {
    const start = hub - 0.97
    return new CatmullRomCurve3(
      Array.from({ length: 80 }, (_, index) =>
        cannulaPoint(start + ((end + 0.79 - start) * index) / 79),
      ),
    )
  }
  // Hug the posterior wall outside the deflated sleeve. Return to the
  // centerline above the elbow, before crossing the laryngeal opening.
  return new CatmullRomCurve3([
    new Vector3(0, 3.29, 0),
    new Vector3(0, 2.19, 0),
    new Vector3(0, 1.37, -0.04),
    new Vector3(0, 0.67, -0.19),
    new Vector3(0, -0.1, -0.425),
    new Vector3(0, -0.6, -0.459),
    new Vector3(0, -1.56, -0.459),
    new Vector3(0, -1.79, -0.446),
    new Vector3(0, -2.57, -0.31),
  ])
}
