import { Segmented } from '@/features/procedure-course/lesson/controls'

/** Switches between the scenes of a lesson, above the stage. */
export function StageTabs<T extends string>(props: {
  label: string
  value: T
  options: { id: T; label: string }[]
  onChange: (id: T) => void
}) {
  return (
    <div className="border-b border-white/10 bg-slate-950/70 px-4 py-2">
      <Segmented {...props} />
    </div>
  )
}
