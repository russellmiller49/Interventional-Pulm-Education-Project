import { readFileSync } from 'node:fs'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'

import { goodSite, readSite } from '../console/Ultrasound'
import { judgeBite } from '../content/bites'
import { chests } from '../content/chests'
import { diagnosed, patients } from '../content/patients'
import { scanPatients } from '../content/scans'
import { Anatomy } from '../engine/anatomy'
import { castAdhesions, onPlaque } from '../engine/disease'
import { BARE, nameAt } from '../engine/naming'
import { OPENED, pocketAt, septumHeight, septumSheet } from '../engine/pockets'
import {
  findView,
  optics,
  type ScopeKind,
  type ScopePose,
  START_POSE as START,
} from '../engine/scope'
import {
  type Bite,
  coated,
  Session,
  SURVEY,
  SURVEY_GOALS,
  surveyed,
  TALC,
  TALC_ZONES,
} from '../engine/session'
import { add, cross, distance, dot, scale, sub, unit, type Vec3 } from '../engine/vec'

const assets = path.join(process.cwd(), 'public/medical-thoracoscopy/v1')
const json = (name: string) => JSON.parse(readFileSync(path.join(assets, name), 'utf8'))
const packed = readFileSync(path.join(assets, 'fields.bin'))
const bytes = packed[0] === 0x1f ? gunzipSync(packed) : packed
const anatomy = new Anatomy(
  json('surface.json'),
  json('fields.json'),
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer,
)

const run = (session: Session, seconds: number) => {
  for (let i = 0; i < seconds * 30; i += 1) session.advance(1 / 30)
}

describe('the chest', () => {
  it('has the diaphragm under the low ports and away from the high ones', () => {
    const height = (space: number) => anatomy.port(space, 'mid-axillary').diaphragm
    expect(height(5)).toBeGreaterThan(height(6))
    expect(height(6)).toBeGreaterThan(height(7))
  })

  it('gives every patient with room at least one good site, and the small effusion none', () => {
    const good = (scan: (typeof scanPatients)[number]['scan']) =>
      anatomy.data.ports.filter((port) =>
        goodSite(readSite(anatomy, scan, anatomy.port(port.space, port.line))),
      ).length
    for (const { id, scan } of scanPatients)
      expect({ id, some: good(scan) > 0 }).toEqual({ id, some: id !== 'small' })
    for (const { id, scan } of patients)
      expect({ id, some: good(scan) > 0 }).toEqual({ id, some: true })
  })
})

describe('driving', () => {
  it('stops at tissue instead of passing through it', () => {
    const session = new Session(anatomy, chests.healthy)
    for (let i = 0; i < 80; i += 1) session.push(5)
    const { p } = session.optics()
    expect(anatomy.wall(p)).toBeLessThan(0.5)
    expect(anatomy.lung(p, session.open)).toBeGreaterThan(-0.5)
  })

  it('draws the scope back when the lung comes up', () => {
    const session = new Session(anatomy, chests.healthy)
    session.push(20)
    const before = session.pose.depth
    session.setOpen(0.92)
    run(session, 8)
    expect(session.open).toBeGreaterThan(0.85)
    expect(session.pose.depth).toBeLessThan(before)
  })

  it('holds a trapped lung down', () => {
    const session = new Session(anatomy, chests.mesothelioma)
    session.setOpen(0.92)
    run(session, 8)
    expect(session.open).toBeLessThan(0.5)
  })
})

describe('the survey', () => {
  it.each(['rigid-30', 'semi-rigid'] as const)('can be completed with the %s scope', (kind) => {
    const session = new Session(anatomy, chests.healthy, { kind })
    for (const zone of SURVEY) {
      for (let i = 0; i < 80 && surveyed(session.snapshot().seen, zone) < 1; i += 1) {
        const missed = session.missed(zone)
        if (!missed) break
        session.place(missed.pose)
        session.survey()
        session.survey()
      }
      expect({ zone, done: session.seenShare()[zone] >= SURVEY_GOALS[zone] }).toEqual({
        zone,
        done: true,
      })
    }
  })
})

