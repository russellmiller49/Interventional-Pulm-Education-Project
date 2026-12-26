import type { TeachingNumberRegister } from '@/features/learning-module/numbers/teachingNumbers'

import type { CourseSources } from '../course'

export function NumbersAndSources({
  numbers,
  sources: { topics, references },
}: {
  numbers: Pick<TeachingNumberRegister, 'rows'>
  sources: CourseSources
}) {
  const shortName = (id: string) => references.find((item) => item.id === id)?.short
  return (
    <div className="container space-y-12 pb-16 pt-6">
      <section aria-labelledby="numbers-heading">
        <h2 id="numbers-heading" className="text-xl font-semibold">
          Numbers in the lessons
        </h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[46rem] text-left text-sm leading-6">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-semibold">What</th>
                <th className="px-4 py-2.5 font-semibold">Value</th>
                <th className="px-4 py-2.5 font-semibold">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {numbers.rows.map(({ id, label, value, appliesTo, note, sources }) => (
                <tr key={id} className="align-top">
                  <th scope="row" className="w-[28%] px-4 py-3 font-medium">
                    {label}
                    {appliesTo && (
                      <span className="block font-normal text-muted-foreground">{appliesTo}</span>
                    )}
                  </th>
                  <td className="w-[38%] px-4 py-3">
                    <span className="font-semibold">{value}</span>
                    {note && <span className="block text-muted-foreground">{note}</span>}
                  </td>
                  <td className="px-4 py-3">
                    <ul className="space-y-1">
                      {sources.map(({ sourceId, year, grade, locator }) => (
                        <li key={sourceId}>
                          <a
                            href={`#${sourceId}`}
                            className="font-medium text-primary underline underline-offset-2"
                          >
                            {shortName(sourceId)} {year}
                          </a>
                          <span className="text-muted-foreground">
                            {' '}
                            {locator}
                            {grade && `, ${grade}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="sources-heading" className="space-y-6">
        <h2 id="sources-heading" className="text-xl font-semibold">
          Sources
        </h2>
        <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
          {Object.keys(topics).map((topic) => (
            <section key={topic} aria-labelledby={`topic-${topic}`}>
              <h3 id={`topic-${topic}`} className="font-semibold">
                {topics[topic]}
              </h3>
              <ul className="mt-3 space-y-4">
                {references
                  .filter((reference) => reference.topic === topic)
                  .map(({ id, title, citation, url, use }) => (
                    <li key={id} id={id} className="scroll-mt-28 text-sm leading-6">
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-primary underline underline-offset-2"
                      >
                        {title}
                      </a>
                      <span className="block text-muted-foreground">{citation}</span>
                      <span className="block">{use}</span>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </div>
  )
}
