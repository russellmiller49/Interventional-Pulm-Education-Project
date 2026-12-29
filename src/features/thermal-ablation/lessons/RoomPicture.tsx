import type { KeyboardEvent, ReactNode } from 'react'

import type { Energy, ItemId, RoomItem } from '../content/room'

const SKIN = '#e2b093'
const GOWN = '#2f7f8d'
const CAP = '#7fc3cf'

function Person({
  x,
  eyes,
  flip = false,
  children,
}: {
  x: number
  /** Color of the lenses, or null for bare eyes. */
  eyes: string | null
  flip?: boolean
  children?: ReactNode
}) {
  return (
    <g transform={`translate(${x} 0)${flip ? ' scale(-1 1)' : ''}`}>
      <path d="M-52 420 C-56 300 -44 246 0 240 C44 246 56 300 52 420 Z" fill={GOWN} />
      <path d="M-12 218 h24 v28 q-12 10 -24 0 Z" fill="#cf9b7e" />
      <ellipse cx={0} cy={188} rx={31} ry={38} fill={SKIN} />
      <path d="M-33 182 C-36 138 36 138 33 182 C14 168 -14 168 -33 182 Z" fill={CAP} />
      <path
        d="M-27 200 C-14 192 14 192 27 200 C28 222 12 232 0 232 C-12 232 -28 222 -27 200 Z"
        fill="#dbeef2"
      />
      {eyes ? (
        <g>
          <path d="M-33 180 h66" stroke="#1f2937" strokeWidth={4} />
          <rect
            x={-27}
            y={173}
            width={25}
            height={17}
            rx={7}
            fill={eyes}
            stroke="#1f2937"
            strokeWidth={2.5}
          />
          <rect
            x={2}
            y={173}
            width={25}
            height={17}
            rx={7}
            fill={eyes}
            stroke="#1f2937"
            strokeWidth={2.5}
          />
        </g>
      ) : (
        <g fill="#2b2f36">
          <ellipse cx={-13} cy={183} rx={4} ry={4.6} />
          <ellipse cx={13} cy={183} rx={4} ry={4.6} />
        </g>
      )}
      {children}
    </g>
  )
}

/** Where each thing sits in the picture: x, y, width, height of the area to press. */
const AREA: Record<ItemId, [number, number, number, number]> = {
  oxygen: [40, 196, 150, 128],
  operator: [392, 140, 92, 92],
  nurse: [792, 140, 92, 92],
  eyes: [250, 322, 72, 58],
  window: [586, 40, 170, 116],
  door: [842, 22, 126, 60],
  console: [650, 262, 116, 150],
  saline: [500, 268, 74, 66],
  suction: [66, 60, 86, 110],
  pad: [560, 372, 96, 56],
  cable: [340, 250, 96, 76],
  tube: [208, 50, 186, 130],
  device: [352, 340, 84, 62],
}

/** The end of the tube inside the trachea, enlarged beside the patient. */
function TubeView({ clear }: { clear: boolean }) {
  const tip = clear ? 378 : 288
  return (
    <g>
      <path d="M300 178 L312 346" stroke="#90a6b8" strokeWidth={1.5} strokeDasharray="5 5" />
      <rect x={210} y={52} width={182} height={126} rx={10} fill="#0b1524" stroke="#90a6b8" />
      <text x={222} y={75} fill={clear ? '#6ee7b7' : '#fca5a5'} fontSize={15} fontWeight={700}>
        {clear ? 'Tip past the tube' : 'Tip in the tube'}
      </text>
      <path d="M218 92 H384 M218 160 H384" stroke="#d99a8b" strokeWidth={7} />
      <path
        d="M258 109 C262 92 286 92 290 109 Z M258 143 C262 160 286 160 290 143 Z"
        fill={clear ? '#38bdf8' : '#cbd5e1'}
        opacity={0.9}
      />
      <rect x={218} y={108} width={96} height={36} fill="#bfe3f2" opacity={0.3} />
      <path d="M218 108 H314 M218 144 H314" stroke="#bfe3f2" strokeWidth={4} />
      <path d={`M218 126 H${tip - 10}`} stroke="#e2e8f0" strokeWidth={8} />
      <path d={`M${tip - 10} 126 H${tip}`} stroke="#e0ad45" strokeWidth={8} />
    </g>
  )
}