describe('biopsies', () => {
  const place = { id: 'rib', name: '7th rib' } as Bite['place']
  const bite = { part: 'wall', overRib: true, bundle: 12, lesion: true, place } as unknown as Bite

  it('accepts pleura over the flat of a rib only', () => {
    expect(judgeBite(bite).good).toBe(true)
    for (const change of [
      { part: 'lung' },
      { part: 'diaphragm' },
      { part: 'mediastinum' },
      { overRib: false },
      { bundle: 3 },
      { place: { id: 'sympathetic', name: 'Sympathetic chain' } },
      { place: { id: 'internal-thoracic', name: 'Internal thoracic vessels' } },
      { plaque: true, lesion: null },
    ])
      expect(judgeBite({ ...bite, ...change } as Bite).good).toBe(false)
  })

  it('sends the learner away from the spine', () => {
    expect(judgeBite({ ...bite, nearSpine: true }).text).toMatch(/6 cm of the spine/)
    const wall = anatomy.samples.filter(({ part }) => part === 'wall')
    const bare = wall.filter((s) => nameAt(anatomy, s, 0).id === 'bundle')
    expect(bare.length).toBeGreaterThan(20)
    expect(Math.max(...bare.map(({ p }) => anatomy.wallT(p)))).toBeLessThan(BARE)
  })

  it('paints plaque on part of the wall and leaves red pleura on ribs beside it', () => {
    const rib = anatomy.samples.filter(({ p, part }) => part === 'wall' && anatomy.overRib(p))
    const share = rib.filter(({ p }) => onPlaque(p, 0.75)).length / rib.length
    expect(share).toBeGreaterThan(0.08)
    expect(share).toBeLessThan(0.6)
    expect(rib.some(({ p }) => onPlaque(p, 0))).toBe(false)
  })

  it('leaves safe deposits to biopsy in every patient whose diagnosis needs one', () => {
    for (const { id, chest, needs } of patients) {
      if (!needs.onDeposit) continue
      const session = new Session(anatomy, chest, { kind: 'rigid-30' })
      session.showcase()
      const safe = session.lesions.filter(({ p, zone }) => {
        if (zone === 'mediastinum' || zone === 'diaphragm') return false
        const sample = anatomy.samples.reduce((a, b) =>
          Math.hypot(a.p[0] - p[0], a.p[1] - p[1], a.p[2] - p[2]) <
          Math.hypot(b.p[0] - p[0], b.p[1] - p[1], b.p[2] - p[2])
            ? a
            : b,
        )
        return sample.part === 'wall' && sample.rib > 0
      })
      expect({ id, some: safe.length > 0 }).toEqual({ id, some: true })
    }
  })
})

