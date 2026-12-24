'use client'

import { type ReactNode, useEffect, useState } from 'react'

import { StageButton } from '@/features/tracheostomy/lessons/controls'

import type { Port } from '../engine/anatomy'
import { ordinal } from '../engine/naming'
import type { Session } from '../engine/session'
import { VIEWS } from '../scene/ChestScene'
import { ChestView } from './ChestView'
import { readSite, type Scan, type SiteReading, Ultrasound } from './Ultrasound'

function Reading({ reading }: { reading: SiteReading }) {
  const rows: [string, string, boolean][] = [
    ['Fluid under the probe', `${(reading.fluid / 10).toFixed(1)} cm`, reading.fluid >= 20],
    ['Above the diaphragm', `${(reading.diaphragm / 10).toFixed(1)} cm`, reading.diaphragm >= 25],
    [
      'Lung at the pleura',
      reading.stuck
        ? 'touching, not sliding'
        : reading.fluid < 3
          ? 'touching, sliding'
          : reading.fluid < 12
            ? 'sliding, close'
            : 'sliding, clear',
      !reading.stuck && reading.fluid >= 12,
    ],
  ]
  return (
    <dl className="grid gap-1 text-sm">
      {rows.map(([label, value, fine]) => (
        <div key={label} className="flex justify-between gap-3">
          <dt className="text-slate-300">{label}</dt>
          <dd className={fine ? 'font-semibold text-emerald-300' : 'font-semibold text-amber-300'}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function advice({ fluid, diaphragm, stuck }: SiteReading) {
  if (stuck)
    return 'The lung touches the wall here and does not slide. A trocar would go into it. Scan another site.'
  if (fluid < 3)
    return 'No fluid here. The lung slides, so it is free, but there is no room for a trocar.'
  if (diaphragm < 25)
    return 'Too close to the diaphragm, and it climbs as the fluid comes out. Move toward the head.'
  if (fluid < 20) return 'Too little fluid to take a trocar safely here.'
  return ''
}

export const siteName = (port: Port) => `${ordinal(port.space)} space, ${port.line} line`

/** Scan the side of the chest and choose where the trocar goes. */
export function SitePicker({
  session,
  scan,
  onEnter,
  header,
  extra,
}: {
  session: Session
  scan: Scan
  /** Called with the site; returns what to tell the learner. */
  onEnter: (port: Port, reading: SiteReading) => string
  header?: ReactNode
  /** Another way out, beside the button that enters. */
  extra?: (say: (text: string) => void) => ReactNode
}) {
  const { anatomy } = session
  const [port, setPort] = useState<Port>(() => anatomy.port(7, 'mid-axillary'))
  const [said, setSaid] = useState('')
  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- the session is a mutable simulation
    session.open = scan.open
    session.changed()
  }, [scan, session])
  const reading = readSite(anatomy, scan, port)
  const site = siteName(port)
  return (
    <div className="grid h-full min-h-0 gap-3 p-3 sm:grid-cols-[minmax(0,1.35fr)_minmax(17rem,1fr)] lg:gap-4 lg:p-4">
      <div className="relative min-h-[15rem]">
        <ChestView
          session={session}
          view={VIEWS.above}
          shell="whole"
          showScope={false}
          ports={{
            list: anatomy.data.ports,
            chosen: port,
            onPick: (next) => {
              setPort(next)
              setSaid('')
            },
          }}
          className="h-full"
        />
        <p className="pointer-events-none absolute left-1 top-1 text-sm text-slate-200">
          Seen from above. Press a site to scan it.
        </p>
      </div>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
        {header}
        <div className="overflow-hidden rounded-2xl bg-black ring-1 ring-white/10">
          <Ultrasound
            anatomy={anatomy}
            scan={scan}
            port={port}
            className="mx-auto block max-h-[38vh] w-full object-contain"
          />
          <p className="flex justify-between px-3 pb-2 text-xs text-slate-300">
            <span>Head</span>
            <span className="font-semibold text-white">{site}</span>
            <span>Feet</span>
          </p>
        </div>
        <div className="space-y-3 rounded-2xl bg-slate-950/60 p-3 ring-1 ring-white/10">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <label>
              <span className="mb-1 block text-xs text-slate-300">Interspace</span>
              <select
                value={port.space}
                onChange={(event) => {
                  setPort(anatomy.port(Number(event.target.value), port.line))
                  setSaid('')
                }}
                className="w-full rounded-lg border border-white/20 bg-slate-900 px-2 py-1.5"
              >
                {[4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {ordinal(n)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="mb-1 block text-xs text-slate-300">Line</span>
              <select
                value={port.line}
                onChange={(event) => {
                  setPort(anatomy.port(port.space, event.target.value as Port['line']))
                  setSaid('')
                }}
                className="w-full rounded-lg border border-white/20 bg-slate-900 px-2 py-1.5"
              >
                {(['anterior axillary', 'mid-axillary', 'posterior axillary'] as const).map(
                  (line) => (
                    <option key={line}>{line}</option>
                  ),
                )}
              </select>
            </label>
          </div>
          <Reading reading={reading} />
          <div className="flex flex-wrap items-center gap-3">
            <StageButton strong onClick={() => setSaid(onEnter(port, reading) || advice(reading))}>
              Enter here
            </StageButton>
            {extra?.(setSaid)}
          </div>
          <p className="text-sm leading-6" aria-live="polite">
            {said}
          </p>
        </div>
      </div>
    </div>
  )
}
