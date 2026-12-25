interface Step {
  id: string
  title: string
  actions: string[]
  why: string
  stop?: string
}

/** What to do, why, and when to stop, for one step of a procedure. */
export function StepText({ step, index, of }: { step: Step; index: number; of: number }) {
  return (
    <div key={step.id} className="space-y-3">
      <p className="text-sm font-medium text-muted-foreground">
        Step {index + 1} of {of}
      </p>
      <h2 className="!mt-0 !text-xl">{step.title}</h2>
      <ol>
        {step.actions.map((action) => (
          <li key={action}>{action}</li>
        ))}
      </ol>
      <p>
        <strong>Why: </strong>
        {step.why}
      </p>
      {step.stop && (
        <p className="rounded-lg border-l-4 border-rose-500 bg-rose-500/10 px-3 py-2">
          <strong>Stop: </strong>
          {step.stop}
        </p>
      )}
    </div>
  )
}
