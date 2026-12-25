export interface ReadyItem {
  id: string
  label: string
  value: string
  /** true when it has to be settled before the first drug */
  stop: boolean
  why: string
}

export const readyItems: ReadyItem[] = [
  {
    id: 'operator',
    label: 'Bronchoscopist',
    value: 'Scrubbing in the next room',
    stop: true,
    why: 'If the airway closes at induction, the barrel is the rescue. The person who can pass it stands at the head, barrel in hand, before the first drug.',
  },
  {
    id: 'barrels',
    label: 'Barrels on the table',
    value: 'Two bronchoscopes and a tracheoscope, telescope and suction tested',
    stop: false,
    why: 'A second, smaller size is what you need when the first will not pass the cords or the stenosis.',
  },
  {
    id: 'agent',
    label: 'Maintenance',
    value: 'Sevoflurane through the side port',
    stop: true,
    why: 'The barrel leaks. The dose becomes a guess, the patient may be aware, and the staff breathe the rest. Use propofol and remifentanil by vein.',
  },
  {
    id: 'line',
    label: 'IV line',
    value: 'Under the drape, infusions running',
    stop: true,
    why: 'With a paralytic on board, a disconnected line means a paralyzed patient who wakes up. Keep it in sight and watch a processed EEG (BIS 40–60).',
  },
  {
    id: 'circuit',
    label: 'Plan for ventilation',
    value: '“Jet, 50 psi, top open. I count the breaths and you call stop.”',
    stop: false,
    why: 'Both teams know the mode, who watches the chest, and who can stop. That is the conversation to have aloud.',
  },
  {
    id: 'oxygen',
    label: 'Laser planned',
    value: 'Jet gas set to 100% oxygen, no blender',
    stop: true,
    why: 'Air drawn into the jet still leaves the trachea at about 80–90% oxygen. Blend the jet gas to 40% or less, or change to a closed circuit.',
  },
  {
    id: 'saline',
    label: 'Fire plan',
    value: 'Open bowl of saline and a syringe on the table',
    stop: false,
    why: 'In an airway fire the saline goes in at the same moment as the gases go off. It has to be within reach.',
  },
  {
    id: 'co2',
    label: 'CO₂ monitoring',
    value: 'Transcutaneous sensor on, end-tidal line on standby',
    stop: false,
    why: 'With an open circuit the end-tidal value means little. A skin sensor or arterial gases show the trend.',
  },
]

export interface Role {
  id: string
  short: string
  name: string
  task: string
  x: number
  y: number
}

export const roles: Role[] = [
  {
    id: 'operator',
    short: 'Bronchoscopist',
    name: 'Bronchoscopist',
    x: 50,
    y: 8,
    task: 'Directly behind the head. Owns the barrel and says aloud when gas may go in: “Holes below the cords, ventilate.”',
  },
  {
    id: 'anesthesia',
    short: 'Anesthesia',
    name: 'Anesthesiologist',
    x: 18,
    y: 34,
    task: 'Only anesthesia: infusions, paralytic, jet and monitors. Watches each side of the chest rise and fall. Can stop the procedure at any time.',
  },
  {
    id: 'assistant',
    short: 'Assistant',
    name: 'Bronchoscopy assistant',
    x: 82,
    y: 26,
    task: 'Knows every part of the set. Hands over forceps, suction and the next barrel without being asked, and keeps count of the gauze packs.',
  },
  {
    id: 'screen',
    short: 'Screen',
    name: 'The shared screen',
    x: 50,
    y: 92,
    task: 'Beyond the patient’s chest, where both teams see the same picture. Anesthesia sees why the saturation is about to fall.',
  },
  {
    id: 'runner',
    short: 'Circulator',
    name: 'Circulator',
    x: 82,
    y: 66,
    task: 'Fetches, calls for help, and knows where the CO₂ extinguisher, the chest-tube set and the room’s gas shut-off are.',
  },
]

/** Two published ways to induce a patient whose airway is nearly closed. */
export const schools = [
  {
    id: 'breathing',
    title: 'Keep the patient breathing',
    points: [
      'Position of comfort, often semi-upright.',
      'Titrated induction; no paralytic until the airway is secured.',
      'Muscle tone and negative pressure help hold the airway open.',
    ],
  },
  {
    id: 'staged',
    title: 'Prove each step, then paralyze',
    points: [
      'Slow propofol, semi-sitting. Gentle mask breaths at 8–10/min with a long expiration.',
      'A paralytic only after expired volume shows that ventilation works.',
      'Then the barrel, past the narrowing.',
    ],
  },
]
