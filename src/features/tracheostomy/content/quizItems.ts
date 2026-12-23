import type { LessonId } from './lessons'

export interface AssessmentQuestion {
  id: string
  lesson: LessonId
  prompt: string
  options: { text: string; why: string }[]
  answer: number
  referenceIds: string[]
}

export const assessmentQuestions: AssessmentQuestion[] = [
  {
    id: 'level',
    lesson: 'neck-anatomy',
    prompt:
      'On the bronchoscope the needle enters in the midline, through the space directly below the cricoid. What do you do?',
    options: [
      {
        text: 'Accept it: the level is high, but it is far from the innominate artery',
        why: 'It is far from the artery and right against the cricoid, where a tube leads to subglottic stenosis.',
      },
      {
        text: 'Accept it and choose a smaller tube',
        why: 'A smaller tube still rides on the cricoid.',
      },
      {
        text: 'Take the needle out and move down one or two spaces',
        why: 'The space between rings 2 and 3 is preferred, with 1 to 2 as the alternative. Both leave the first ring intact.',
      },
      {
        text: 'Move down to the space between rings 4 and 5',
        why: 'That is too low: deeper, crossed by veins, and close to the innominate artery.',
      },
    ],
    answer: 2,
    referenceIds: ['doshi-anzics-2026', 'zhao-innominate-2023'],
  },
  {
    id: 'isthmus',
    lesson: 'neck-anatomy',
    prompt:
      'Ultrasound shows soft gray tissue 8 mm thick over rings 2 and 3, crossing the midline, without a large vessel in it. What is it, and what does it mean for the plan?',
    options: [
      {
        text: 'Thyroid isthmus: puncture through or just beside it, and expect some venous bleeding',
        why: 'It lies there in most people. The needle usually passes through it and the tube compresses the edges.',
      },
      {
        text: 'Thyroid isthmus: percutaneous placement is ruled out',
        why: 'Only an enlarged or very vascular isthmus changes the route.',
      },
      {
        text: 'Lymph node: biopsy before the tracheostomy',
        why: 'A node does not cross the midline in continuity with tissue on both sides.',
      },
      {
        text: 'Strap muscle: go between the bellies',
        why: 'The straps lie on either side of the midline and in front of this layer.',
      },
    ],
    answer: 0,
    referenceIds: ['ghattas-pdt-2021'],
  },
  {
    id: 'timing',
    lesson: 'why-and-when',
    prompt:
      'Day 3 of ventilation for pneumonia, improving, FiO₂ 0.4. A colleague suggests a tracheostomy today to improve survival. What do the trials show?',
    options: [
      {
        text: 'Survival is better if it is done before day 4',
        why: 'In TracMan 30-day mortality was 30.8% with early and 31.5% with late placement.',
      },
      {
        text: 'Survival is the same, and more than half of patients who wait never need one',
        why: 'In the late group of TracMan only 45% ended up with a tracheostomy.',
      },
      {
        text: 'Early placement raises mortality',
        why: 'It did not. It exposes patients who would have been extubated to a procedure.',
      },
      {
        text: 'Survival is better only after severe stroke',
        why: 'SETPOINT2 tested exactly that group and found no better functional outcome.',
      },
    ],
    answer: 1,
    referenceIds: ['young-tracman-2013', 'bosel-setpoint2-2022', 'trouillet-french-2018'],
  },
  {
    id: 'route',
    lesson: 'why-and-when',
    prompt: 'Which of these patients is best served by an open surgical tracheostomy?',
    options: [
      {
        text: 'BMI 36, cricoid palpable, trachea 2.5 cm deep on ultrasound',
        why: 'Landmarks and depth allow a percutaneous approach with a tube of suitable length.',
      },
      {
        text: 'Two days after stopping apixaban, normal kidney function',
        why: 'That is the recommended interval. It does not decide the route.',
      },
      {
        text: 'Cervical fusion, neck cannot extend, but rings visible on ultrasound',
        why: 'Harder, but experienced operators do this percutaneously with ultrasound.',
      },
      {
        text: 'Pulsating artery across the midline between rings 2 and 4',
        why: 'Everything you would pass through the front wall runs past that artery. It has to be seen and controlled.',
      },
    ],
    answer: 3,
    referenceIds: ['doshi-anzics-2026'],
  },
  {
    id: 'reserve',
    lesson: 'why-and-when',
    prompt:
      'ARDS day 10. PaO₂/FiO₂ is 85 on PEEP 14, norepinephrine is rising. The family has agreed to a tracheostomy. What do you do today?',
    options: [
      {
        text: 'Go ahead, with FiO₂ 1.0 during the procedure',
        why: 'FiO₂ is not the main reserve here. PEEP is, and it is lost while the cuff is in the larynx.',
      },
      {
        text: 'Ask for a surgical tracheostomy instead',
        why: 'That needs transport and loses PEEP too, when the trachea is opened.',
      },
      {
        text: 'Wait until oxygenation and blood pressure improve',
        why: 'Below 100 on PEEP above 10, or with unstable blood pressure, the French guideline advises against it. Nothing about the tube is urgent.',
      },
      {
        text: 'Go ahead without a bronchoscope, to protect ventilation',
        why: 'The leak and the open trachea remain, and now nobody sees the needle.',
      },
    ],
    answer: 2,
    referenceIds: ['trouillet-french-2018', 'doshi-anzics-2026'],
  },
  {
    id: 'anticoagulation',
    lesson: 'prepare',
    prompt:
      'Heparin infusion for a pulmonary embolism, platelets 88 × 10⁹/L, INR 1.2. How do you prepare for tomorrow at 10:00?',
    options: [
      {
        text: 'Stop heparin at 06:00 and check that the aPTT is below 50 s',
        why: 'Four hours and an aPTT below 50 s is the ANZICS recommendation. The platelets and INR are acceptable.',
      },
      {
        text: 'Stop heparin the evening before and transfuse platelets to 100',
        why: 'The platelets are above 50 and need nothing. Fifteen hours without anticoagulation is a long time after an embolism.',
      },
      {
        text: 'Continue heparin and use a small incision',
        why: 'The odds of later bleeding were almost four times as high with an aPTT above 50 s.',
      },
      {
        text: 'Change to enoxaparin 1 mg/kg at midnight',
        why: 'Ten hours is less than the 12 a treatment dose needs, and an infusion is easier to stop.',
      },
    ],
    answer: 0,
    referenceIds: ['doshi-anzics-2026', 'beiderlinden-bleeding-2007'],
  },
  {
    id: 'pull-back',
    lesson: 'procedure',
    prompt:
      'You pull back the endotracheal tube until the bronchoscope sees rings 1 to 3. The ventilator reports a leak of 200 mL. What does this mean?',
    options: [
      {
        text: 'The tube is out: reintubate now',
        why: 'The scope sees the trachea through its tip, so the tip is still below the cords.',
      },
      {
        text: 'It is expected: the cuff now lies in the larynx. Hold the tube, and work quickly',
        why: 'From the cords to the puncture site is only 3 to 4 cm. A tip above the needle puts the cuff at the cords, where it cannot seal well.',
      },
      {
        text: 'The cuff has burst: exchange the tube',
        why: 'Then the leak would have been there before the tube moved, and the pilot balloon would be empty.',
      },
      {
        text: 'Push the tube back to its old depth and puncture there',
        why: 'The needle would go into the tube or its cuff.',
      },
    ],
    answer: 1,
    referenceIds: ['ics-standards-2014', 'turbpaiboon-airway-2024'],
  },
  {
    id: 'clock',
    lesson: 'needle',
    prompt: 'The needle enters the lumen at 2 o’clock, between rings 2 and 3. What do you do?',
    options: [
      {
        text: 'Pass the wire: the level is right',
        why: 'The dilator follows the hole and will tear the side of two rings.',
      },
      {
        text: 'Turn the needle toward 12 o’clock, then pass the wire',
        why: 'Turning moves the tip. The hole stays at 2 o’clock.',
      },
      {
        text: 'Move down one space and keep the same angle',
        why: 'The same offset one level lower is still off the midline.',
      },
      {
        text: 'Withdraw, move toward the patient’s left, and puncture again',
        why: 'On the bronchoscope 2 o’clock is the patient’s right. A second needle hole is harmless; an off-center dilation is not.',
      },
    ],
    answer: 3,
    referenceIds: ['ghattas-pdt-2021', 'cook-blue-rhino'],
  },
  {
    id: 'pierced',
    lesson: 'needle',
    prompt:
      'Air comes back into the syringe. When the endotracheal tube is moved 1 cm, the needle moves with it. What has happened?',
    options: [
      {
        text: 'The needle has gone through the endotracheal tube',
        why: 'That is what the test is for. Take the needle out, pull the tube back further, and puncture again.',
      },
      {
        text: 'The needle is in the back wall',
        why: 'A needle in the wall is fixed to the trachea. It would not follow the tube.',
      },
      {
        text: 'Nothing: the trachea always moves with the tube',
        why: 'A free tube slides inside the trachea and the needle stays still.',
      },
      {
        text: 'The needle is in the esophagus',
        why: 'Air can come from there, but the needle would not move with the tube.',
      },
    ],
    answer: 0,
    referenceIds: ['cook-blue-rhino'],
  },
  {
    id: 'confirm',
    lesson: 'procedure',
    prompt:
      'The new tube is in and connected. The chest seems to rise, but the CO₂ trace is flat. The endotracheal tube is still in the larynx. What do you do?',
    options: [
      {
        text: 'Wait for ten breaths: CO₂ takes time to appear',
        why: 'In a patient with a pulse the first breath shows CO₂. Each breath may be filling the neck with air.',
      },
      {
        text: 'Order a chest film',
        why: 'It takes minutes and does not show whether the tube is in front of the trachea.',
      },
      {
        text: 'Move the circuit back to the endotracheal tube, then look down the new tube with the bronchoscope',
        why: 'The old airway worked a minute ago. Ventilate through it while you find out where the new one lies. The bronchoscope in the old tube also shows whether the new one entered the lumen.',
      },
      {
        text: 'Take out the endotracheal tube to stop the leak',
        why: 'It is the only proven airway in the room.',
      },
    ],
    answer: 2,
    referenceIds: ['doshi-anzics-2026', 'ics-standards-2014'],
  },
  {
    id: 'deep-neck',
    lesson: 'tube',
    prompt:
      'The front of the trachea lies 4.5 cm below the skin. A standard tube is placed and ventilates well, but the flange stands 1 cm off the skin. What is the risk?',
    options: [
      {
        text: 'None, as long as the cuff seals',
        why: 'The seal is good today. Swelling or a turn in bed is enough to change that.',
      },
      {
        text: 'The tip will reach the right main bronchus',
        why: 'The opposite: too much of the tube is outside the trachea.',
      },
      {
        text: 'The connector will separate from the circuit',
        why: 'It does so no more easily than on any other tube.',
      },
      {
        text: 'It slips in front of the trachea when the patient is turned: use a tube with extra proximal length',
        why: 'The curve is made for a thinner neck. Extra length before the bend puts the cuff and tip back in the trachea.',
      },
    ],
    answer: 3,
    referenceIds: ['walker-depth-2012'],
  },
  {
    id: 'suction',
    lesson: 'first-week',
    prompt: 'Which suction order fits the AARC guideline for a patient with a cuffed 8.0 tube?',
    options: [
      {
        text: 'Every 2 hours with 5 mL saline',
        why: 'Suction by the clock and routine saline are both advised against.',
      },
      {
        text: 'When needed, preoxygenate, catheter under half the lumen, 15 seconds at most',
        why: 'Coarse sounds, visible secretions, a sawtooth flow curve or a falling saturation are the reasons.',
      },
      {
        text: 'When needed, with the largest catheter that passes',
        why: 'A catheter that fills the lumen pulls gas out of the lung and causes collapse.',
      },
      {
        text: 'As little as possible, for up to 30 seconds each time',
        why: 'Fifteen seconds is the limit for each pass.',
      },
    ],
    answer: 1,
    referenceIds: ['blakeman-aarc-2022'],
  },
  {
    id: 'blocked',
    lesson: 'emergencies',
    prompt:
      'Day 20. Severe distress, no CO₂. Oxygen is on the face and the stoma, the inner cannula is out, and a suction catheter stops at 7 cm. What is the next move?',
    options: [
      {
        text: 'Deflate the cuff',
        why: 'The tube is blocked or displaced. With the cuff down the patient may breathe around it through the mouth. If not, the tube comes out.',
      },
      {
        text: 'Bag hard through the tube to push the plug down',
        why: 'If the tube is displaced, the breath goes into the neck.',
      },
      {
        text: 'Pass a stiff bougie to open it',
        why: 'A bougie can make a false passage. If a soft catheter stops, you have your answer.',
      },
      {
        text: 'Get a bronchoscope to see what is blocking it',
        why: 'The next two steps take ten seconds together. A bronchoscope takes minutes.',
      },
    ],
    answer: 0,
    referenceIds: ['mcgrath-ntsp-2012'],
  },
  {
    id: 'fistula',
    lesson: 'emergencies',
    prompt:
      'Day 11. Torrential bright bleeding. Overinflating the cuff has not slowed it. An oral tube is ready. What is the next maneuver?',
    options: [
      {
        text: 'Pack the stoma with gauze around the tube',
        why: 'It hides the bleeding and does not reach the artery.',
      },
      {
        text: 'Press on the carotids on both sides',
        why: 'The innominate artery is below, behind the sternum, and still open.',
      },
      {
        text: 'Oral tube with its cuff below the stoma, tracheostomy tube out, finger through the stoma pressing the artery forward',
        why: 'The cuff protects the lungs and the finger compresses the artery against the sternum, on the way to the operating room.',
      },
      {
        text: 'Tracheostomy tube out and mask ventilation',
        why: 'Without a cuff in the trachea the blood fills the lungs.',
      },
    ],
    answer: 2,
    referenceIds: ['grant-tif-2006', 'joshi-tif-2025'],
  },
  {
    id: 'valve',
    lesson: 'airflow',
    prompt: 'What has to be true before a one-way speaking valve goes on a cuffed tube?',
    options: [
      {
        text: 'Cuff pressure is between 20 and 30 cmH₂O',
        why: 'With the cuff up the patient breathes in and cannot breathe out.',
      },
      {
        text: 'The patient has passed a swallow test',
        why: 'Useful for eating. A valve can go on before that.',
      },
      {
        text: 'The patient is off the ventilator',
        why: 'In-line valves are used on the ventilator, with the cuff down and the settings changed.',
      },
      {
        text: 'The cuff is completely down and air passes out through the mouth',
        why: 'The whole breath has to leave past the tube and through the larynx. Feel it at the mouth first.',
      },
    ],
    answer: 3,
    referenceIds: ['ntsp-speaking-valve', 'medrinal-consensus-2026'],
  },
  {
    id: 'late-stridor',
    lesson: 'later',
    prompt:
      'Ten weeks after decannulation a patient has breathlessness on stairs and a noisy inspiration. Albuterol has not helped. What comes next?',
    options: [
      {
        text: 'Inhaled steroid for late-onset asthma',
        why: 'Asthma wheezes on expiration. After a tracheostomy, noise on inspiration means a narrow trachea until shown otherwise.',
      },
      {
        text: 'Flow-volume loop, CT of the airway and bronchoscopy',
        why: 'Stenosis at the stoma or the cuff appears weeks to months later and is often treated as asthma first.',
      },
      {
        text: 'Echocardiogram for pulmonary hypertension',
        why: 'It does not make breathing noisy.',
      },
      {
        text: 'Reassurance: the scar is still settling',
        why: 'The scar is what narrows the trachea. It gets tighter.',
      },
    ],
    answer: 1,
    referenceIds: ['ghattas-pdt-2021', 'rashid-pdt-2017'],
  },
]
