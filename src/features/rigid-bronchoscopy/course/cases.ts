import type { PracticeCase } from '@/features/procedure-course/course'

import type { RigidLessonId } from './course'

export const cases: PracticeCase<RigidLessonId>[] = [
  {
    id: 'first-look',
    tab: 'The first look',
    title: '62-year-old man, tracheal tumor, easy neck',
    facts: [
      { label: 'Neck', value: 'Extends fully' },
      { label: 'Mouth', value: 'Opens 5 cm' },
      { label: 'Teeth', value: 'Own, sound' },
      { label: 'SpO₂', value: '99% after mask ventilation' },
    ],
    stages: [
      {
        scene:
          'You let the fellow start. The barrel is 6 cm past the teeth. The screen shows one smooth red wall.',
        prompt: 'What do you tell the fellow?',
        options: [
          {
            text: 'Advance slowly; the epiglottis will drop into view',
            why: 'From a blind start each centimeter goes into a wall. This is how a pharynx is torn.',
          },
          {
            text: 'Come back until you see the uvula',
            why: 'The uvula proves the midline. From there the way down is known.',
          },
          {
            text: 'Lower the handle until the wall clears',
            why: 'The tip is against the wall already, and now it would scrape along it.',
          },
          {
            text: 'Ask for a laryngoscope',
            why: 'Useful when the epiglottis cannot be lifted. The problem here is one of direction, and it costs nothing to go back.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'The uvula is found, then the epiglottis. The lip goes under it. The larynx comes into view, but only while the fellow pulls the handle back. You hear steel on the tooth guard.',
        prompt: 'What has to change?',
        options: [
          {
            text: 'Nothing. The view is good; pass the cords quickly',
            why: 'The teeth are carrying the whole load. They break without warning.',
          },
          {
            text: 'A second tooth guard',
            why: 'It spreads the force, but the teeth are still the lever.',
          },
          {
            text: 'Lift the whole barrel forward, off the teeth',
            why: 'The lift comes from the arm, with the thumb between barrel and teeth. If it still needs a lever, extend the neck further.',
          },
          {
            text: 'Turn the lip to 6 o’clock',
            why: 'It then lets the epiglottis fall.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'Cords in full view, lip turned 90°. The barrel is 13 mm wide outside. It stops at the cords, and the right cord moves with it.',
        prompt: 'What now?',
        options: [
          {
            text: 'Take a smaller barrel',
            why: 'A cord that moves with the barrel is being stretched. You can go up a size later, if you need to.',
          },
          {
            text: 'A little oil and a firm push',
            why: 'Force at the cords dislocates an arytenoid. Oil burns if heat is used later.',
          },
          {
            text: 'Give more of the paralytic',
            why: 'The cords are open. The ring below them does not relax.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'An 11 mm barrel passes with a small turning movement. The holes are below the cords, both sides of the chest rise, and the teeth are as they were.',
    lesson: 'intubation',
    referenceIds: ['ppip-rigid', 'flannery-2018'],
  },
  {
    id: 'stiff-neck',
    tab: 'The stiff neck',
    title: '70-year-old woman, tumor in the left main bronchus',
    facts: [
      { label: 'Extension', value: 'Normal' },
      { label: 'Rotation', value: '20° to the right, 60° to the left', alarm: true },
      { label: 'CT', value: 'Tumor 2 cm beyond the carina' },
      { label: 'SpO₂', value: '95% on 2 L/min' },
    ],
    stages: [
      {
        scene: 'You see her in clinic. Fused joints on one side of the neck limit rotation.',
        prompt: 'What does this mean for the plan?',
        options: [
          {
            text: 'Nothing: extension is what counts',
            why: 'Extension gets you into the trachea. A main bronchus also needs rotation.',
          },
          {
            text: 'No rigid bronchoscopy',
            why: 'The trachea is within reach, and most of the work can be done from there.',
          },
          {
            text: 'Barrel in the trachea, flexible scope through it to the tumor',
            why: 'The head has to turn right to line up the left main bronchus. It will not, so plan to work from the trachea.',
          },
          {
            text: 'The same plan, with a longer barrel',
            why: 'Length does not bend it.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'In the room, head turned as far as it goes. The barrel meets the carina. A colleague offers to press the handle over “to straighten the bronchus.”',
        prompt: 'Your answer?',
        options: [
          {
            text: 'Yes, gently',
            why: 'Steel against a bronchus that does not follow tears the back wall at the carina.',
          },
          {
            text: 'Yes, if she gets more of the paralytic',
            why: 'Her joints are fused. A paralytic does not move them.',
          },
          {
            text: 'No. Rotate the barrel by 180° and try again',
            why: 'It turns the lip. The axis of the tube stays where it was.',
          },
          {
            text: 'No. Stay above the carina and work through the barrel',
            why: 'The barrel still gives an airway, suction and room. The flexible scope and long tools do the reaching.',
          },
        ],
        answer: 3,
      },
    ],
    outcome:
      'The tumor is removed with a flexible scope, snare and cryoprobe through the barrel. The left lung opens. The carina has no mark on it.',
    lesson: 'main-bronchus',
    referenceIds: ['ppip-rigid', 'flannery-2018'],
  },
  {
    id: 'four-millimeters',
    tab: '4 millimeters left',
    title: '55-year-old man who sleeps sitting up',
    facts: [
      { label: 'CT', value: 'Tumor in mid-trachea, 4 mm open', alarm: true },
      { label: 'Position', value: 'Cannot lie flat', alarm: true },
      { label: 'Breathing', value: 'Stridor at rest, 28/min', alarm: true },
      { label: 'Below the tumor', value: 'Both lungs open' },
    ],
    stages: [
      {
        scene: 'He is in the holding area on heliox. The team gathers.',
        prompt: 'What has to be true before the first drug?',
        options: [
          {
            text: 'Arterial blood gas back from the laboratory',
            why: 'It will not change the plan. He is in trouble, and you can see it.',
          },
          {
            text: 'You are at the head, barrel in hand, ECMO discussed',
            why: 'If ventilation fails, the barrel past the tumor is the way out. ECMO needs a decision and a team before, not after.',
          },
          {
            text: 'Heliox stopped, so that he can be given 100% oxygen by mask',
            why: 'He depends on it now. Change over in the room, with everybody ready.',
          },
          {
            text: 'An awake tracheal tube in place',
            why: 'It would stop above the tumor and take away the last of the lumen.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'In the room, back up at 45°. Anesthesia asks how you want him induced.',
        prompt: 'What do you ask for?',
        options: [
          {
            text: 'Propofol and rocuronium together, then lay him flat',
            why: 'It removes effort, tone and position at the same moment. If the barrel does not pass, nothing is left.',
          },
          {
            text: 'Midazolam and fentanyl, and start with the barrel while he is awake',
            why: 'A half-sedated patient who coughs against a steel barrel is the worst of both.',
          },
          {
            text: 'Slowly, breathing; paralytic once ventilation is proven',
            why: 'Each step is reversible until you know that you can ventilate. Some experts give a paralytic early; they too prove ventilation first.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'He is asleep. Mask ventilation gets harder, then stops working. SpO₂ is 90% and falling.',
        prompt: 'What now?',
        options: [
          {
            text: 'Barrel in and past the tumor, coring if it blocks',
            why: 'The obstruction is below any mask, tube or neck incision. The barrel is the only thing that goes through it.',
          },
          {
            text: 'Laryngeal mask',
            why: 'It sits above the obstruction, like the mask that has just failed.',
          },
          {
            text: 'Cricothyrotomy',
            why: 'It too ends above the tumor.',
          },
          {
            text: 'Give a paralytic, reposition the mask, and wait for it to work',
            why: 'It may help a closed larynx. It does not open a tumor.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'The barrel is past the tumor in 40 seconds. SpO₂ recovers to 97%. Coring leaves a 12 mm trachea, and he sleeps flat that night.',
    lesson: 'shared-airway',
    referenceIds: ['ppip-rigid', 'hartigan-2022', 'conacher-2004'],
  },
  {
    id: 'one-lung',
    tab: 'One quiet side',
    title: '66-year-old woman, jet ventilation, right main bronchus',
    facts: [
      { label: 'SpO₂', value: '84%', alarm: true },
      { label: 'Chest', value: 'Left side still', alarm: true },
      { label: 'Blood pressure', value: '118/66' },
      { label: 'Barrel', value: 'Tip in the right main bronchus' },
    ],
    stages: [
      {
        scene: 'You have been working in the right main bronchus for three minutes.',
        prompt: 'First move?',
        options: [
          {
            text: 'Raise the driving pressure',
            why: 'It drives more into the lung that already gets everything.',
          },
          {
            text: 'Needle into the left chest to decompress it',
            why: 'The left side is quiet because the jet points right. Her blood pressure is normal.',
          },
          {
            text: 'Draw the tip back above the carina',
            why: 'It is the likeliest cause and the quickest to change. In 2 seconds you know.',
          },
          {
            text: 'Finish; the right lung is enough',
            why: 'At 84% and falling, it is not.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'Back in the trachea. Both main bronchi are clean. The left chest rises. The right, which had been fine, now does not. SpO₂ 80%, blood pressure 64/38.',
        prompt: 'What is this, and what do you do?',
        options: [
          {
            text: 'Tension pneumothorax on the right: stop the jet and decompress',
            why: 'New silence on the jetted side with a collapsing blood pressure. Treat now, without imaging, then place a chest tube before the jet starts again.',
          },
          {
            text: 'Clot in the right main bronchus: look again with the flexible scope',
            why: 'You have just seen it clean, and clot does not drop the blood pressure to 64.',
          },
          {
            text: 'Too much propofol: fluids and phenylephrine',
            why: 'It can lower the blood pressure. It does not silence one side of the chest.',
          },
          {
            text: 'Portable chest film',
            why: 'She may arrest while the plate is being placed.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'A rush of air, and the systolic pressure is back at 110. With a chest tube in, the procedure is finished on a closed circuit.',
    lesson: 'main-bronchus',
    referenceIds: ['jet-anesthesia', 'putz-2016', 'fernandez-2006'],
  },
  {
    id: 'climbing-co2',
    tab: 'Climbing CO₂',
    title: '59-year-old man with COPD on high-frequency jet',
    facts: [
      { label: 'SpO₂', value: '97%' },
      { label: 'Transcutaneous CO₂', value: '85 mmHg, rising', alarm: true },
      { label: 'Jet', value: '150/min, 16 psi' },
      { label: 'Chest', value: 'Falls between breaths' },
    ],
    stages: [
      {
        scene: 'Laser resection of a tracheal tumor, 25 minutes in.',
        prompt: 'What do you change on the jet?',
        options: [
          {
            text: 'Rate up to 200',
            why: 'Smaller breaths and a shorter way out. CO₂ rises faster.',
          },
          {
            text: 'Oxygen up to 100%',
            why: 'His oxygenation is fine, and you are using a laser.',
          },
          {
            text: 'Caps on the open ports',
            why: 'It closes the way out for a jet, in a patient who already empties slowly.',
          },
          {
            text: 'Driving pressure up, rate down',
            why: 'Bigger breaths and more time to breathe out. In COPD the lower rate matters most. In one series a PaCO₂ of 60 to 100 mmHg for the length of a case did no serious harm; one that keeps rising is not.',
          },
        ],
        answer: 3,
      },
      {
        scene:
          'CO₂ is falling. You pass a suction catheter and forceps beside the telescope. The chest rises, rises again, and does not fall.',
        prompt: 'Now?',
        options: [
          {
            text: 'Suction harder through the catheter to pull the gas out',
            why: 'The catheter is part of what blocks the way.',
          },
          {
            text: 'Stop the jet, then empty the barrel',
            why: 'Stop what goes in first. Then make room for what must come out.',
          },
          {
            text: 'Lower the rate by 20 and watch',
            why: 'Any breath that goes in now stays there.',
          },
        ],
        answer: 1,
      },
    ],
    outcome:
      'The chest falls within seconds. From now on it is one instrument at a time, and somebody calls each rise and fall. CO₂ is 52 at the end.',
    lesson: 'ventilation',
    referenceIds: ['pg-anesthesia', 'biro-2000', 'putz-2016'],
  },
  {
    id: 'laser',
    tab: 'Before the laser',
    title: '61-year-old woman, tumor ready for laser',
    facts: [
      { label: 'Ventilation', value: 'Manual jet, 100% oxygen', alarm: true },
      { label: 'Tool', value: 'Laser fiber through a flexible scope' },
      { label: 'SpO₂', value: '100%' },
      { label: 'On the table', value: 'Saline, 50 mL syringe' },
    ],
    stages: [
      {
        scene:
          'The laser is on standby. “Do not worry about the oxygen,” says the anesthesiologist. “The jet pulls in so much air that she never gets 100%.”',
        prompt: 'What do you say?',
        options: [
          {
            text: 'Agree, and use short bursts',
            why: 'The first burst is enough. Oxygen in the trachea on such a jet stays far above what is safe for heat.',
          },
          {
            text: 'Blend to 40% or less, and wait 1 to 3 minutes',
            why: 'Set it, wait for the high oxygen to wash out, hear it confirmed, and only then arm the laser.',
          },
          {
            text: 'Nitrous oxide in place of air, to dilute the oxygen',
            why: 'Nitrous oxide feeds a flame as oxygen does.',
          },
          {
            text: 'Switch to argon plasma, which needs no such care',
            why: 'It is a source of ignition like any other.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'Oxygen is at 35%. During the third minute of laser a flash runs along the flexible scope. Smoke comes out of the barrel.',
        prompt: 'In the same second, the team does what?',
        options: [
          {
            text: 'Gases off, burning scope out, saline in',
            why: 'Oxygen, fuel and heat are taken away together. The steel barrel does not burn and stays as the airway.',
          },
          {
            text: 'Everything out, the barrel first',
            why: 'Without the barrel you have an injured airway and nothing in it.',
          },
          {
            text: 'Saline first, then see whether the gas needs to be stopped',
            why: 'While gas flows the fire is being fed.',
          },
          {
            text: 'Laser off, and look for the source',
            why: 'The laser has done its part. What burns now is the scope.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'The fire is out in 5 seconds. She is ventilated with low oxygen through the barrel. The mucosa is pale over 1 cm. She stays in the ICU for a night and looks well at the second bronchoscopy.',
    lesson: 'shared-airway',
    referenceIds: ['asa-fire-2013', 'ppip-energy'],
  },
  {
    id: 'peanut',
    tab: 'Three weeks of cough',
    title: '58-year-old man who choked on peanuts',
    facts: [
      { label: 'CT', value: 'Object in the bronchus intermedius' },
      { label: 'Flexible attempt', value: 'Failed yesterday; it broke', alarm: true },
      { label: 'SpO₂', value: '95% on air' },
      { label: 'Mucosa', value: 'Granulation around it' },
    ],
    stages: [
      {
        scene: 'He is breathing comfortably. The referring team asks for the next step.',
        prompt: 'What do you offer?',
        options: [
          {
            text: 'Antibiotics and steroids for a week, then a second flexible attempt',
            why: 'A nut swells, softens and breaks further, and granulation grows. A short course of steroid before removal is described; a week’s wait and the same approach again is not.',
          },
          {
            text: 'Rigid bronchoscopy, with a flexible scope and cryoprobe at hand',
            why: 'After a failed flexible attempt the rigid scope succeeded in 6 of 7 at the Mayo Clinic. The barrel protects the airway on the way out.',
          },
          {
            text: 'Bronchotomy',
            why: 'It is needed for very few. Try the barrel first.',
          },
          {
            text: 'Chest physiotherapy, head down',
            why: 'It may shift the object to where it blocks the trachea.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'The barrel is just above the nut. The granulation oozes as soon as it is touched.',
        prompt: 'What do you do before grasping?',
        options: [
          {
            text: 'Grasp quickly before the view goes',
            why: 'You would close the jaws on something you cannot see.',
          },
          {
            text: 'Push the nut a little deeper, past the granulation',
            why: 'Deeper, it leaves the reach of the barrel.',
          },
          {
            text: 'Suction, and dilute epinephrine on the mucosa',
            why: 'It shrinks and dries the rim. Then you see both sides of the nut and can place the jaws around it.',
          },
        ],
        answer: 2,
      },
      {
        scene: 'The nut is out in one piece with the barrel. Everybody relaxes.',
        prompt: 'Are you finished?',
        options: [
          {
            text: 'Yes. It came out whole',
            why: 'It broke yesterday. Where is the rest?',
          },
          {
            text: 'Yes. A chest film tomorrow will show any fragment',
            why: 'Most nuts do not show on a film.',
          },
          {
            text: 'No. A course of steroids has to start first',
            why: 'Swelling may need them. That is not what remains to be done now.',
          },
          {
            text: 'No. Barrel back in, and look at both lungs',
            why: 'A second piece is easily missed, and pus has collected behind this one. Clear it while he is asleep.',
          },
        ],
        answer: 3,
      },
    ],
    outcome:
      'Half a nut comes out of the left lower lobe. The right lower lobe drains pus and opens. He goes home the next day.',
    lesson: 'foreign-body',
    referenceIds: ['limper-1990', 'ppip-rigid'],
  },
  {
    id: 'unstable-neck',
    tab: 'The unstable neck',
    title: '67-year-old woman with rheumatoid arthritis',
    facts: [
      { label: 'Neck', value: 'C1–C2 unstable, in a collar', alarm: true },
      { label: 'CT', value: 'Tumor closes 70% of the lower trachea' },
      { label: 'Breathing', value: 'Short of breath on stairs' },
      { label: 'SpO₂', value: '96% on air' },
    ],
    stages: [
      {
        scene: 'She is referred for “rigid debulking this week.”',
        prompt: 'What do you offer?',
        options: [
          {
            text: 'Rigid bronchoscopy, with the head held in line',
            why: 'Held in line, the barrel does not reach the larynx. Extension is the whole technique, and here it can crush the cord.',
          },
          {
            text: 'Rigid bronchoscopy after a small dose of paralytic, so that less force is needed',
            why: 'Muscle tone is part of what holds this joint together.',
          },
          {
            text: 'Flexible debulking through a tube placed with the neck still',
            why: 'A flexible scope follows any curve. Slower, but the neck does not move.',
          },
          {
            text: 'No treatment is possible',
            why: 'Flexible debulking, a stent, radiation and surgery are all open to her.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'Six months later. She has a tracheostomy after neck surgery. The tumor is back, and it bleeds. Flexible suction cannot keep up.',
        prompt: 'Does the barrel have a place now?',
        options: [
          {
            text: 'Yes, through the stoma',
            why: 'From the stoma the trachea is a straight line that needs no extension. A short tracheoscope is easiest to handle.',
          },
          {
            text: 'Yes, through the mouth: the neck has been fixed',
            why: 'It is fixed so that it cannot extend. The line is closed for good.',
          },
          {
            text: 'No, the neck still rules it out',
            why: 'The neck rules out the way through the mouth. It is not the only way in.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'The barrel goes in through the stoma, compresses the bleeding and cores the tumor. Radiation follows.',
    lesson: 'candidates',
    referenceIds: ['ppip-rigid', 'batra-2018'],
  },
  {
    id: 'ventilator',
    tab: 'On the ventilator',
    title: '64-year-old man, second failed breathing trial',
    facts: [
      { label: 'Cause', value: 'Tumor closes the right main bronchus' },
      { label: 'Ventilator', value: 'FiO₂ 0.6, PEEP 5' },
      { label: 'Oncology', value: 'New diagnosis, treatable' },
      { label: 'Family', value: 'Asks whether to stop' },
    ],
    stages: [
      {
        scene: 'The ICU asks whether anything can be done.',
        prompt: 'What do you need to know first?',
        options: [
          {
            text: 'Whether open, perfused lung lies beyond the tumor',
            why: 'Opening a door helps only if there is a room behind it. A thin flexible bronchoscope past the tumor and a contrast CT tell you.',
          },
          {
            text: 'The exact histology',
            why: 'It guides treatment later. The bronchus can be opened without it, and you will get tissue.',
          },
          {
            text: 'Whether he can first come off the ventilator for a day',
            why: 'He cannot, and that is the reason to act.',
          },
          {
            text: 'His lung function from last year',
            why: 'It was before the tumor closed a lung.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'The flexible scope slips past: open bronchi with pus, and the lung enhances on CT. His daughter asks what you expect.',
        prompt: 'What do you tell her?',
        options: [
          {
            text: '“He will be off the ventilator tomorrow.”',
            why: 'Some patients are. You cannot promise it.',
          },
          {
            text: '“About half come off it soon after. The cancer stays.”',
            why: 'In a series of 19 ventilated patients 10 came off at once. The figure is honest, and so is its limit.',
          },
          {
            text: '“The risk of a procedure is too high while he is on a ventilator.”',
            why: 'Being on the ventilator because of the tumor is a reason for the procedure.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'You will exchange his tube for the barrel. At PEEP 5 he saturates 94%. A colleague asks what worries you most about the exchange.',
        prompt: 'What do you say?',
        options: [
          {
            text: 'His teeth',
            why: 'They matter, as in everybody. They are not special to him.',
          },
          {
            text: 'Infection from the pus',
            why: 'Draining it is part of the treatment.',
          },
          {
            text: 'A change of ventilator mode',
            why: 'It is planned for and easy to reverse.',
          },
          {
            text: 'The barrel does not seal, so PEEP is lost',
            why: 'He may lose lung volume as soon as the cuff goes down. Pre-oxygenate, pack the mouth, be quick, and agree at what saturation you go back.',
          },
        ],
        answer: 3,
      },
    ],
    outcome:
      'The right main bronchus is open after 40 minutes. He leaves the ventilator two days later and starts chemotherapy the next week.',
    lesson: 'candidates',
    referenceIds: ['colt-1997', 'ost-complications-2015', 'ppip-rigid'],
  },
  {
    id: 'recovery',
    tab: 'Two calls from recovery',
    title: '48-year-old woman after dilation of a subglottic stenosis',
    facts: [
      { label: 'Procedure', value: 'Balloon, then two barrels' },
      { label: 'Paralytic', value: 'Reversed, checked' },
      { label: 'Barrel out', value: '3 minutes ago' },
      { label: 'SpO₂', value: '88%', alarm: true },
    ],
    stages: [
      {
        scene:
          'First call. Her chest heaves and the neck pulls in. There is no sound and no fog on the mask.',
        prompt: 'What do you do?',
        options: [
          {
            text: 'Nebulized epinephrine',
            why: 'It has to be breathed in. Nothing is going in.',
          },
          {
            text: 'More reversal agent',
            why: 'Weak patients do not heave like this. Strength was checked.',
          },
          {
            text: 'Suction, jaw thrust, and steady pressure by mask with 100% oxygen',
            why: 'Effort without sound is a closed larynx. Most open with this. Then propofol, and a small dose of succinylcholine as the last step.',
          },
          {
            text: 'Barrel back in at once',
            why: 'The cords are shut. You would force them.',
          },
        ],
        answer: 2,
      },
      {
        scene: 'It passes within 20 seconds. She wakes and talks.',
        prompt: 'Where does she spend the night?',
        options: [
          {
            text: 'At home, with a phone number',
            why: 'If the subglottis swells tonight, the airway closes far from anyone who can open it.',
          },
          {
            text: 'In the hospital, watched',
            why: 'She has just had laryngospasm at a freshly dilated subglottis, and swelling shows itself between 2 and 24 hours.',
          },
          {
            text: 'Intubated in the ICU',
            why: 'She is awake, strong and clear. A tube adds injury at the place you have just treated.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'Second call, six hours later. Noisy breathing in, voice hoarse, SpO₂ 93%, respiratory rate 26.',
        prompt: 'What now?',
        options: [
          {
            text: 'Jaw thrust and a mask, as before',
            why: 'Now air moves, with noise. This is a swollen subglottis, not closed cords.',
          },
          {
            text: 'Lorazepam, because she is frightened',
            why: 'She is frightened because the airway is closing. Sedation takes away the effort that keeps it going.',
          },
          {
            text: 'CT of the neck',
            why: 'It lays her flat, away from help, to show what you already know.',
          },
          {
            text: 'Sit up, humid oxygen, nebulized epinephrine, and look at the larynx early',
            why: 'The lumen is small already, and little swelling closes it. Heliox can buy time. If she tires, intubate early with a small tube.',
          },
        ],
        answer: 3,
      },
    ],
    outcome:
      'The stridor settles in an hour. The next morning a look with the thin scope shows a 10 mm subglottis, and she goes home.',
    lesson: 'finish',
    referenceIds: ['ppip-rigid', 'pg-anesthesia'],
  },
]
