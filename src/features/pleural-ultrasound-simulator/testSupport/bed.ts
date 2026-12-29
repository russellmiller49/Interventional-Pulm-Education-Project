import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

import { PATIENTS } from '../content/patients'
import type { LiveScan, PatientId, View } from '../content/types'
import type { AnatomyManifest } from '../engine/anatomy'
import { ANATOMY_URL, landOnSkin, SPINE_X } from '../engine/anatomy'
import { probeFrame, TRANSDUCERS } from '../engine/geometry'
import { BREATHING } from '../engine/motion'
import { readScan } from '../engine/readout'
import type { Patient } from '../engine/sampler'

export const ASSETS = path.join(process.cwd(), 'public', ANATOMY_URL)
const unpack = (name: string) =>
  new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(ASSETS, name))))

export const manifest = JSON.parse(
  fs.readFileSync(path.join(ASSETS, 'anatomy.json'), 'utf8'),
) as AnatomyManifest
const wall = unpack('wall.bin')
const fields = unpack('fields.bin')
const beds = new Map<PatientId, Patient>()

/** The patient the browser would load, read from the shipped files. */
export function bed(id: PatientId): Patient {
  const known = beds.get(id)
  if (known) return known
  const interior = unpack(`case-${id}.bin`)
  const patient = { manifest, wall, fields, interior, sweep: PATIENTS[id].fluid.sweep }
  beds.set(id, patient)
  return patient
}

/** A probe resting at a view, and what it shows over a breath. */
export function scanAt(
  id: PatientId,
  view: View,
  machine: { trace?: number; deep?: boolean; breathMm?: number } = {},
) {
  const patient = bed(id)
  const landing = landOnSkin(patient, view.at, view.into, 120)
  if (!landing) throw new Error('The probe misses the skin')
  const probe = TRANSDUCERS[view.probe]
  const { rotation, tilt = 0, rock = 0 } = view
  const frame = probeFrame({ ...landing, rotation, tilt, rock })
  const depthMm = (view.depthCm ?? probe.depthCm.start) * 10
  const read = (breathMm: number) => readScan(patient, frame, probe, depthMm, breathMm)
  const expiration = read(0)
  const scan: LiveScan = {
    now: machine.breathMm ? read(machine.breathMm) : expiration,
    expiration,
    inspiration: read(BREATHING[machine.deep ? 'deep' : 'quiet'].excursionMm),
    probe: view.probe,
    rotation,
    motionTrace: machine.trace !== undefined,
    traceBeam: machine.trace ?? view.traceBeam ?? 0,
    breath: machine.deep ? 'deep' : 'quiet',
    spineCm: Math.abs(landing.contact[0] - SPINE_X) / 10,
    side: landing.contact[0] < SPINE_X ? 'right' : 'left',
  }
  return { patient, probe, frame, scan }
}
