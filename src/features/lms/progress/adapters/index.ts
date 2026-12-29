import type { AdapterReading, ProgressAdapter } from '../types'

/*
 * One adapter per module whose own record can be read. Each is loaded on demand, so a page that
 * shows progress pulls in a module's outline only when it asks, in its own chunk, and the modules
 * themselves are untouched. An adapter that throws (a module changed underneath it) reads as "no
 * record" rather than breaking the page.
 */
const loaders: Readonly<Record<string, () => Promise<{ read: ProgressAdapter }>>> = {
  'bronchoscopy-foundations': () => import('./bronchoscopy-foundations'),
  'ebus-guided': () => import('./ebus-guided'),
  'eus-b-guided': () => import('./eus-b-guided'),
  'peripheral-imaging': () => import('./peripheral-imaging'),
  'branch-tracing': () => import('./branch-tracing'),
  'mechanical-ventilation': () => import('./mechanical-ventilation'),
  'icu-hemodynamics': () => import('./icu-hemodynamics'),
  'cardiohelp-ecmo': () => import('./cardiohelp-ecmo'),
  'baxter-crrt': () => import('./baxter-crrt'),
  'mechanical-circulatory-support': () => import('./mechanical-circulatory-support'),
  'rigid-bronchoscopy': () => import('./rigid-bronchoscopy'),
  'therapeutic-bronchoscopy': () => import('./therapeutic-bronchoscopy'),
  'thermal-ablation': () => import('./thermal-ablation'),
  'peripheral-ablation': () => import('./peripheral-ablation'),
  tracheostomy: () => import('./tracheostomy'),
  'medical-thoracoscopy': () => import('./medical-thoracoscopy'),
  'board-prep': () => import('./board-prep'),
}

export const adapterModuleIds: readonly string[] = Object.keys(loaders)

export function hasAdapter(moduleId: string) {
  return moduleId in loaders
}

export async function readModuleRecord(moduleId: string): Promise<AdapterReading | null> {
  const load = loaders[moduleId]
  if (!load) return null
  try {
    return (await load()).read()
  } catch {
    return null
  }
}
