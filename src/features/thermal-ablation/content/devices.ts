import type { DecisionOption } from '@/features/procedure-course/course'

import type { DeviceSetup, DeviceState } from '../engine/device'
import type { Said } from './verdicts'

/** What has just happened to this patient, worst first. */
export function deviceVerdict(
  { kind, dependent, plan }: DeviceSetup,
  { shocks, since, pause, noise }: DeviceState,
  down: boolean,
): Said {
  if (shocks > 0)
    return {
      text: 'The defibrillator took the noise for fibrillation and shocked a heart that did not need it. Shorter bursts are not a plan: switch its therapies off first.',
      tone: 'bad',
    }
  if (since > 1.8)
    return {
      text: 'No pulse. The device takes the noise for heartbeats and holds back its pacing. Let go of the pedal.',
      tone: 'bad',
    }
  if (pause > 1.8)
    return {
      text:
        plan === 'magnet' && kind === 'icd'
          ? 'A magnet on a defibrillator stops the shocks and nothing else. It does not make the device pace. This patient needs it reprogrammed.'
          : 'The heart stopped for as long as you held the pedal. This patient needs asynchronous pacing before you start.',
      tone: 'bad',
    }
  if (down && noise > 5)
    return {
      text: 'More than 5 seconds. Let go, and leave several seconds between bursts.',
      tone: 'bad',
    }
  if (down)
    return {
      text: 'The ECG is unreadable while current flows. The pulse waveform tells you that the heart beats.',
      tone: 'plain',
    }
  if (plan === 'program')
    return {
      text: dependent
        ? 'Reprogrammed: it paces at a fixed rate and ignores the noise. Restore it before the patient leaves the monitor.'
        : 'Reprogrammed: therapies are off. Keep an external defibrillator at hand and restore it afterwards.',
      tone: 'good',
    }
  if (plan === 'magnet' && kind === 'pacemaker')
    return {
      text: 'Most pacemakers pace at a fixed rate while the magnet is on. Some do so for only ten beats, and a leadless one may not respond at all: check the model first.',
      tone: 'good',
    }
  if (plan === 'magnet')
    return {
      text: 'The magnet holds back shocks for as long as it stays in place. Pacing is unchanged.',
      tone: 'plain',
    }
  return { text: 'Hold the pedal and watch the pulse, not the ECG.', tone: 'plain' }
}

export const devicesCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'A patient with complete heart block and a defibrillator that paces every beat needs argon in the left main bronchus. What makes this safe?',
  options: [
    {
      text: 'Tape a magnet over the generator, which makes it pace at a fixed rate',
      why: 'True of most pacemakers, not of a defibrillator. The magnet stops shocks only. Noise can still hold back pacing, and this heart has no beat of its own.',
    },
    {
      text: 'Reprogram it: asynchronous pacing, therapies off, defibrillator in the room',
      why: 'Both hazards are covered. Follow the pulse waveform, keep bursts short, and restore the settings before monitoring ends.',
    },
    {
      text: 'Use argon rather than contact cautery, since the probe touches nothing',
      why: 'Argon plasma is monopolar. The current runs through the chest to the pad exactly as it does with a probe.',
    },
    {
      text: 'Put the pad on the left shoulder, close to the generator',
      why: 'That draws the current across the generator and its lead. The pad belongs where the path stays away from both.',
    },
  ],
  answer: 1,
}
