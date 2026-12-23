import type { LessonId } from './lessons'

export interface CaseStage {
  /** What happens now. */
  scene: string
  prompt: string
  options: { text: string; why: string }[]
  answer: number
}

export interface PracticeCase {
  id: string
  tab: string
  title: string
  facts: { label: string; value: string; alarm?: boolean }[]
  stages: CaseStage[]
  outcome: string
  lesson: LessonId
  referenceIds: string[]
}

export const practiceCases: PracticeCase[] = [
  {
    id: 'desaturation',
    tab: 'Saturation falls mid-procedure',
    title: 'Needle is in, wire is not',
    facts: [
      { label: 'SpO₂', value: '98% to 84%', alarm: true },
      { label: 'Exhaled volume', value: '110 of 450 mL', alarm: true },
      { label: 'Airway', value: 'Oral tube 8.0, tip at the cricoid' },
      { label: 'In the tube', value: 'Bronchoscope, 5.9 mm' },
    ],
    stages: [
      {
        scene:
          'It has taken four minutes to line up the needle. The ventilator reads low exhaled volume and high pressure with each breath.',
        prompt: 'What do you do first?',
        options: [
          {
            text: 'Pass the wire quickly, since the needle is in a good place',
            why: 'The wire takes ten seconds, dilation and the tube take minutes. This patient does not have them.',
          },
          {
            text: 'Raise PEEP to 12 and carry on',
            why: 'PEEP leaks out around a tube in the larynx. The problem is that no breath reaches the lungs.',
          },
          {
            text: 'Take the bronchoscope out and ventilate through the empty tube',
            why: 'The bronchoscope fills more than half of an 8.0 tube. High pressure with low volume is what a blocked tube looks like. Without it the tidal volume returns.',
          },
          {
            text: 'Push the endotracheal tube back to its usual depth',
            why: 'Next, if ventilation does not return. With a needle in the trachea it is not the first move: the tube could be cut or impaled.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'The volume rises to 260 mL with a loud leak, and the saturation stays at 86%. The leak is around the cuff in the larynx.',
        prompt: 'And now?',
        options: [
          {
            text: 'Needle out, tube back down with the cuff below the cords, recruit, and start again when stable',
            why: 'You give up a needle hole, which costs nothing, and get back a sealed airway and PEEP.',
          },
          {
            text: 'Inflate the cuff until the leak stops',
            why: 'Some air helps. More than that makes a cuff at the cords bulge upward and push the tube out.',
          },
          {
            text: 'Finish: the tracheostomy will seal better than this tube',
            why: 'It will, in several minutes. At 86%, with no reserve left, a difficult dilation becomes an arrest.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'Saturation is 97% after three minutes. The second attempt takes two minutes, with the bronchoscope in the tube only for the needle, the wire and the dilator.',
    lesson: 'procedure',
    referenceIds: ['ghattas-pdt-2021', 'trouillet-french-2018'],
  },
  {
    id: 'tube-will-not-pass',
    tab: 'The tube will not go in',
    title: 'Resistance at the front wall',
    facts: [
      { label: 'Dilated', value: 'Yes, to the skin-level mark' },
      { label: 'Loaded tube', value: '8.0, stops at the trachea', alarm: true },
      { label: 'SpO₂', value: '96%' },
      { label: 'Bronchoscope', value: 'Front wall pushed in, no tube visible', alarm: true },
    ],
    stages: [
      {
        scene:
          'The dilator went in smoothly. The tube on its loader stops at the front wall and the wall bulges toward the bronchoscope.',
        prompt: 'What do you check first?',
        options: [
          {
            text: 'That loader, guiding catheter and wire form one unit, with the loader against the ridge on the catheter',
            why: 'A gap between loader and catheter makes a step that catches on a ring. It is the commonest reason and is fixed in seconds.',
          },
          {
            text: 'Whether both hands and body weight get it through',
            why: 'Force moves the whole front wall into the back wall, or breaks the ring.',
          },
          {
            text: 'Whether a 9.0 tube with a stiffer wall passes better',
            why: 'A larger outer diameter needs a larger hole.',
          },
        ],
        answer: 0,
      },
      {
        scene: 'The unit is aligned and wet. The tube still stops at the same point.',
        prompt: 'What next?',
        options: [
          {
            text: 'Cut the ring below the stoma with a scalpel',
            why: 'A blind cut through a ring causes the late stenosis you are trying to prevent.',
          },
          {
            text: 'Take out the wire and probe with the tube alone',
            why: 'Without the wire the tube finds the easiest way, which is in front of the trachea.',
          },
          {
            text: 'Tube out over the wire, dilate again to the mark, widen the skin if it grips, then try the tube or one size smaller',
            why: 'The skin or the tract is too tight. The wire stays, so nothing is lost.',
          },
        ],
        answer: 2,
      },
    ],
    outcome:
      'The skin edge was gripping the cuff. After 3 mm more incision and a second dilation the tube slides in to the flange.',
    lesson: 'procedure',
    referenceIds: ['cook-blue-rhino', 'ghattas-pdt-2021'],
  },
  {
    id: 'day-two',
    tab: 'Tube on the pillow',
    title: 'Day 2 after percutaneous placement',
    facts: [
      { label: 'SpO₂', value: '91%, falling', alarm: true },
      { label: 'Upper airway', value: 'Patent, intubated easily last week' },
      { label: 'Support', value: 'FiO₂ 0.4, PEEP 8' },
      { label: 'At the bedside', value: 'Same-size tube, one smaller, bougie' },
    ],
    stages: [
      {
        scene:
          'During a turn the tube comes out completely. The patient breathes a little. Air bubbles at the stoma.',
        prompt: 'What do you do with your hands?',
        options: [
          {
            text: 'Slide the clean tube with its obturator through the stoma',
            why: 'After two days the tissue has closed behind the tube. It is easy to land in front of the trachea and not know it.',
          },
          {
            text: 'Pass the bougie through the stoma and rail the smaller tube over it',
            why: 'A bougie makes its own path in a tract this fresh. It is a later option for someone who can see where it goes.',
          },
          {
            text: 'Cover the stoma and ventilate with a mask from above',
            why: 'The larynx is connected and was easy to intubate. That is the airway you know works.',
          },
        ],
        answer: 2,
      },
      {
        scene: 'With the stoma covered the chest rises and the saturation is 95%.',
        prompt: 'What airway do you want for the next hour?',
        options: [
          {
            text: 'An oral tube, with the cuff placed below the stoma',
            why: 'It restores PEEP and time. The tracheostomy can be redone later through the same skin, under vision.',
          },
          {
            text: 'Mask ventilation until a surgeon can replace the tube',
            why: 'It works for minutes. The stoma leaks, the stomach fills and the patient needs PEEP.',
          },
          {
            text: 'A supraglottic airway with the stoma left open to drain',
            why: 'With an open stoma the breath leaves through the neck.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'Oral intubation at the first attempt. The tracheostomy is replaced the next day over a bronchoscope.',
    lesson: 'first-week',
    referenceIds: ['doshi-anzics-2026', 'mcgrath-ntsp-2012'],
  },
  {
    id: 'laryngectomy',
    tab: 'Neck stoma on the ward',
    title: 'You are called to a patient with a stoma and no notes',
    facts: [
      { label: 'SpO₂', value: '79%', alarm: true },
      { label: 'Neck', value: 'Stoma, no tube in it' },
      { label: 'Voice', value: 'None, writes on a pad' },
      { label: 'Face mask', value: '15 L/min, no effect', alarm: true },
    ],
    stages: [
      {
        scene:
          'The patient is awake, exhausted and points to the neck. A nurse is holding an oxygen mask over the mouth and nose.',
        prompt: 'What do you do first?',
        options: [
          {
            text: 'Fit the face mask better and start bagging',
            why: 'After a laryngectomy the mouth and nose do not lead to the lungs. No mask fit changes that.',
          },
          {
            text: 'Put the oxygen on the stoma',
            why: 'A stoma without a tube and a patient without a voice suggest a laryngectomy. The stoma is the only airway. Put a second source on the face only while you are unsure.',
          },
          {
            text: 'Intubate through the mouth',
            why: 'The trachea ends at the skin. There is no route from the mouth.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'Saturation is 83%. You see a dry crust deep in the stoma and a small silicone prosthesis in the back wall.',
        prompt: 'What next?',
        options: [
          {
            text: 'Remove the crust with forceps and suction, leaving the prosthesis where it is',
            why: 'The crust is the obstruction. The prosthesis plugs a hole into the esophagus; pulling it out lets fluid into the lungs.',
          },
          {
            text: 'Pull out the prosthesis to clear the airway',
            why: 'It lies flat in the back wall and does not block anything.',
          },
          {
            text: 'Push a cuffed tube in past the crust',
            why: 'It would carry the plug to the carina. Clear it first, then place a tube if ventilation is needed.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'The patient takes a deep breath and the saturation rises to 95%. A sign saying “neck breather, laryngectomy” goes above the bed.',
    lesson: 'emergencies',
    referenceIds: ['mcgrath-ntsp-2012'],
  },
  {
    id: 'speaking-valve',
    tab: 'First speaking valve',
    title: 'Two minutes after the valve went on',
    facts: [
      { label: 'Tube', value: '8.0 cuffed, day 15' },
      { label: 'Breathing', value: 'Rate 34, chest overexpanded', alarm: true },
      { label: 'Voice', value: 'None' },
      { label: 'SpO₂', value: '93%' },
    ],
    stages: [
      {
        scene: 'The patient breathes in easily, cannot get the air out, and grips your arm.',
        prompt: 'What do you do first?',
        options: [
          {
            text: 'Take the valve off',
            why: 'It lets air in and not out. Off, the patient can breathe out through the tube at once, whatever the cause.',
          },
          {
            text: 'Check that the cuff is down',
            why: 'Right question, second move. Each breath you spend looking for the syringe adds to the trapped volume.',
          },
          {
            text: 'Coach slow breathing through the mouth',
            why: 'The patient is not anxious without reason. The breath has no way out.',
          },
          {
            text: 'Give nebulized albuterol through the tube',
            why: 'The obstruction to breathing out is the valve, not the bronchi.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'Breathing settles within seconds. The cuff was fully down. With the tube briefly occluded by a finger during expiration, no air comes out of the mouth.',
        prompt: 'What does this tell you to do before the next trial?',
        options: [
          {
            text: 'Try again tomorrow with a different brand of valve',
            why: 'Every one-way valve needs the same free path past the tube.',
          },
          {
            text: 'Look above the tube, and consider a smaller one',
            why: 'Air cannot get past. Either an 8.0 tube fills the trachea, or something above it is blocked: swelling, granulation tissue or immobile cords. Look, then decide.',
          },
          {
            text: 'Inflate the cuff halfway so that the voice has more pressure behind it',
            why: 'Any air in the cuff narrows the only way out.',
          },
        ],
        answer: 1,
      },
    ],
    outcome:
      'The larynx is normal. With a 6.0 cuffless tube air passes freely and the patient says their first words in two weeks.',
    lesson: 'airflow',
    referenceIds: ['ntsp-speaking-valve', 'medrinal-consensus-2026'],
  },
  {
    id: 'warning-bleed',
    tab: 'A bleed that stopped',
    title: 'Day 9, a cloth full of bright blood',
    facts: [
      { label: 'Bleeding', value: 'About 60 mL, stopped by itself' },
      { label: 'Blood pressure', value: '124/70' },
      { label: 'Tube', value: 'Moves with each heartbeat', alarm: true },
      { label: 'Stoma', value: 'Dry, clean' },
    ],
    stages: [
      {
        scene:
          'The night team suctioned some clot and the patient looks well. They suggest watching for another bleed.',
        prompt: 'What is your plan?',
        options: [
          {
            text: 'Change the tube to look at the stoma',
            why: 'The tube and its cuff may be what is holding the artery closed.',
          },
          {
            text: 'Leave the tube alone, crossmatch blood, call the surgeon, and get a CT angiogram now',
            why: 'Bright blood at day 9 and a pulsing tube are a warning from the innominate artery. Nearly half of these patients get one. In most of those the major bleed follows within a week.',
          },
          {
            text: 'Observe, with suction every four hours',
            why: 'The next sign may be the last one.',
          },
          {
            text: 'Deflate the cuff to relieve pressure on the wall',
            why: 'It may restart the bleeding, and it opens the airway to the blood.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'In the scanner room bright blood fills the circuit.',
        prompt: 'What do you do with your hands?',
        options: [
          {
            text: 'Inflate the cuff until the bleeding slows, and hold the tube',
            why: 'The cuff presses the artery against the sternum from inside. If that fails: oral tube below the stoma, then a finger through the stoma pressing forward.',
          },
          {
            text: 'Suction the tube until you can see',
            why: 'Suction takes the blood out as fast as it runs in and leaves the hole open.',
          },
          {
            text: 'Finish the scan: it takes less than a minute',
            why: 'You already know the vessel. The patient needs compression and an operating room.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'The cuff holds the bleeding on the way to the operating room, where the artery is divided.',
    lesson: 'emergencies',
    referenceIds: ['joshi-tif-2025', 'grant-tif-2006'],
  },
  {
    id: 'growing-leak',
    tab: 'The cuff needs more air',
    title: 'Day 18 on the ventilator',
    facts: [
      { label: 'Cuff pressure for a seal', value: '42 cmH₂O, was 24 last week', alarm: true },
      { label: 'Volume lost', value: '90 mL each breath' },
      { label: 'Tube', value: '7.0, standard length' },
      { label: 'Secretions', value: 'Tan, as before' },
    ],
    stages: [
      {
        scene:
          'Each shift adds a little air to stop the leak. The pilot balloon holds its pressure between checks.',
        prompt: 'What does this suggest?',
        options: [
          {
            text: 'A leaking pilot valve',
            why: 'Then the pressure would fall between checks. It holds.',
          },
          {
            text: 'The trachea is widening around the cuff',
            why: 'The cuff is intact and needs more volume at the same place. That is how early tracheomalacia looks. A tube riding up to the stoma is the other thing to look for.',
          },
          {
            text: 'Bronchospasm with high peak pressure',
            why: 'A high peak pressure can push gas past a cuff, but the cuff pressure needed would not climb over a week with unchanged lungs.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'Through the tube the bronchoscope shows the tip in the middle of the trachea. Beside the cuff the wall is wide and pale.',
        prompt: 'What do you do?',
        options: [
          {
            text: 'Accept 42 cmH₂O, since the patient needs the ventilator',
            why: 'Above 30 the mucosa loses its blood supply. The segment gets wider and the leak returns.',
          },
          {
            text: 'Use a longer tube, so the cuff sits on healthy wall below',
            why: 'It moves the pressure off the damaged segment and seals at a normal pressure.',
          },
          {
            text: 'Change to a cuffless tube and raise the tidal volume',
            why: 'Most of the added volume would go up through the larynx.',
          },
        ],
        answer: 1,
      },
    ],
    outcome:
      'With an adjustable-flange tube the cuff seals at 24 cmH₂O, 2 cm lower. Its position is checked with the bronchoscope and written on the chart.',
    lesson: 'later',
    referenceIds: ['trouillet-french-2018', 'medrinal-consensus-2026'],
  },
  {
    id: 'ready-to-remove',
    tab: 'Can the tube come out?',
    title: 'Day 24, off the ventilator for 5 days',
    facts: [
      { label: 'Suction', value: 'Once in the last 24 h' },
      { label: 'Cough', value: 'Clears to the mouth' },
      { label: 'Cuff', value: 'Down for 4 days' },
      { label: 'Mental state', value: 'Awake, follows commands' },
    ],
    stages: [
      {
        scene: 'The patient asks to have the tube out. Speech with a valve is clear all day.',
        prompt: 'What else do you need to know?',
        options: [
          {
            text: 'That a 72-hour capping trial has been completed',
            why: 'No source supports a fixed 72 hours. In a randomized trial, suction frequency led to earlier removal than a 24-hour cap.',
          },
          {
            text: 'That the swallow is safe and nothing is planned that needs the airway',
            why: 'The upper airway is proven by the voice, the secretions by the suction count. Aspiration and an operation next week are the two remaining reasons to wait.',
          },
          {
            text: 'That a CT of the neck shows no stenosis',
            why: 'Clear speech with a valve all day already shows that the breath gets past.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'The swallow study is normal and no procedure is planned. You take the tube out at 10 in the morning.',
        prompt: 'How do you leave the patient?',
        options: [
          {
            text: 'Stoma open to air so that it heals from the inside',
            why: 'An open stoma steals the pressure of the cough and the voice.',
          },
          {
            text: 'Stoma sutured shut',
            why: 'It closes by itself in days. Suturing traps secretions and air in the tissue.',
          },
          {
            text: 'Airtight dressing, a finger over it to cough, and a same-size tube in the room overnight',
            why: 'The breath and the cough go through the mouth again, and there is a way back if the first night fails.',
          },
        ],
        answer: 2,
      },
    ],
    outcome: 'The stoma closes in six days.',
    lesson: 'later',
    referenceIds: ['hernandez-decannulation-2020', 'mitchell-consensus-2013'],
  },
]
