import { restPose } from '../airway/pose'
import { scopeRoute } from '../airway/route'
import { add, unit } from '../airway/space'
import { simPatients } from '../sim/patients'
import { GOAL, type Hit, Session, type SimInput } from '../sim/session'
import { Tumor } from '../tissue/tumor'

const tumors = new Map(simPatients.map((p) => [p.id, new Tumor(p.tumor, 1)]))
const start = (id: string) => {
  const patient = simPatients.find((p) => p.id === id)!
  return new Session(patient, tumors.get(id)!)
}
const idle: SimInput = { tool: 'suction', hit: null, down: false, dial: 30 }
const run = (session: Session, seconds: number, input: Partial<SimInput>) => {
  for (let t = 0; t < seconds; t += 0.05)
    session.tick(0.05, { ...idle, dial: session.patient.dial, ...input })
}
/** The nearest tumor in view, looking a little to each side of straight ahead. */
const aim = (session: Session): Hit | null => {
  const p = scopeRoute(session.site, { ...restPose, cam: session.pose.cam })(0)
  let best: Hit | null = null
  let nearest = 99
  for (let i = -5; i <= 5; i += 1)
    for (let j = -5; j <= 5; j += 1) {
      const hit = session.look(p.at, unit(add(add(p.along, p.left, i * 0.12), p.front, j * 0.12)))
      const d = hit ? Math.hypot(...add(hit.seen, p.at, -1)) : 99
      if (hit?.kind === 'tumor' && d < nearest) {
        nearest = d
        best = hit
      }
    }
  return best
}
const press = (session: Session, tool: 'forceps' | 'cryo', hit: Hit | null, hold: number) => {
  run(session, hold, { tool, down: true, hit })
  run(session, 2.4, { tool, hit })
}

describe('debulking simulator', () => {
  it('starts every patient with a blocked airway that is safe to work in', () => {
    for (const { id } of simPatients) {
      const session = start(id)
      expect([id, session.openAtStart < 0.42]).toEqual([id, true])
      expect([id, session.spo2 > 88]).toEqual([id, true])
      expect(aim(session)).not.toBeNull()
    }
  })

  it('opens the trachea with one pass of the barrel, which also slows the bleeding', () => {
    const session = start('trachea')
    run(session, 10, { tool: 'barrel', down: true })
    expect(session.open).toBeGreaterThan(GOAL)
    expect(session.notes.has('cored')).toBe(true)
    expect(session.bleeding).toBeGreaterThan(0.01)
    session.finish(false)
    expect(session.report().good.join(' ')).toMatch(/lumen is open/)
  })

  it('lights a fire when argon is used before the oxygen has washed out, and not after', () => {
    const early = start('vascular')
    run(early, 0.2, { tool: 'apc', down: true, hit: aim(early) })
    expect(early.ending).toBe('fire')
    const late = start('vascular')
    run(late, 16, { dial: 30 })
    expect(late.oxygen.expired).toBeLessThan(40)
    run(late, 1.5, { tool: 'apc', down: true, hit: aim(late), dial: 30 })
    expect(late.ending).toBeNull()
    expect(late.notes.has('heat')).toBe(true)
  })

  it('bleeds much less from a surface that was sealed first', () => {
    const raw = start('vascular')
    press(raw, 'forceps', aim(raw), 0.1)
    const sealed = start('vascular')
    run(sealed, 16, { dial: 30 })
    const place = aim(sealed)
    run(sealed, 1.6, { tool: 'apc', down: true, hit: place, dial: 30 })
    press(sealed, 'forceps', place, 0.1)
    expect(raw.lost).toBeGreaterThan(0.05)
    expect(sealed.lost).toBeLessThan(raw.lost * 0.4)
  })

  it('needs time to freeze on, then takes more than forceps do', () => {
    const session = start('oxygen')
    const place = aim(session)
    press(session, 'cryo', place, 0.6)
    expect(session.carved.left()).toBe(1)
    expect(session.notes.has('slipped')).toBe(true)
    press(session, 'cryo', place, 4)
    const cold = 1 - session.carved.left()
    const other = start('oxygen')
    press(other, 'forceps', aim(other), 0.1)
    expect(1 - other.carved.left()).toBeGreaterThan(0)
    expect(cold).toBeGreaterThan(2 * (1 - other.carved.left()))
  })

  it('makes heat impossible for the patient who cannot do without oxygen', () => {
    const lean = start('oxygen')
    run(lean, 30, { dial: 35 })
    expect(lean.spo2).toBeLessThan(85)
    const rich = start('oxygen')
    run(rich, 30, { dial: 60 })
    expect(rich.spo2).toBeGreaterThan(89)
  })

  it('refuses to work blind until the blood is cleared', () => {
    const session = start('oxygen')
    session.pool = 0.5
    run(session, 0.2, { tool: 'forceps', down: true, hit: aim(session) })
    expect(session.act).toBeNull()
    expect(session.notes.has('blind')).toBe(true)
    run(session, 3, { tool: 'suction', down: true })
    expect(session.blind).toBe(false)
  })

  it('counts injury to the wall, and ends when there is a hole', () => {
    const session = start('trachea')
    const p = scopeRoute(session.site, session.pose)(0)
    const wall = session.look(p.at, unit(add(p.along, p.front, 1.4)))!
    expect(wall.kind).toBe('wall')
    for (let i = 0; i < 4; i += 1) {
      expect(session.ending).toBeNull()
      session.pool = 0
      press(session, 'forceps', wall, 0.1)
    }
    expect(session.ending).toBe('hole')
  })

  it('leaves the mixed tumor narrow until a stent holds the wall', () => {
    const session = start('mixed')
    let freezes = 0
    for (let i = 0; i < 40 && session.open < 0.42; i += 1) {
      session.pool = 0
      session.wallHits = 0
      const hit = aim(session)
      if (hit) press(session, 'cryo', hit, 2.6)
      if (hit) freezes += 1
      session.drive(1)
    }
    const before = session.open
    expect(freezes).toBeLessThan(26)
    expect(before).toBeGreaterThan(session.openAtStart)
    expect(before).toBeLessThan(GOAL + 0.1)
    session.finish(true)
    expect(session.open).toBeGreaterThan(before)
    expect(session.open).toBeGreaterThan(GOAL)
  })

  it('keeps a stent from opening in a lumen that was not cleared', () => {
    const session = start('mixed')
    session.finish(true)
    expect(session.open).toBeLessThan(GOAL)
  })
})