describe('the choice of scope', () => {
  const at = (kind: ScopeKind, chest: (typeof patients)[number]['chest'], onLesion: boolean) => {
    const session = new Session(anatomy, { ...chest, fluid: undefined }, { kind })
    const sites = onLesion
      ? session.lesions.filter(({ zone }) => zone === 'posterior' || zone === 'lateral')
      : anatomy.samples.filter(({ part, p, zone }) => {
          if (part !== 'wall' || !anatomy.overRib(p)) return false
          return zone === 'posterior' || zone === 'lateral'
        })
    session.setTool('forceps')
    const take = (want: number) => {
      for (const site of sites) {
        if (session.bites.length >= want) break
        const pose = session.poseFor(site, 34)
        if (!pose) continue
        session.place(pose)
        if (!session.canBite || session.hit?.part !== 'wall') continue
        if (Boolean(session.hit.lesion) === onLesion) session.bite()
      }
      return session.bites
    }
    return take
  }
  const pipefitter = patients.find(({ id }) => id === 'pipefitter')!

  it('takes larger samples with the rigid scope, and more of them with fat', () => {
    const rigid = at('rigid-30', pipefitter.chest, true)(8)
    const small = at('semi-rigid', pipefitter.chest, true)(8)
    expect([rigid.length, small.length]).toEqual([8, 8])
    expect(Math.min(...rigid.map(({ mm }) => mm))).toBeGreaterThan(
      Math.max(...small.map(({ mm }) => mm)),
    )
    const fat = (bites: Bite[]) => bites.filter((bite) => bite.fat).length
    expect([fat(rigid), fat(small)]).toEqual([5, 3])
  })

  it('brings out nothing when small forceps meet thick, firm pleura', () => {
    expect(at('semi-rigid', pipefitter.chest, false)(1)[0].mm).toBe(0)
    expect(at('rigid-30', pipefitter.chest, false)(1)[0].mm).toBeGreaterThan(8)
    expect(at('semi-rigid', chests.pleuritis, false)(1)[0].mm).toBeGreaterThan(2)
  })

  it('needs more bites with the small forceps where the diagnosis needs tissue', () => {
    const place = { id: 'rib', name: '7th rib' } as Bite['place']
    const good = { part: 'wall', overRib: true, bundle: 12, lesion: {}, place, mm: 5, fat: true }
    const bites = (n: number, forceps: Bite['forceps']) =>
      Array.from({ length: n }, () => ({ ...good, forceps }) as unknown as Bite)
    for (const patient of patients) {
      const { samples, small = samples } = patient.needs
      expect(diagnosed(patient, [])).toBe(false)
      expect(diagnosed(patient, bites(Math.max(samples, 2), 'rigid'))).toBe(true)
      expect(diagnosed(patient, bites(Math.max(small, 2), 'flexible'))).toBe(true)
      if (small > samples) expect(diagnosed(patient, bites(samples, 'flexible'))).toBe(false)
    }
    const shallow = bites(6, 'rigid').map((bite) => ({ ...bite, fat: false }))
    expect(diagnosed(pipefitter, shallow)).toBe(false)
  })
})

describe('talc poudrage', () => {
  const ready = (kind: ScopeKind, chest = chests.healthy as (typeof patients)[number]['chest']) => {
    const session = new Session(anatomy, chest, { kind })
    session.giveAnalgesia()
    session.setTool('talc')
    return session
  }
  const spray = (session: Session, seconds: number) => {
    session.trigger(true)
    run(session, seconds)
    session.trigger(false)
  }

  it.each(['rigid-30', 'semi-rigid'] as const)(
    'covers every region with one 4 g bottle through the %s scope',
    (kind) => {
      const session = ready(kind)
      for (const zone of TALC_ZONES)
        for (let i = 0; i < 9 && coated(session.talcShare().dust, zone) < 1; i += 1) {
          const bare = session.bare(zone)
          if (!bare) break
          session.place(bare.pose)
          spray(session, 0.7)
          run(session, 1.2)
        }
      const { dust, heaped } = session.talcShare()
      expect(TALC_ZONES.filter((zone) => coated(dust, zone) < 1)).toEqual([])
      expect(heaped).toBeLessThan(0.02)
      expect(session.talcUsed).toBeLessThanOrEqual(TALC.grams)
    },
  )

  it('leaves regions bare, cakes and whites out when the scope never moves', () => {
    const session = ready('rigid-30')
    session.place(session.showcase()!)
    spray(session, 20)
    expect(session.talcUsed).toBe(TALC.grams)
    const { dust, heaped } = session.talcShare()
    expect(dust.apex).toBeLessThan(0.1)
    expect(heaped).toBeGreaterThan(0.04)
    const again = ready('rigid-30')
    again.place(again.showcase()!)
    spray(again, 6)
    expect(again.haze).toBeGreaterThan(0.6)
    run(again, 12)
    expect(again.haze).toBeLessThan(0.1)
  })

  it('does not reach pleura under fluid', () => {
    const session = ready('rigid-30', { fluid: { ml: 900, colour: '#c79a45', clear: 0.03 } })
    spray(session, 5)
    run(session, 8)
    const under = anatomy.samples.flatMap(({ p }, i) =>
      p[0] > session.level ? [session.talc[i]] : [],
    )
    expect(under.length).toBeGreaterThan(100)
    expect(Math.max(...under)).toBe(0)
  })

  it('stops for pain when no analgesia was given', () => {
    const session = new Session(anatomy, chests.healthy, { kind: 'rigid-30' })
    session.setTool('talc')
    spray(session, 4)
    expect(session.talcUsed).toBeLessThan(0.4)
    expect(session.snapshot().talcNote).toBe('pain')
    session.giveAnalgesia()
    expect(session.snapshot()).toMatchObject({ talcNote: null, hurt: true })
  })
})

