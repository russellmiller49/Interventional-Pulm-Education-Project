import type { ChestId } from './chests'

export interface Vitals {
  hr: number
  bp: string
  spo2: number
}

export interface TroubleStage {
  scene: string
  vitals: Vitals
  prompt: string
  options: { text: string; why: string }[]
  answer: number
}

export interface Trouble {
  id: string
  title: string
  chest: ChestId
  /** What the picture shows. */
  show: 'biopsy-bleed' | 'artery' | 'talc' | 'lung-up' | 'none'
  stages: TroubleStage[]
  /** What to take away. */
  rule: string
}

export const troubles: Trouble[] = [
  {
    id: 'ooze',
    title: 'A biopsy site bleeds',
    chest: 'metastases',
    show: 'biopsy-bleed',
    stages: [
      {
        scene: 'Dark blood wells up from the site you just sampled and runs down the wall.',
        vitals: { hr: 84, bp: '128/74', spo2: 95 },
        prompt: 'What do you do?',
        options: [
          {
            text: 'Watch it, suction it clear, and press with the closed forceps if it goes on',
            why: 'Slow oozing usually stops by itself. Seeing it stop is the point: do not turn the lens away.',
          },
          {
            text: 'Take the next sample somewhere else, and come back to this site at the end',
            why: 'If this is more than an ooze you lose the first minutes, and blood covers the view.',
          },
          {
            text: 'Take out the scope and put in the chest tube',
            why: 'You give up the one view that shows whether it is stopping.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'Pressure slows it, but it restarts each time you let go. Vital signs have not changed.',
        vitals: { hr: 90, bp: '124/72', spo2: 95 },
        prompt: 'What next?',
        options: [
          {
            text: 'Spray talc on it',
            why: 'Talc does not stop bleeding, and it hides the site.',
          },
          {
            text: 'Coagulate the point under direct vision',
            why: 'Have coagulation ready in the room before the first biopsy, for this moment.',
          },
          {
            text: 'Cut a larger piece to find the vessel',
            why: 'That opens the vessel further.',
          },
        ],
        answer: 1,
      },
    ],
    rule: 'Look at every site until it is dry, and once more before the port comes out.',
  },
  {
    id: 'artery',
    title: 'Bright, pulsing blood',
    chest: 'healthy',
    show: 'artery',
    stages: [
      {
        scene:
          'After a bite at the lower edge of a rib on the posterior wall, bright blood pulses from the site and runs down. The floor of the chest is filling.',
        vitals: { hr: 118, bp: '94/58', spo2: 94 },
        prompt: 'What is your first move?',
        options: [
          {
            text: 'Take another bite to expose the vessel',
            why: 'That opens the artery further.',
          },
          {
            text: 'Finish the biopsies quickly, since you may not get another chance',
            why: 'The diagnosis can wait. This cannot.',
          },
          {
            text: 'Stop, press hard over the site from outside, and call for help',
            why: 'Pressure is the only treatment you have at once. Everybody else can act while you hold it.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'Two large cannulas are in. Fluids are running and blood has been crossmatched. It is still bleeding.',
        vitals: { hr: 126, bp: '88/52', spo2: 93 },
        prompt: 'And now?',
        options: [
          {
            text: 'Large-bore tube through the track, and surgery or interventional radiology now',
            why: 'The tube shows how fast blood is coming. An intercostal artery needs a clip, a stitch or a coil.',
          },
          {
            text: 'Wait for the hemoglobin to come back before calling anyone',
            why: 'The first hemoglobin after an acute bleed is often normal. Go by the blood you see and the pressure.',
          },
          {
            text: 'Put in the tube and clamp it, so the clot can press on the vessel',
            why: 'You would no longer see the bleeding, and blood would go on collecting in the chest.',
          },
        ],
        answer: 0,
      },
    ],
    rule: 'Write the plan before the list starts: who presses, who calls, and which number.',
  },
  {
    id: 'faint',
    title: 'Pressure and pulse fall during talc',
    chest: 'metastases',
    show: 'talc',
    stages: [
      {
        scene:
          'Halfway through the talc the patient is pale and sweating, and says the pain is severe.',
        vitals: { hr: 44, bp: '78/42', spo2: 95 },
        prompt: 'What do you do?',
        options: [
          {
            text: 'Finish the talc, then deal with the pressure',
            why: 'Pain from the talc is driving this. More talc means more of it.',
          },
          {
            text: 'Stop spraying, lay the patient flat, give fluid and treat the pain',
            why: 'A slow pulse with a low pressure during pleural pain is a vasovagal reaction. Stop the stimulus and support the circulation.',
          },
          {
            text: 'Give more midazolam so the patient can tolerate it',
            why: 'It treats neither the pain nor the pressure, and lowers the pressure further.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'Pulse 72, pressure 112/64 after 5 minutes. About half of the talc is in.',
        vitals: { hr: 72, bp: '112/64', spo2: 96 },
        prompt: 'How do you finish?',
        options: [
          {
            text: 'Start the talc again at once, faster this time',
            why: 'The same stimulus gives the same reaction.',
          },
          {
            text: 'Send the patient to the ward without a tube, to save time',
            why: 'The chest is full of air. It needs a tube.',
          },
          {
            text: 'End here: tube in, air out, observe',
            why: 'After a reaction like this, finish early. If the effusion comes back, talc slurry through a tube is still open to you.',
          },
        ],
        answer: 2,
      },
    ],
    rule: 'Give analgesia before talc. Slow pulse and low pressure: stop, flat, fluid.',
  },
  {
    id: 'hypoxia',
    title: 'Saturation falls during the procedure',
    chest: 'effusion',
    show: 'none',
    stages: [
      {
        scene: 'Ten minutes in, after a third dose of sedation. Breathing is slow and shallow.',
        vitals: { hr: 96, bp: '118/70', spo2: 84 },
        prompt: 'What do you do first?',
        options: [
          {
            text: 'Stop, open the airway, give high-flow oxygen and rouse the patient',
            why: 'Slow, shallow breathing after sedation is hypoventilation. Airway and oxygen come first. If the patient does not rouse, reverse: naloxone 0.1 to 0.2 mg IV every 2 to 3 minutes for the opioid, flumazenil 0.2 mg IV, repeated to 1 mg, for midazolam.',
          },
          {
            text: 'Suction the fluid faster to let the lung up',
            why: 'The other lung is doing the work here, and it is not being ventilated enough.',
          },
          {
            text: 'Wait, because one lung is down and a fall is expected',
            why: 'A small fall is expected. 84% with a slow breathing rate is not.',
          },
        ],
        answer: 0,
      },
      {
        scene: 'The patient is awake and breathing well, on 15 L by mask. Saturation stays at 88%.',
        vitals: { hr: 102, bp: '122/72', spo2: 88 },
        prompt: 'What next?',
        options: [
          {
            text: 'Go on to the biopsies and finish as planned',
            why: 'There is no reserve left for the next problem.',
          },
          {
            text: 'Give more sedation, as the patient is now restless',
            why: 'Restlessness at 88% is hypoxia until proven otherwise.',
          },
          {
            text: 'End the procedure: tube in, evacuate the air, bring the lung back up',
            why: 'The fallen lung is the part you can reverse. Then look for a cause on the other side.',
          },
        ],
        answer: 2,
      },
    ],
    rule: 'Ask three things: is the patient breathing, is the oxygen connected, is the good lung working?',
  },
  {
    id: 'edema',
    title: 'Breathless an hour later',
    chest: 'healthy',
    show: 'lung-up',
    stages: [
      {
        scene:
          'Recovery room. 2.8 L came out. The tube was put on −20 cmH₂O at once; it swings and does not bubble. Now a hard cough, frothy sputum and new crackles on that side.',
        vitals: { hr: 116, bp: '108/66', spo2: 85 },
        prompt: 'What do you do?',
        options: [
          {
            text: 'Raise the suction, since the lung is clearly not up yet',
            why: 'Pulling the lung open quickly is what brought this on.',
          },
          {
            text: 'Take off the suction, clamp the tube, give oxygen and get a radiograph now',
            why: 'This is re-expansion edema: usually within an hour or two, on the side that was drained. Many need high-flow oxygen or CPAP, in critical care. Clamp only because there is no air leak: with a leak, take off the suction and leave the tube on water seal.',
          },
          {
            text: 'Give a large fluid bolus for the fast pulse',
            why: 'The pulse follows the hypoxia. A lung that is leaking fluid does not need more.',
          },
        ],
        answer: 1,
      },
    ],
    rule: 'Leave the tube on water seal first. Suction is a decision, not a routine.',
  },
  {
    id: 'leak',
    title: 'The tube is still bubbling on day 3',
    chest: 'healthy',
    show: 'lung-up',
    stages: [
      {
        scene:
          'The tube bubbles with each breath. The patient is comfortable. The radiograph shows the lung nearly up. Two samples had come from the lung surface.',
        vitals: { hr: 78, bp: '126/76', spo2: 95 },
        prompt: 'What do you do?',
        options: [
          {
            text: 'Clamp the tube to see how the patient does',
            why: 'Clamping a tube that is leaking can turn the leak into a tension pneumothorax.',
          },
          {
            text: 'Take out the tube, since the lung is nearly up and the patient is comfortable',
            why: 'With a leak still running the lung goes down again within hours.',
          },
          {
            text: 'Check the circuit, keep the tube open, and talk to thoracic surgery',
            why: 'First rule out a loose joint. Many leaks close by themselves. One that goes on needs a surgeon’s opinion, and gentle suction can be tried meanwhile.',
          },
        ],
        answer: 2,
      },
    ],
    rule: 'Do not biopsy the lung, and never clamp a bubbling tube.',
  },
]
