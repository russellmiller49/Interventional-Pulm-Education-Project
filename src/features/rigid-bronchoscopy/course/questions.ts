import type { AssessmentQuestion } from '@/features/procedure-course/course'

import type { RigidLessonId } from './course'

export const questions: AssessmentQuestion<RigidLessonId>[] = [
  {
    id: 'leak',
    lesson: 'instrument',
    prompt:
      'You use a 40 cm bronchoscope for a stenosis 2 cm below the cords. The barrel is capped, the mouth packed, the circuit connected, and still the bag feels empty. Why?',
    options: [
      {
        text: 'The side holes lie above the cords',
        why: 'The lower third of the barrel is perforated. With the tip this high, a tracheoscope without holes is the better instrument.',
      },
      {
        text: 'The telescope blocks the barrel',
        why: 'It narrows the barrel and raises resistance. The bag would feel stiff, not empty.',
      },
      {
        text: 'The wall of the barrel is too thin to hold pressure',
        why: 'Thin steel holds any pressure a circuit can make.',
      },
      {
        text: 'The barrel has to touch the carina to seal',
        why: 'A barrel never seals, and at the carina it ventilates one lung.',
      },
    ],
    answer: 0,
    referenceIds: ['ppip-rigid', 'ipm-2010'],
  },
  {
    id: 'which-patient',
    lesson: 'candidates',
    prompt: 'Which finding rules out a barrel through the mouth?',
    options: [
      {
        text: 'Body mass index of 46',
        why: 'It makes position and ventilation harder. Plan for it with a ramp, a second pair of hands and early oxygenation.',
      },
      {
        text: 'Mouth opening of 3.2 cm',
        why: 'It is a warning. A smaller barrel and a laryngoscope blade often manage it.',
      },
      {
        text: 'Hemoptysis of 300 mL in the last hour',
        why: 'It is one of the best reasons to use the barrel.',
      },
      {
        text: 'Fresh fracture of C2, not fixed',
        why: 'The technique depends on extension of the neck, and here it could injure the spinal cord.',
      },
    ],
    answer: 3,
    referenceIds: ['ppip-rigid', 'batra-2018'],
  },
  {
    id: 'evidence',
    lesson: 'candidates',
    prompt:
      'For symptomatic central airway obstruction, how strongly does the 2025 CHEST guideline prefer rigid over flexible bronchoscopy?',
    options: [
      {
        text: 'Strongly, on the evidence of randomized trials',
        why: 'The evidence is observational, and the wording is weak.',
      },
      {
        text: 'It suggests rigid: conditional, very low certainty',
        why: 'Control of the airway carries the suggestion. Flexible remains acceptable when the team or the patient calls for it.',
      },
      {
        text: 'It takes no position',
        why: 'It does make a suggestion, though a careful one.',
      },
      {
        text: 'It prefers rigid because it reopened more airways in the AQuIRE registry',
        why: 'In that registry both reopened the airway equally often, 93.5% and 92.7%.',
      },
    ],
    answer: 1,
    referenceIds: ['chest-2025', 'ost-success-2015'],
  },
  {
    id: 'line',
    lesson: 'straight-line',
    prompt:
      'The larynx comes into view only while you pull the handle back against the upper teeth. What does that tell you?',
    options: [
      {
        text: 'The barrel is too short',
        why: 'Length does not decide the angle at the teeth.',
      },
      {
        text: 'The patient is not relaxed enough',
        why: 'A tight jaw limits opening. Here the barrel is already in and the axis is off.',
      },
      {
        text: 'Mouth, pharynx and trachea are not yet on one line',
        why: 'Take the load off the teeth, extend the neck with the head supported, and lift forward.',
      },
      {
        text: 'This is how the view is normally obtained',
        why: 'It is how teeth are broken. The lift comes from the arm, not from a lever.',
      },
    ],
    answer: 2,
    referenceIds: ['ppip-rigid', 'flannery-2018'],
  },
  {
    id: 'okamoto',
    lesson: 'shared-airway',
    prompt:
      'A randomized trial compared spontaneous breathing with controlled ventilation and a paralytic during airway stenting. What did it show?',
    options: [
      {
        text: 'Fewer deaths with controlled ventilation',
        why: 'With 64 patients it could not show that, and it did not claim to.',
      },
      {
        text: 'Less desaturation with controlled ventilation',
        why: 'It fell below 95% in 10% against 75%. PaCO₂ was lower as well, 41 against 70 mmHg.',
      },
      {
        text: 'Lower CO₂ with spontaneous breathing',
        why: 'It was the other way round: 70 mmHg breathing spontaneously.',
      },
      {
        text: 'A paralytic is safe with a large mediastinal mass',
        why: 'That is a different question, and the trial does not answer it.',
      },
    ],
    answer: 1,
    referenceIds: ['okamoto-2020'],
  },
  {
    id: 'heat',
    lesson: 'shared-airway',
    prompt:
      'Oxygen on the jet has just been turned down from 100% to 40%. Your electrocautery probe is in position. When do you press the pedal?',
    options: [
      {
        text: 'At once: 40% is safe',
        why: 'It is 40% at the blender. In the trachea the old gas is still there.',
      },
      {
        text: 'When the pulse oximeter shows that the patient’s saturation has started to fall',
        why: 'Saturation says what is in the blood. It lags, and it does not measure the gas in the trachea.',
      },
      {
        text: 'After anesthesia confirms and 1 to 3 minutes have passed',
        why: 'The wait washes out the trapped oxygen. Confirming aloud makes sure that both teams mean the same moment.',
      },
      {
        text: 'After a flush with nitrous oxide',
        why: 'Nitrous oxide supports a fire as oxygen does.',
      },
    ],
    answer: 2,
    referenceIds: ['asa-fire-2013', 'ppip-energy'],
  },
  {
    id: 'turn',
    lesson: 'intubation',
    prompt: 'Why is the barrel turned by 90° at the vocal cords?',
    options: [
      {
        text: 'The side holes then face the glottis',
        why: 'The holes are still in the pharynx, and their direction does not matter there.',
      },
      {
        text: 'The telescope sees the carina',
        why: 'The telescope looks straight ahead at any turn.',
      },
      {
        text: 'The barrel seals against the cords',
        why: 'It does not seal, there or anywhere.',
      },
      {
        text: 'The lip lines up with the slit',
        why: 'It then slides between the cords. Unturned, its edge catches a cord or an arytenoid.',
      },
    ],
    answer: 3,
    referenceIds: ['ppip-rigid', 'flannery-2018'],
  },
  {
    id: 'pale',
    lesson: 'your-hands',
    prompt:
      'You have followed the tongue. Pale tissue folds over the whole view as you advance. The lip of the barrel is at 12 o’clock. What happened?',
    options: [
      {
        text: 'The lip is in front of the epiglottis and pushes it down',
        why: 'Withdraw until its free edge hangs in the picture, pass beneath the edge, then lift.',
      },
      {
        text: 'You are in the esophagus',
        why: 'The esophagus shows soft red folds with no lumen held open. Pale, thin and folding is the epiglottis.',
      },
      {
        text: 'You see the vocal cords from close up',
        why: 'The cords are two white bands with a dark slit between them.',
      },
      {
        text: 'The telescope is fogged',
        why: 'Fog blurs the rim as well. The rim here is sharp.',
      },
    ],
    answer: 0,
    referenceIds: ['ppip-rigid', 'flannery-2018'],
  },
  {
    id: 'tube-back',
    lesson: 'other-ways',
    prompt:
      'You pass the barrel beside a tracheal tube. The cuff is down and the tube has been drawn back into the throat. The barrel stops at the cords and does not pass, and saturation falls through 88%. What now?',
    options: [
      {
        text: 'Turn and push the barrel until the cords give way',
        why: 'Force dislocates an arytenoid or tears a cord. If it still does not pass, there is no airway at all.',
      },
      {
        text: 'Barrel back a little, tube between the cords under vision, cuff up',
        why: 'This is why the tube stayed in the throat. Ventilate, deepen the anesthesia, then try again, perhaps with a smaller barrel. If the tube does not pass at once either, take both out and ventilate by mask.',
      },
      {
        text: 'Start the jet through the barrel from above the cords',
        why: 'The holes and the lip lie in the pharynx. Gas goes to the stomach and into the tissues.',
      },
      {
        text: 'Take both out and ventilate by mask until the saturation has recovered',
        why: 'The right move if the tube will not go back. First try the tube that lies a few centimeters away, under your own view.',
      },
    ],
    answer: 1,
    referenceIds: ['beamis-2000', 'pg-anesthesia'],
  },
  {
    id: 'cap',
    lesson: 'ventilation',
    prompt: 'What makes caps on the barrel dangerous during jet ventilation?',
    options: [
      {
        text: 'The oxygen concentration falls',
        why: 'Less room air is drawn in, so it rises. That matters for fire, and it is not what kills here.',
      },
      {
        text: 'End-tidal CO₂ can no longer be measured',
        why: 'With an open jet it is unreliable anyway.',
      },
      {
        text: 'Gas has no way out, and pressure builds with each breath',
        why: 'A jet drives gas in from 50 psi and leaves the way out to you. Closed, the lung is overfilled within a few breaths.',
      },
      {
        text: 'The jet stops flowing',
        why: 'The source pressure is far above anything the chest can hold back. It goes on.',
      },
    ],
    answer: 2,
    referenceIds: ['jet-anesthesia', 'putz-2016'],
  },
  {
    id: 'head-turn',
    lesson: 'main-bronchus',
    prompt: 'You want to enter the right main bronchus. What do you do with the head?',
    options: [
      {
        text: 'Turn it to the right',
        why: 'The handle then goes right and the tip swings to the left.',
      },
      {
        text: 'Turn it to the left',
        why: 'The handle goes left with the head, and the tip points right. Turn away from the target.',
      },
      {
        text: 'Flex it on to a pillow',
        why: 'You lose the straight line that you need for the trachea.',
      },
      {
        text: 'Leave it, and turn the barrel by 180°',
        why: 'That moves the lip. The tube still points at the carina.',
      },
    ],
    answer: 1,
    referenceIds: ['ppip-rigid', 'flannery-2018'],
  },
  {
    id: 'upper-lobe',
    lesson: 'main-bronchus',
    prompt:
      'Closed circuit. The tip lies on the right, just inside the bronchus intermedius. Which part of the lung is most likely to lose its ventilation?',
    options: [
      {
        text: 'The whole left lung',
        why: 'The side holes are in the trachea and feed it.',
      },
      {
        text: 'The right lower lobe',
        why: 'The end of the barrel points straight at it.',
      },
      {
        text: 'The middle lobe',
        why: 'It leaves the bronchus intermedius further on, beyond the tip.',
      },
      {
        text: 'The right upper lobe',
        why: 'Its bronchus leaves 1.5 to 2.5 cm from the carina. The barrel now lies across it.',
      },
    ],
    answer: 3,
    referenceIds: ['ppip-anatomy', 'mi-2015'],
  },
  {
    id: 'coring',
    lesson: 'tumor-and-stenosis',
    prompt: 'Which lesion suits coring with the barrel best?',
    options: [
      {
        text: 'Tumor on a stalk in the left main bronchus',
        why: 'It has a base to shear and a lumen beyond it, and the barrel can reach it.',
      },
      {
        text: 'Lymph nodes that squeeze the trachea from outside',
        why: 'There is nothing in the lumen to core. The wall itself would be cut.',
      },
      {
        text: 'Tumor in a segment of the left upper lobe',
        why: 'No straight barrel gets there.',
      },
      {
        text: 'Collapse of the back wall on expiration',
        why: 'It needs support, not removal.',
      },
    ],
    answer: 0,
    referenceIds: ['pg-rigid', 'vishwanath-2013'],
  },
  {
    id: 'stenosis',
    lesson: 'tumor-and-stenosis',
    prompt:
      'A scar ring leaves a 4 mm opening in the mid-trachea. Your barrel is 11 mm wide outside. What goes through first?',
    options: [
      {
        text: 'The barrel, with a firm corkscrew movement',
        why: 'Nearly three times the opening. It tears the wall and not only the scar.',
      },
      {
        text: 'A silicone stent',
        why: 'It needs an opened airway to sit in.',
      },
      {
        text: 'A small dilator or balloon, then barrels of increasing size',
        why: 'Open it in steps. With radial cuts first if the ring is firm.',
      },
      {
        text: 'Biopsy forceps through the telescope, to take the ring away piece by piece',
        why: 'Stripping a scar leaves a raw circle, which scars again.',
      },
    ],
    answer: 2,
    referenceIds: ['pg-rigid', 'ppip-rigid'],
  },
  {
    id: 'pin',
    lesson: 'foreign-body',
    prompt:
      'A pin lies in the right main bronchus with its point toward you. How do you take it out?',
    options: [
      {
        text: 'Hold the point, and draw it into the barrel',
        why: 'Covered by steel, the point can touch nothing on the way out.',
      },
      {
        text: 'Hold the middle and pull',
        why: 'It turns across the airway, and the point plows through the wall.',
      },
      {
        text: 'Push it deeper to turn it round',
        why: 'The point may go through the bronchus, and the pin may pass out of reach.',
      },
      {
        text: 'Pass a balloon beyond it, inflate it, and pull both back',
        why: 'The pin may burst the balloon, and nothing covers the point.',
      },
    ],
    answer: 0,
    referenceIds: ['ppip-rigid', 'limper-1990'],
  },
  {
    id: 'spasm',
    lesson: 'trouble',
    prompt:
      'A few minutes after the barrel is out the patient is in distress. Which finding points to laryngospasm rather than swelling?',
    options: [
      {
        text: 'Loud noise on each breath in, and a cough',
        why: 'Air is moving through a narrow place. That is swelling, or partial closure.',
      },
      {
        text: 'Hoarse voice',
        why: 'A voice needs air between the cords. They are open.',
      },
      {
        text: 'Onset six hours after the end of the procedure',
        why: 'That is the time of swelling, which shows between 2 and 24 hours.',
      },
      {
        text: 'Strong effort, no sound, no fog on the mask',
        why: 'No air passes at all. Jaw thrust and steady pressure by mask come first.',
      },
    ],
    answer: 3,
    referenceIds: ['pg-anesthesia', 'ppip-rigid'],
  },
  {
    id: 'ready',
    lesson: 'finish',
    prompt:
      'A fellow has done 20 supervised rigid bronchoscopies and asks to work alone. What do you base your answer on?',
    options: [
      {
        text: 'The count: 20 is the ACCP figure, so yes',
        why: 'It is a floor. Fellows get there at very different speeds.',
      },
      {
        text: 'A scored assessment of skill, such as RIGID-TASC',
        why: 'Twelve fellows reached the target after 5 to 24 procedures, median 15. The score tells you where this one is with intubation and navigation. Coring, stents and a crisis have to be watched separately.',
      },
      {
        text: 'The count: fewer than 100, so no',
        why: 'No guideline or study sets such a number.',
      },
      {
        text: 'Performance on a manikin',
        why: 'Good for practice, and where the score was first validated. The learning curve was then measured in patients, and that is the evidence to ask for.',
      },
    ],
    answer: 1,
    referenceIds: ['accp-2003', 'mahmood-tasc-2016', 'mahmood-curve-2021'],
  },
]