describe('adhesions', () => {
  const stuck = patients.find(({ id }) => id === 'stuck')!
  const session = (space: number, line: 'mid-axillary' | 'posterior axillary') =>
    new Session(anatomy, stuck.chest, { kind: 'rigid-30', port: anatomy.port(space, line) })

  it('run from the chest wall to the lung', () => {
    for (const { cords, veils } of session(4, 'posterior axillary').adhesions) {
      const wall = [...cords.flatMap((c) => [c.a, ...c.wallRoots]), ...veils.flatMap((v) => v.wall)]
      const lung = [...cords.flatMap((c) => [c.b, ...c.lungRoots]), ...veils.flatMap((v) => v.lung)]
      expect(Math.max(...wall.map((p) => Math.abs(anatomy.wall(p))))).toBeLessThan(1.5)
      expect(Math.max(...lung.map((p) => Math.abs(anatomy.lung(p, 0))))).toBeLessThan(1.5)
    }
  })

  it('hang where the scan shows lung that does not slide', () => {
    const { adhesions } = session(4, 'posterior axillary')
    const sites = (stuck.scan.stuck ?? []).map(({ space, line }) => anatomy.port(space, line).p)
    expect(adhesions).toHaveLength(sites.length)
    for (const { cords } of adhesions) {
      const gaps = sites.map((p) => Math.min(...cords.map(({ a }) => distance(a, p))))
      expect(Math.min(...gaps)).toBeLessThan(24)
    }
  })

  it('leave every port that the scan calls good clear', () => {
    const good = anatomy.data.ports.filter((port) => goodSite(readSite(anatomy, stuck.scan, port)))
    expect(good.length).toBeGreaterThan(0)
    for (const port of good) {
      const { adhesions } = new Session(anatomy, stuck.chest, { port })
      const near = Math.min(
        ...adhesions.flatMap(({ cords }) => cords.map(({ a }) => distance(a, port.p))),
      )
      expect({ port: `${port.space} ${port.line}`, clear: near > 15 }).toEqual({
        port: `${port.space} ${port.line}`,
        clear: true,
      })
    }
  })

  it('are named when they cross the middle of the picture', () => {
    const { adhesions } = session(4, 'posterior axillary')
    const { a, b } = adhesions[0].cords[2]
    const middle = scale(add(a, b), 0.5)
    const from = add(middle, [0, 40, 0])
    const met = castAdhesions(anatomy, adhesions, 0, from, [0, -1, 0], 120)
    expect(met).not.toBeNull()
    expect(met!).toBeLessThan(42)
    expect(castAdhesions(anatomy, adhesions, 0, from, [0, 1, 0], 5)).toBeNull()
  })
})

