'use client'

import { Fragment, useState } from 'react'

import { cn } from '@/lib/cn'

import { energies, type EnergyId, matrix, others } from '../content/matrix'

const CHIP: Record<EnergyId, string> = {
  rfa: 'bg-rose-500',
  mwa: 'bg-amber-500',
  cryo: 'bg-sky-500',
  pef: 'bg-violet-500',
}

/** Four energies in one table; on a phone, one column at a time. */
export function CompareEnergies() {
  const [shown, setShown] = useState<EnergyId>('mwa')
  return (
    <div className="container space-y-10 pb-16 pt-6">
      <section aria-labelledby="matrix-heading">
        <h2 id="matrix-heading" className="text-xl font-semibold">
          Four energies in use
        </h2>
        <div role="group" aria-label="Energy" className="mt-3 flex flex-wrap gap-1.5 lg:hidden">
          {energies.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-pressed={shown === id}
              onClick={() => setShown(id)}
              className={cn(
                'rounded-lg border px-3 py-1.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                shown === id ? 'border-primary bg-primary/10' : 'border-border bg-card',
              )}
            >
              {name}
            </button>
          ))}
        </div>
        <div className="mt-4 rounded-2xl border border-border bg-card">
          <table className="w-full table-fixed text-left text-sm leading-6">
            <thead>
              <tr>
                <th scope="col" className="w-[34%] rounded-tl-2xl px-4 py-3 lg:w-[16%]">
                  <span className="sr-only">Property</span>
                </th>
                {energies.map(({ id, name }) => (
                  <th
                    key={id}
                    scope="col"
                    className={cn(
                      'px-4 py-3 text-base font-semibold',
                      shown !== id && 'hidden lg:table-cell',
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <span className={cn('h-2.5 w-2.5 rounded-full', CHIP[id])} aria-hidden />
                      {name}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map(({ title, rows }) => (
                <Fragment key={title}>
                  <tr className="border-t border-border bg-muted">
                    <th
                      scope="colgroup"
                      colSpan={2}
                      className="px-4 py-1.5 text-sm font-semibold text-muted-foreground"
                    >
                      {title}
                    </th>
                    <td colSpan={3} className="hidden lg:table-cell" />
                  </tr>
                  {rows.map(({ label, cells }) => (
                    <tr key={label} className="border-t border-border align-top">
                      <th scope="row" className="px-4 py-2.5 font-medium">
                        {label}
                      </th>
                      {energies.map(({ id }) => (
                        <td
                          key={id}
                          className={cn('px-4 py-2.5', shown !== id && 'hidden lg:table-cell')}
                        >
                          {cells[id]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="others-heading">
        <h2 id="others-heading" className="text-xl font-semibold">
          Tried in few patients
        </h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {others.map(({ name, how, people, limit }) => (
            <article
              key={name}
              className="rounded-2xl border border-border bg-card p-4 text-sm leading-6"
            >
              <h3 className="text-base font-semibold">{name}</h3>
              <p className="mt-1">{how}</p>
              <p className="mt-2">
                <strong>In patients:</strong> {people}
              </p>
              <p className="mt-2 text-muted-foreground">
                <strong className="text-foreground">Limit:</strong> {limit}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}
