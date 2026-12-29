import { bands } from '../content/power'

const [LOW, HIGH] = [bands[0].from, bands[bands.length - 1].to]
const place = (value: number) =>
  (Math.log(Math.min(HIGH, Math.max(LOW, value)) / LOW) / Math.log(HIGH / LOW)) * 100

/** Power density on a scale that says what one second of it does. */
export function DensityGauge({ value }: { value: number }) {
  const text = `${value >= 1000 ? (Math.round(value / 10) * 10).toLocaleString('en-US') : Math.round(value)} W/cm²`
  return (
    <div className="w-full" role="img" aria-label={`Power density ${text}`}>
      <div className="relative h-7 text-sm font-semibold tabular-nums text-white">
        <span
          className="absolute top-0 -translate-x-1/2 whitespace-nowrap transition-[left] duration-150"
          style={{ left: `clamp(3.2rem, ${place(value)}%, calc(100% - 3.2rem))` }}
        >
          {text}
        </span>
      </div>
      <div className="relative h-3 rounded-full bg-gradient-to-r from-slate-500 via-rose-200 to-amber-400">
        <span
          className="absolute -top-1 h-5 w-1.5 -translate-x-1/2 rounded-full bg-cyan-300 ring-2 ring-slate-950 transition-[left] duration-150"
          style={{ left: `${place(value)}%` }}
        />
      </div>
      <div className="relative mt-1.5 h-4 text-xs text-slate-200">
        {bands.map(({ from, to, name }) => (
          <span
            key={name}
            className="absolute -translate-x-1/2 whitespace-nowrap"
            style={{ left: `${(place(from) + place(to)) / 2}%` }}
          >
            {name}
          </span>
        ))}
      </div>
    </div>
  )
}