describe('fluid in pockets', () => {
  const septated = patients.find(({ id }) => id === 'septated')!
  const { septa, ml } = septated.chest.pockets!
  const enter = (kind: ScopeKind) => {
    const port = anatomy.port(5, 'mid-axillary')
    const session = new Session(anatomy, septated.chest, { kind, port })
    session.still = true
    session.setTool('forceps')
    return session
  }
  /** Works along a septum from the port until it gives way. */
  const open = (session: Session, k: number) => {
    const pockets = session.pockets!
    const rows = septumSheet(anatomy, septa[k], 0)
    let passes = 0
    for (const j of [9, 7, 5, 3])
      for (let i = 0; i + 1 < rows.length && pockets.torn[k] < OPENED; i += 4) {
        const p = rows[i][j]
        if (p[0] > session.levelAt(session.port.p) - 4 || pockets.gone(k, p)) continue
        const n = unit(cross(sub(rows[i + 1][j], p), sub(rows[i][j + 1], p)))
        const facing = dot(n, sub(session.port.p, p)) < 0 ? scale(n, -1) : n
        const pose = findView(anatomy, session.port, session.kind, { p, n: facing }, 0, 32)
        if (!pose) continue
        session.place(pose)
        if (!session.canTear) continue
        session.tear()
        passes += 1
      }
    return passes
  }

  /** Suction at the lowest point the scope can reach in the pocket under the port. */
  const suckDeep = (session: Session) => {
    const { port, kind } = session
    const inside = add(port.p, port.inward, 6)
    const tip = (pose: ScopePose) => optics(port, kind, pose).p
    let deepest = START
    for (let along = -48; along <= 48; along += 8)
      for (let across = -40; across <= 40; across += 8)
        for (let depth = 40; depth <= 190; depth += 8) {
          const pose = { ...START, along, across, depth }
          const at = tip(pose)
          if (at[0] < tip(deepest)[0] || anatomy.wall(at) > -4 || anatomy.lung(at, 0) < 4) continue
          if (!anatomy.clear(inside, at, 0) || session.pockets!.between(inside, at)) continue
          deepest = pose
        }
    session.setTool('suction')
    session.place(deepest)
    session.trigger(true)
    run(session, 14)
    session.trigger(false)
  }

  it('scans as septa in the same places as in the chest', () => {
    expect(septated.scan.septa).toBe(septa)
    for (const [k, septum] of septa.entries())
      for (const p of septumSheet(anatomy, septum, 0).flat()) {
        expect(p[1]).toBeCloseTo(septumHeight(septum, p[0], p[2]))
        expect(pocketAt(septa, add(p, [0, 1, 0]))).toBe(k)
        expect(pocketAt(septa, add(p, [0, -1, 0]))).toBe(k + 1)
      }
  })

  it('counts passes made against the lung', () => {
    const { pockets } = enter('rigid-0')
    const wide = (line: Vec3[]) => distance(line[0], line.at(-1)!)
    const [row] = septumSheet(anatomy, septa[0], 0).sort((a, b) => wide(b) - wide(a))
    pockets!.tear(0, row[6], 16)
    expect(pockets!.close).toBe(0)
    pockets!.tear(0, row[0], 16)
    expect(pockets!.close).toBe(1)
  })

  it('has room for its fluid in every pocket', () => {
    ml.forEach((share, k) =>
      expect(
        anatomy.volume(
          anatomy.info.origin[0],
          anatomy.basin((p) => pocketAt(septa, p) === k),
        ),
      ).toBeGreaterThan(share),
    )
  })

  it('empties only the pocket the suction is in', () => {
    const session = enter('rigid-0')
    const home = session.pockets!.at(session.port.p)
    expect(home).toBe(session.pockets!.largest)
    suckDeep(session)
    expect(session.pockets!.ml[home]).toBe(0)
    ml.forEach((share, k) => k !== home && expect(session.pockets!.ml[k]).toBe(share))
    expect(session.walled).toBe(true)
  })

  it('keeps the scope out of a closed pocket, and its pleura unseen', () => {
    const session = enter('rigid-0')
    for (let i = 0; i < 60; i += 1) {
      session.aim(0, 2)
      session.push(2)
      expect(session.pockets!.at(session.optics().p)).toBe(1)
    }
    run(session, 0.3)
    expect(session.snapshot().seen.apex).toBe(0)
    expect(session.pockets!.met).toBe(true)
  })

  it.each(['rigid-30', 'semi-rigid'] as const)(
    'opens, drains and shows all of the pleura with the %s scope',
    (kind) => {
      const session = enter(kind)
      session.setOpen(1)
      expect(session.openGoal).toBeLessThan(0.4)
      const passes = septa.map((_, k) => open(session, k))
      for (const n of passes) {
        expect(n).toBeGreaterThan(1)
        expect(n).toBeLessThan(12)
      }
      expect(session.pockets!.met).toBe(true)
      expect(session.pockets!.close).toBe(0)
      expect(session.walled).toBe(false)
      session.setOpen(0)
      run(session, 4)
      suckDeep(session)
      expect(session.fluid).toBe(0)
      for (const zone of SURVEY)
        for (let i = 0; i < 12 && surveyed(session.snapshot().seen, zone) < 1; i += 1) {
          const next = session.missed(zone)
          if (!next) break
          session.place(next.pose)
        }
      expect(SURVEY.filter((zone) => surveyed(session.snapshot().seen, zone) < 1)).toEqual([])
    },
  )
})
