import { readFileSync } from 'node:fs'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'

import { goodSite, readSite } from '../console/Ultrasound'
import { judgeBite } from '../content/bites'
import { chests } from '../content/chests'
import { patients } from '../content/patients'
import { scanPatients } from '../content/scans'
import { Anatomy } from '../engine/anatomy'
import { onPlaque } from '../engine/disease'
import { BARE, nameAt } from '../engine/naming'
import { type Bite, Session, SURVEY, SURVEY_GOALS, surveyed } from '../engine/session'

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
