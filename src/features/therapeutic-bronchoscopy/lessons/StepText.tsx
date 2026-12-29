import type { LabStep } from '../content/steps'

/** The lesson text for the step on the stage. */
export function StepText({ steps, step }: { steps: readonly LabStep[]; step: number }) {
  const { title, teach } = steps[step]
  return (
    <section aria-live="polite" className="rounded-xl border border-primary/30 bg-primary/5 p-4">
      <h2 className="!mt-0">
        {step + 1}. {title}
      </h2>
      {teach.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </section>
  )
}
