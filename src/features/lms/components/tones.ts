import type { LucideIcon } from 'lucide-react'
import { BookOpenCheck, Gamepad2, GraduationCap, Headphones, LibraryBig } from 'lucide-react'

import type { ModuleFormat, ModuleLevel, TrackId } from '../catalog/types'

/** One accent per track, for wayfinding: a dot, a rule, a tint. Never the only cue. */
export const trackTone: Readonly<
  Record<TrackId, { dot: string; text: string; tint: string; bar: string }>
> = {
  bronchoscopy: {
    dot: 'bg-sky-500',
    text: 'text-sky-700 dark:text-sky-300',
    tint: 'bg-sky-500/10',
    bar: 'bg-sky-500',
  },
  'ebus-staging': {
    dot: 'bg-violet-500',
    text: 'text-violet-700 dark:text-violet-300',
    tint: 'bg-violet-500/10',
    bar: 'bg-violet-500',
  },
  peripheral: {
    dot: 'bg-amber-500',
    text: 'text-amber-700 dark:text-amber-300',
    tint: 'bg-amber-500/10',
    bar: 'bg-amber-500',
  },
  'therapeutic-airway': {
    dot: 'bg-rose-500',
    text: 'text-rose-700 dark:text-rose-300',
    tint: 'bg-rose-500/10',
    bar: 'bg-rose-500',
  },
  'critical-care': {
    dot: 'bg-emerald-500',
    text: 'text-emerald-700 dark:text-emerald-300',
    tint: 'bg-emerald-500/10',
    bar: 'bg-emerald-500',
  },
  'boards-evidence': {
    dot: 'bg-slate-500',
    text: 'text-slate-700 dark:text-slate-300',
    tint: 'bg-slate-500/10',
    bar: 'bg-slate-500',
  },
}

export const formatMeta: Readonly<Record<ModuleFormat, { label: string; icon: LucideIcon }>> = {
  course: { label: 'Guided course', icon: GraduationCap },
  simulator: { label: 'Simulator', icon: Gamepad2 },
  review: { label: 'Chapter review', icon: BookOpenCheck },
  audio: { label: 'Audio', icon: Headphones },
  reference: { label: 'Reference', icon: LibraryBig },
}

export const levelLabel: Readonly<Record<ModuleLevel, string>> = {
  foundation: 'Foundation',
  core: 'Core',
  advanced: 'Advanced',
}

export const formatOrder: readonly ModuleFormat[] = [
  'course',
  'simulator',
  'review',
  'audio',
  'reference',
]
export const levelOrder: readonly ModuleLevel[] = ['foundation', 'core', 'advanced']
