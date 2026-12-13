import { lumenBudgetArchitecturePresets } from '../content/lumenBudgetPresets'
import { circleAreaMm2, deriveInnerDiameterMm, lumenAreaFraction } from '../engine/lumenBudget'
import type { StentExplorerArchitectureId } from './types'

const ILLUSTRATIVE_OUTER_DIAMETER_MM = 14

interface ArchitectureSectionProfile {
  id: StentExplorerArchitectureId
  label: string
  wallThicknessMm: number
  wallClassName: string
  wallStrokeClassName: string
}

export interface SectionMetric extends ArchitectureSectionProfile {
  innerDiameterMm: number
  innerToOuterRatio: number
  lumenAreaFraction: number
  lumenAreaMm2: number
  outerDiameterMm: number
}

const siliconeWallThickness =
  lumenBudgetArchitecturePresets.find((preset) => preset.id === 'generic-silicone-tube')
    ?.wallThicknessMm ?? 1.5
const scaffoldWallThickness =
  lumenBudgetArchitecturePresets.find((preset) => preset.id === 'generic-thin-wall-scaffold')
    ?.wallThicknessMm ?? 0.5

export const SECTION_PROFILES: Record<StentExplorerArchitectureId, ArchitectureSectionProfile> = {
  'solid-silicone': {
    id: 'solid-silicone',
    label: 'Solid-wall silicone',
    wallThicknessMm: siliconeWallThickness,
    wallClassName: 'fill-cyan-500/80',
    wallStrokeClassName: 'stroke-cyan-900 dark:stroke-cyan-100',
  },
  'free-crossing-braid': {
    id: 'free-crossing-braid',
    label: 'Free-crossing braid',
    wallThicknessMm: scaffoldWallThickness,
    wallClassName: 'fill-violet-500/70',
    wallStrokeClassName: 'stroke-violet-900 dark:stroke-violet-100',
  },
  'hook-cross-covered': {
    id: 'hook-cross-covered',
    label: 'Covered captured braid',
    wallThicknessMm: 0.65,
    wallClassName: 'fill-sky-500/70',
    wallStrokeClassName: 'stroke-sky-900 dark:stroke-sky-100',
  },
  'laser-cut-covered': {
    id: 'laser-cut-covered',
    label: 'Covered laser-cut lattice',
    wallThicknessMm: 0.65,
    wallClassName: 'fill-indigo-500/70',
    wallStrokeClassName: 'stroke-indigo-900 dark:stroke-indigo-100',
  },
  'single-wire-knit-partial-cover': {
    id: 'single-wire-knit-partial-cover',
    label: 'Partial-cover single-wire knit',
    wallThicknessMm: 0.6,
    wallClassName: 'fill-emerald-500/70',
    wallStrokeClassName: 'stroke-emerald-900 dark:stroke-emerald-100',
  },
  'balloon-expanded-metal': {
    id: 'balloon-expanded-metal',
    label: 'Balloon-expanded metal reference',
    wallThicknessMm: scaffoldWallThickness,
    wallClassName: 'fill-amber-400/70',
    wallStrokeClassName: 'stroke-amber-900 dark:stroke-amber-100',
  },
  'silicone-y': {
    id: 'silicone-y',
    label: 'Silicone Y limb',
    wallThicknessMm: siliconeWallThickness,
    wallClassName: 'fill-teal-500/75',
    wallStrokeClassName: 'stroke-teal-900 dark:stroke-teal-100',
  },
  'dynamic-y': {
    id: 'dynamic-y',
    label: 'Dynamic Y limb',
    wallThicknessMm: 1.2,
    wallClassName: 'fill-emerald-500/75',
    wallStrokeClassName: 'stroke-emerald-900 dark:stroke-emerald-100',
  },
  'metallic-y': {
    id: 'metallic-y',
    label: 'Metallic Y limb',
    wallThicknessMm: 0.65,
    wallClassName: 'fill-indigo-500/70',
    wallStrokeClassName: 'stroke-indigo-900 dark:stroke-indigo-100',
  },
}

export function calculateMetric(
  profile: ArchitectureSectionProfile,
  wallOccupancy?: number,
): SectionMetric {
  const wallThicknessMm =
    wallOccupancy === undefined
      ? profile.wallThicknessMm
      : profile.wallThicknessMm * (0.55 + wallOccupancy * 0.6)
  const innerDiameterMm = deriveInnerDiameterMm(ILLUSTRATIVE_OUTER_DIAMETER_MM, wallThicknessMm)

  return {
    ...profile,
    wallThicknessMm,
    innerDiameterMm,
    innerToOuterRatio: innerDiameterMm / ILLUSTRATIVE_OUTER_DIAMETER_MM,
    lumenAreaFraction: lumenAreaFraction(innerDiameterMm, ILLUSTRATIVE_OUTER_DIAMETER_MM),
    lumenAreaMm2: circleAreaMm2(innerDiameterMm),
    outerDiameterMm: ILLUSTRATIVE_OUTER_DIAMETER_MM,
  }
}