/** The room before the first burst. Press what you want to check. */
export function RoomPicture({
  energy,
  items,
  fixed,
  picked,
  onPick,
}: {
  energy: Energy
  items: RoomItem[]
  fixed: ItemId[]
  picked: ItemId | null
  onPick: (id: ItemId) => void
}) {
  const ok = (id: ItemId) => fixed.includes(id) || !items.find((item) => item.id === id)?.unsafe
  const laser = energy === 'laser'
  return (
    <svg viewBox="0 0 1000 520" className="h-full w-full" role="group" aria-label="Procedure room">
      <defs>
        <linearGradient id="room-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#23384f" />
          <stop offset="1" stopColor="#2f4a63" />
        </linearGradient>
        <linearGradient id="room-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b2b3d" />
          <stop offset="1" stopColor="#101c2a" />
        </linearGradient>
        <linearGradient id="room-steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#8fa1b0" />
          <stop offset="0.5" stopColor="#dfe7ec" />
          <stop offset="1" stopColor="#8595a3" />
        </linearGradient>
      </defs>
      <rect width={1000} height={420} fill="url(#room-wall)" />
      <rect y={412} width={1000} height={108} fill="url(#room-floor)" />
      <rect y={408} width={1000} height={6} fill="#16263a" />

      {/* Window */}
      <rect
        x={592}
        y={46}
        width={158}
        height={104}
        rx={4}
        fill="#0d1826"
        stroke="#90a6b8"
        strokeWidth={6}
      />
      <rect x={598} y={52} width={146} height={92} fill="#9fd0ee" />
      <path d="M598 120 q40 -26 76 -6 t70 -8 v38 h-146 Z" fill="#6fa86f" />
      <path d="M671 52 v92" stroke="#90a6b8" strokeWidth={4} />
      {laser && ok('window') && (
        <g>
          <rect x={594} y={48} width={154} height={100} fill="#33424f" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <path key={i} d={`M594 ${62 + i * 15} h154`} stroke="#4c5f6f" strokeWidth={2} />
          ))}
          <text x={671} y={103} textAnchor="middle" fill="#e2e8f0" fontSize={13} fontWeight={600}>
            Rated cover
          </text>
        </g>
      )}

      {/* Door and its sign */}
      <rect
        x={852}
        y={92}
        width={108}
        height={320}
        fill="#3d566e"
        stroke="#61798f"
        strokeWidth={5}
      />
      <circle cx={872} cy={262} r={6} fill="#cbd5e1" />
      <rect
        x={848}
        y={32}
        width={116}
        height={42}
        rx={6}
        fill={laser ? '#b91c1c' : '#334155'}
        stroke="#0f172a"
        strokeWidth={3}
      />
      <text
        x={906}
        y={59}
        textAnchor="middle"
        fill={laser ? '#fff' : '#94a3b8'}
        fontSize={15}
        fontWeight={700}
      >
        {laser ? 'LASER IN USE' : 'LASER OFF'}
      </text>

      {/* Suction on the wall */}
      <rect x={78} y={66} width={62} height={20} rx={5} fill="#cbd5e1" />
      <rect x={86} y={90} width={46} height={66} rx={8} fill="#dff1f7" opacity={0.92} />
      <rect x={86} y={126} width={46} height={30} rx={8} fill="#b98a86" opacity={0.75} />
      <path
        d="M128 98 C188 104 200 240 312 296"
        fill="none"
        stroke="#b9e3ee"
        strokeWidth={5}
        opacity={0.8}
      />

      {/* Anesthesia machine */}
      <rect x={40} y={186} width={150} height={226} rx={10} fill="#c9d4dc" />
      <rect x={50} y={196} width={130} height={86} rx={6} fill="#0b1626" />
      <text x={62} y={218} fill="#94a3b8" fontSize={13} fontWeight={600}>
        O₂ in
      </text>
      <text x={62} y={262} fill="#94a3b8" fontSize={13} fontWeight={600}>
        O₂ out
      </text>
      <text
        x={170}
        y={226}
        textAnchor="end"
        fill={ok('oxygen') ? '#6ee7b7' : '#fca5a5'}
        fontSize={30}
        fontWeight={700}
      >
        {ok('oxygen') ? '30%' : '60%'}
      </text>
      <text
        x={170}
        y={270}
        textAnchor="end"
        fill={ok('oxygen') ? '#6ee7b7' : '#fca5a5'}
        fontSize={30}
        fontWeight={700}
      >
        {ok('oxygen') ? '32%' : '58%'}
      </text>
      <rect x={58} y={294} width={114} height={26} rx={5} fill="#aab8c3" />
      {[0, 1, 2].map((i) => (
        <circle
          key={i}
          cx={78 + i * 37}
          cy={307}
          r={8}
          fill={['#22c55e', '#e2e8f0', '#eab308'][i]}
        />
      ))}
      <rect x={58} y={332} width={114} height={62} rx={5} fill="#b5c2cc" />
      <path d="M184 250 C230 246 220 330 268 338" fill="none" stroke="#e2ecf2" strokeWidth={11} />
      <path
        d="M184 250 C230 246 220 330 268 338"
        fill="none"
        stroke="#9fb4c2"
        strokeWidth={11}
        strokeDasharray="3 4"
      />

      {/* People stand behind the table */}
      <Person x={438} eyes={laser ? (ok('operator') ? '#4ade80' : '#f59e0b') : '#dbeafe'}>
        {laser && (
          <text x={0} y={132} textAnchor="middle" fill="#f8fafc" fontSize={14} fontWeight={700}>
            {ok('operator') ? '1,064 nm' : '532 nm'}
          </text>
        )}
      </Person>
      <Person x={838} eyes={laser ? (ok('nurse') ? '#4ade80' : null) : '#dbeafe'} />

      {/* Console */}
      <rect x={652} y={266} width={112} height={146} rx={9} fill="#dbe3e9" />
      <rect x={662} y={276} width={92} height={52} rx={5} fill="#0b1626" />
      {laser ? (
        <>
          <text x={708} y={297} textAnchor="middle" fill="#cbd5e1" fontSize={12} fontWeight={600}>
            Nd:YAG 1,064
          </text>
          <text
            x={708}
            y={319}
            textAnchor="middle"
            fill={ok('console') ? '#fcd34d' : '#fca5a5'}
            fontSize={16}
            fontWeight={800}
          >
            {ok('console') ? 'STANDBY' : 'READY'}
          </text>
        </>
      ) : (
        <>
          <rect x={670} y={286} width={36} height={32} rx={4} fill="#eab308" />
          <rect x={711} y={286} width={36} height={32} rx={4} fill="#38bdf8" />
        </>
      )}
      <rect x={662} y={338} width={92} height={10} rx={4} fill="#a9b7c2" />
      <rect x={662} y={356} width={92} height={10} rx={4} fill="#a9b7c2" />

      {/* Fiber or cable to the bronchoscope */}
      {laser ? (
        <path
          d="M652 306 C600 300 560 236 470 262 C430 274 380 290 326 318"
          fill="none"
          stroke="#e0f2fe"
          strokeWidth={3.5}
        />
      ) : ok('cable') ? (
        <path
          d="M652 306 C600 260 560 214 470 246 C430 262 380 286 326 318"
          fill="none"
          stroke="#1f2937"
          strokeWidth={6}
        />
      ) : (
        <g fill="none">
          <path
            d="M652 306 C600 300 560 250 420 284 C404 262 372 262 374 286 C376 306 412 306 408 284 C402 260 366 268 366 290 C366 306 350 308 326 318"
            stroke="#1f2937"
            strokeWidth={6}
          />
          <path
            d="M652 322 C590 322 520 268 420 294 C380 304 360 312 326 330"
            stroke="#64748b"
            strokeWidth={5}
          />
          <path
            d="M376 312 L404 258 M384 262 L402 306"
            stroke="#e5edf2"
            strokeWidth={5}
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Patient on the table */}
      <rect x={214} y={416} width={520} height={16} rx={6} fill="url(#room-steel)" />
      <rect x={440} y={432} width={56} height={62} fill="#7c8d9b" />
      <rect x={392} y={490} width={152} height={12} rx={5} fill="#64748b" />
      <rect x={222} y={392} width={104} height={26} rx={12} fill="#eef4f7" />
      <path
        d="M322 416 C330 356 380 338 460 344 C560 350 650 372 728 392 L728 416 Z"
        fill="#3f8fa0"
      />
      <path d="M322 416 C326 380 340 362 356 352 L352 416 Z" fill={SKIN} />
      <ellipse cx={284} cy={366} rx={42} ry={32} fill={SKIN} />
      <path d="M244 360 C238 326 300 322 318 342 C296 336 262 342 244 360 Z" fill={CAP} />
      {laser && ok('eyes') ? (
        <g>
          <rect
            x={262}
            y={338}
            width={40}
            height={18}
            rx={6}
            fill="#334155"
            stroke="#0f172a"
            strokeWidth={2}
          />
          <path d="M254 347 h56" stroke="#e2e8f0" strokeWidth={3} />
        </g>
      ) : (
        <g>
          <path d="M270 348 q7 -7 14 0" stroke="#6b4433" strokeWidth={3} fill="none" />
          <path d="M290 346 q6 -6 12 1" stroke="#6b4433" strokeWidth={3} fill="none" />
        </g>
      )}
      {/* Bronchoscope into the mouth */}
      <path
        d="M432 262 C410 250 360 270 330 316 C322 330 316 344 312 356"
        fill="none"
        stroke="#111827"
        strokeWidth={9}
        strokeLinecap="round"
      />
      <rect x={420} y={240} width={34} height={44} rx={8} fill="#111827" />
      <circle cx={312} cy={358} r={7} fill="#cbd5e1" />
      {!laser && <TubeView clear={ok('tube')} />}

      {!laser && (
        <>
          <g>
            <rect
              x={370}
              y={350}
              width={36}
              height={28}
              rx={11}
              fill="#cbd5e1"
              stroke="#64748b"
              strokeWidth={2}
            />
            <path d="M388 378 q-8 16 4 26" stroke="#7dd3fc" strokeWidth={3} fill="none" />
            <text
              x={442}
              y={372}
              fill={ok('device') ? '#6ee7b7' : '#fca5a5'}
              fontSize={14}
              fontWeight={700}
            >
              {ok('device') ? 'Therapies off' : 'Therapies on'}
            </text>
          </g>
          {ok('pad') ? (
            <path
              d="M574 370 L640 384 L636 412 L570 402 Z"
              fill="#e5edf2"
              stroke="#94a3b8"
              strokeWidth={2}
            />
          ) : (
            <g>
              <path
                d="M574 370 L612 378 L608 408 L570 402 Z"
                fill="#e5edf2"
                stroke="#94a3b8"
                strokeWidth={2}
              />
              <path
                d="M612 378 C626 376 640 362 644 344 L648 372 C644 392 628 404 608 408 Z"
                fill="#f59e0b"
                stroke="#b45309"
                strokeWidth={2}
              />
            </g>
          )}
          <path
            d="M636 398 C668 402 646 380 660 372"
            fill="none"
            stroke="#64748b"
            strokeWidth={4}
          />
        </>
      )}

      {/* Side table with saline */}
      <rect x={500} y={330} width={82} height={7} rx={3} fill="url(#room-steel)" />
      <path d="M512 300 h38 l-5 30 h-28 Z" fill="#e2f3fa" opacity={0.95} />
      <path d="M514 308 h34 l-4 20 h-26 Z" fill="#8fd0ea" />
      <text x={531} y={295} textAnchor="middle" fill="#e2e8f0" fontSize={12} fontWeight={600}>
        Saline
      </text>
      {items.map(({ id, name, unsafe }) => {
        const [x, y, w, h] = AREA[id]
        const seen = fixed.includes(id)
        const press = () => onPick(id)
        return (
          <g
            key={id}
            role="button"
            tabIndex={0}
            aria-label={`Check: ${name}`}
            aria-pressed={seen}
            className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-white [&:hover>rect]:stroke-cyan-200"
            onClick={press}
            onKeyDown={(event: KeyboardEvent) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              press()
            }}
          >
            <rect
              x={x}
              y={y}
              width={w}
              height={h}
              rx={10}
              fill="transparent"
              stroke={picked === id ? '#67e8f9' : seen ? '#34d399' : 'transparent'}
              strokeWidth={3}
            />
            {seen && (
              <g transform={`translate(${x + w - 4} ${y + 4})`}>
                <circle
                  r={12}
                  fill={unsafe ? '#059669' : '#475569'}
                  stroke="#fff"
                  strokeWidth={2}
                />
                <path d="M-5 0 L-1.5 4 L5.5 -4" stroke="#fff" strokeWidth={2.6} fill="none" />
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}
