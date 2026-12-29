import type { Connection, FaultId, LandmarkId, NextMove } from '../sim/trainer'

export const landmarkNames: { id: LandmarkId; name: string }[] = [
  { id: 'uvula', name: 'Uvula' },
  { id: 'epiglottis', name: 'Epiglottis' },
  { id: 'arytenoids', name: 'Arytenoids' },
  { id: 'cords', name: 'Vocal cords' },
  { id: 'trachea', name: 'Tracheal rings' },
]

export const faults: Record<FaultId, { title: string; fix: string; lesson: string }> = {
  palate: {
    title: 'The tip presses on the palate',
    fix: 'You are pushing without lowering the handle. Withdraw a little, bring the handle down, then advance.',
    lesson: 'Lower the handle as you advance, never after.',
  },
  'back-wall': {
    title: 'The tip digs into the back wall of the pharynx',
    fix: 'Red wall fills the view. Withdraw and bring the handle further down.',
    lesson: 'This is where a blind push tears mucosa.',
  },
  tongue: {
    title: 'The tip digs into the tongue',
    fix: 'The handle is too low for this depth. Withdraw, or raise the handle.',
    lesson: 'Follow the tongue; do not lead it.',
  },
  teeth: {
    title: 'You are levering on the teeth',
    fix: 'Bring the handle back up and use Lift. The view should open because the tongue moves, not because the teeth do.',
    lesson: 'Upper incisors are the teeth that break.',
  },
  'epiglottis-over': {
    title: 'The epiglottis is folded in front of the lip',
    fix: 'Pale tissue covers the view. Withdraw until it springs free, put the lip at 12 o’clock and go beneath it.',
    lesson: 'The lip has to face forward to pick it up.',
  },
  'behind-larynx': {
    title: 'You are behind the larynx, at the esophagus',
    fix: 'Withdraw slowly until the epiglottis drops into view, then lift.',
    lesson: 'Smooth mucosa without a landmark means too deep and too far back.',
  },
  cord: {
    title: 'The lip lies across the cords',
    fix: 'Withdraw a little and turn the lip to 3 o’clock, so that the bevel is parallel to the opening.',
    lesson: 'An unturned lip tears a cord or dislocates an arytenoid.',
  },
  'too-deep': {
    title: 'The lip is on the carina',
    fix: 'Withdraw a few centimeters above the carina before you ventilate.',
    lesson: 'From here a jet fills one lung.',
  },
}

export const hints: Record<NextMove, string> = {
  withdraw: 'Withdraw until the contact is gone.',
  'enter-more': 'Advance along the tongue, still upright, until you are 2 to 3 cm past the teeth.',
  'lower-handle': 'Lower the handle toward the trachea, a little at a time.',
  'raise-handle': 'The handle is ahead of the tip. Raise it a little, then advance.',
  advance: 'The line is good. Advance to the next landmark.',
  'lip-front': 'Bring the lip to 12 o’clock so that it can pick up the epiglottis.',
  lift: 'You are beneath the epiglottis. Lift, and level the barrel with the trachea.',
  'turn-lip': 'You are at the cords. Turn the lip to 3 o’clock.',
  'pass-cords': 'The bevel is parallel to the opening. Advance gently through the cords.',
  settle:
    'You are in the trachea. Go on until the side holes are below the cords and the tip is a few centimeters above the carina.',
  connect: 'Side holes are below the cords. Connect and ventilate.',
}

export const connections: Record<Connection, { title: string; text: string }> = {
  leak: {
    title: 'The chest does not rise',
    text: 'The tip is in the trachea, but the upper side holes are still above the cords and the breath escapes into the pharynx. Advance the barrel.',
  },
  'both-lungs': {
    title: 'Both sides of the chest rise',
    text: 'Side holes below the cords, tip above the carina.',
  },
  'not-in-trachea': {
    title: 'No chest movement',
    text: 'The barrel is not in the trachea yet. Do not ventilate here: gas goes into the stomach.',
  },
}
