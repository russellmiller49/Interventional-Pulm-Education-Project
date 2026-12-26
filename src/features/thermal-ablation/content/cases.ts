import type { PracticeCase } from '@/features/procedure-course/course'

import type { LessonId } from './course'

export const practiceCases: PracticeCase<LessonId>[] = [
  {
    id: 'bleeding-trachea',
    tab: 'A tumor that bleeds on touch',
    title: 'A 66-year-old with stridor and a tumor of the mid trachea',
    facts: [
      {
        label: 'CT',
        value: 'Broad tumor on the right wall, 70% of the lumen, open trachea beyond',
      },
      { label: 'Airway', value: 'Rigid barrel in place, general anesthesia' },
      { label: 'Tool', value: 'Nd:YAG laser, 30 W, pulses of 0.7 seconds' },
      { label: 'SpO₂', value: '97%' },
    ],
    stages: [
      {
        scene:
          'Suction made the tumor bleed, and it has been dried. You want to coagulate it before coring. Anesthesia turned the oxygen down a moment ago: inspired 30%, expired 55%.',
        prompt: 'The laser is ready. What do you do?',
        options: [
          {
            text: 'Start: the inspired oxygen is already below 40%',
            why: 'The gas around your fiber is a mixture of what goes in and what comes out. At 55% expired, char or a suction catheter can still flare.',
          },
          {
            text: 'Start with half the power, and rinse with saline between pulses',
            why: 'Low power still reaches the temperature at which things catch fire. Oxygen is the part you can take away.',
          },
          {
            text: 'Wait until the expired oxygen is at 40% too',
            why: 'Oxygen stored in lungs and circuit takes one to several minutes to wash out. Higher fresh gas flow makes it faster.',
          },
          {
            text: 'Give one pulse to see whether it is safe',
            why: 'A fire is not a test result you can take back. The number on the monitor tells you the same thing.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'Both numbers are at 30%. From 1 cm away the first pulses turn the surface pale. You stay on one place, and after several pulses it is black. The next pulses make smoke, and the tumor no longer whitens around it.',
        prompt: 'What now?',
        options: [
          {
            text: 'Lift the char off with forceps, then single pulses on a fresh spot',
            why: 'Char takes up nearly all of the light at the surface and burns easily. Once it is off, light enters the tumor again.',
          },
          {
            text: 'Go to 40 W to get through the black layer',
            why: 'More power on char makes it hotter and thicker. The energy never reaches the vessels below, and the fire risk rises.',
          },
          {
            text: 'Bring the fiber to 3 mm and keep the same power',
            why: 'The power density rises more than four times. You would vaporize a crater into a tumor whose vessels are still open.',
          },
          {
            text: 'Hold the pedal for 3 seconds instead of tapping it',
            why: 'Longer on one spot is what made the char. It also brings you closer to a pop.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'Most of the surface is now pale and firm. In a place you had returned to several times there is a dull pop. Bright blood wells up and runs toward the carina.',
        prompt: 'What is your first move?',
        options: [
          {
            text: 'Laser into the bleeding point until it stops',
            why: 'You cannot see the vessel. Blood absorbs the light and chars, and the hole gets deeper.',
          },
          {
            text: 'Argon plasma over the area',
            why: 'It seals an oozing surface that you can see and keep dry. Here a torn vessel lies open under a stream of blood, and gas could enter it.',
          },
          {
            text: 'Take out the barrel and intubate',
            why: 'The barrel is your best tool: it ventilates, takes a large suction and presses. Do not give it up.',
          },
          {
            text: 'Laser to standby, press the barrel on the point, and suction',
            why: 'Pressure stops the blood while the other hand clears the airway. Then you have time for cold saline and a clear view.',
          },
        ],
        answer: 3,
      },
    ],
    outcome:
      'Two minutes of pressure and iced saline stop the bleeding. The coagulated tumor is cored out with the barrel, and the last bleeding points are pressed dry. The trachea is open to 90%.',
    lesson: 'power',
    referenceIds: ['ppip-laser', 'remz-2013', 'bezzi-2023', 'cavaliere-2000', 'huang-2022'],
  },
  {
    id: 'left-upper-orifice',
    tab: 'The last 2 millimeters',
    title: 'A 71-year-old with squamous cancer at the left upper lobe orifice',
    facts: [
      { label: 'Aim', value: 'Relief of breathlessness; radiation follows next week' },
      { label: 'Done so far', value: 'Bulk cored out, the lobe is aerated again' },
      {
        label: 'What is left',
        value: 'A rim of tumor 2 mm thick on the upper and back wall of the orifice',
      },
      {
        label: 'CT',
        value: 'No fat between the bronchus and the vessel above and behind it',
        alarm: true,
      },
    ],
    stages: [
      {
        scene: 'The Nd:YAG fiber is still in your hand, and the rim is easy to reach.',
        prompt: 'What lies just behind this wall?',
        options: [
          {
            text: 'The left pulmonary artery',
            why: 'It arches over the left main bronchus and runs down behind the upper lobe bronchus. The vessel in front of this bronchus is the upper pulmonary vein.',
          },
          {
            text: 'The esophagus',
            why: 'It lies behind the trachea and the first part of the left main bronchus, not at the upper lobe.',
          },
          {
            text: 'The azygos vein',
            why: 'That is on the right, where it arches over the right main bronchus.',
          },
          {
            text: 'Aerated lung only',
            why: 'The CT shows a vessel without any fat between. Read the scan again before you aim heat at a wall.',
          },
        ],
        answer: 0,
      },
      {
        scene: 'The lumen is open and the lobe is ventilated.',
        prompt: 'What do you do with the rim?',
        options: [
          {
            text: 'Nd:YAG, 20 W, two short pulses',
            why: 'This light reaches several millimeters at any power. The wall and the artery lie within that range.',
          },
          {
            text: 'Argon plasma, painted lightly over it',
            why: 'It reaches 1 to 3 mm. Tumor has replaced part of this wall, so there may be less than that before the artery.',
          },
          {
            text: 'Leave it for the radiation',
            why: 'The aim was an open bronchus, and it is open. Two more millimeters bring no breath and put the artery at risk.',
          },
          {
            text: 'Freeze it and pull it off',
            why: 'Pulling on tumor that is stuck to the wall can take wall with it, and here the artery is what holds it.',
          },
        ],
        answer: 2,
      },
      {
        scene: 'The cut surface oozes slowly. The patient is stable, SpO₂ 96%.',
        prompt: 'How do you stop it?',
        options: [
          {
            text: 'Forced coagulation with the probe, 5 seconds on each point',
            why: 'Five seconds with a contact probe went about 2 mm deep in patients. That is the thickness of this rim.',
          },
          {
            text: 'Laser from 2 cm away, so that it stays shallow',
            why: 'Distance widens the spot and slows the heating. It does not change how far Nd:YAG light travels in tissue.',
          },
          {
            text: 'A stent across the orifice',
            why: 'An ooze needs no stent, and one placed here can block the lobe you have just opened.',
          },
          {
            text: 'Iced saline, and pressure with a balloon or the scope',
            why: 'An ooze usually stops with cold, pressure and a few minutes of patience, and none of them reaches the artery.',
          },
        ],
        answer: 3,
      },
    ],
    outcome:
      'The oozing stops after two rinses and three minutes of pressure. The rim is left alone, the lobe stays aerated, and radiation starts six days later.',
    lesson: 'light',
    referenceIds: ['ppip-laser', 'cavaliere-2000', 'van-boxem-2000', 'ppip-cautery'],
  },
  {
    id: 'web-by-effect',
    tab: 'A generator without watts',
    title: 'A 44-year-old with a thin web below the cricoid',
    facts: [
      { label: 'History', value: 'Intubated for 9 days last spring' },
      { label: 'Bronchoscopy', value: 'Web 3 mm thick, opening 6 mm, firm cartilage behind it' },
      { label: 'Plan', value: 'Needle knife, then a balloon' },
      { label: 'Oxygen', value: '30% inspired and expired' },
    ],
    stages: [
      {
        scene:
          'You trained on a generator set to 30 W. This one shows modes and effects from 0.1 to 10, and no power to choose.',
        prompt: 'How do you find the setting for your first cut?',
        options: [
          {
            text: 'Effect 3, since 30 W equals effect 3',
            why: 'No such conversion exists. The generator holds the effect on tissue steady and lets the watts vary with it.',
          },
          {
            text: 'A cutting mode at a low effect, one short cut, look, then step up',
            why: 'You titrate to what you see: a clean line that opens, with a thin pale edge. Go up only if the knife drags.',
          },
          {
            text: 'The highest effect, for the shortest possible time',
            why: 'The deepest cut on the first touch, before you know how this generator behaves in this tissue.',
          },
          {
            text: 'Soft coagulation, because it is the gentlest mode',
            why: 'It stays below 200 V, so it cannot cut. It would cook the web slowly, and a burned web scars again.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'The low effect cuts cleanly. The web has the same thickness all the way around.',
        prompt: 'Which cuts do you make?',
        options: [
          {
            text: 'One long cut at 6 o’clock, where the wall is soft',
            why: 'The soft back wall has no cartilage, and the esophagus lies behind it. The knife stays away from there.',
          },
          {
            text: 'One circular cut that removes the web',
            why: 'A ring without mucosa heals as a ring of scar, often tighter than the first.',
          },
          {
            text: 'Six cuts evenly spaced around the ring',
            why: 'Too little healthy mucosa stays between them, and one of them falls on the back wall.',
          },
          {
            text: 'Short cuts at 12, 3 and 9 o’clock',
            why: 'Each takes less than a second. The strips of mucosa between them let the airway heal without a new ring.',
          },
        ],
        answer: 3,
      },
      {
        scene: 'Three clean cuts. The edges ooze a little, and the opening is now 9 mm.',
        prompt: 'What next?',
        options: [
          {
            text: 'Suction, a little cold saline, then the balloon',
            why: 'A clean cut has a thin sealed edge, so some oozing is expected and stops with cold and pressure. The balloon opens the ring along your cuts.',
          },
          {
            text: 'Forced coagulation along each cut',
            why: 'It stops the ooze and leaves a wide burn. In a benign narrowing the burn is what comes back as scar.',
          },
          {
            text: 'Deepen the cuts until the opening is 14 mm',
            why: 'Behind the web lies cartilage. The knife divides the ring of scar, and the balloon does the widening.',
          },
          {
            text: 'A covered metal stent, to hold it open',
            why: 'A thin web seldom needs one, and a metal stent in a benign narrowing brings granulation and is hard to remove.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'A balloon widens the opening to 14 mm, and the oozing stops. Three months later the voice is normal and the trachea measures 13 mm.',
    lesson: 'waveforms',
    referenceIds: ['vio3-manual', 'practical-guide', 'ppip-cautery', 'marin-gabriel-2019'],
  },
  {
    id: 'tumor-on-a-stalk',
    tab: 'Loop around a stalk',
    title: 'A 58-year-old with a round tumor in the left main bronchus',
    facts: [
      { label: 'Symptoms', value: 'Wheeze on one side, two pneumonias this year' },
      { label: 'Bronchoscopy', value: 'Smooth tumor, 12 mm, on a stalk from the back wall' },
      { label: 'Airway', value: 'Tube size 8.5, flexible bronchoscope' },
      { label: 'Oxygen', value: '30% inspired and expired, SpO₂ 95%' },
    ],
    stages: [
      {
        scene: 'The tumor swings when you push it with the closed sheath.',
        prompt: 'How do you place the snare?',
        options: [
          {
            text: 'Close the loop around the widest part of the tumor',
            why: 'The wire would run through tumor. It bleeds, and the base stays behind.',
          },
          {
            text: 'Open it in the lumen, slip it down to the stalk, close to resistance',
            why: 'The loop holds a small neck, a little off the wall. A small area means high density just where you want the cut.',
          },
          {
            text: 'Press the open loop flat on the wall, then close',
            why: 'It gathers the back wall into the loop. You would cut soft wall, with the esophagus behind it.',
          },
          {
            text: 'Close it fast and hard, then switch the current on',
            why: 'The wire cuts cold. The stalk is through before any vessel in it has been sealed.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'The loop holds the stalk, and the tumor lifts away from the wall. The stalk is 4 mm thick and carries a visible vessel.',
        prompt: 'Which output suits it best?',
        options: [
          {
            text: 'Continuous cutting current at a high effect',
            why: 'It is through in a moment with a rim too thin to close that vessel.',
          },
          {
            text: 'Spray coagulation',
            why: 'It is made to spark across air to a surface. A closed loop on a stalk needs current between wire and tissue.',
          },
          {
            text: 'Soft coagulation until the stalk falls off',
            why: 'Without sparks the wire does not cut. Heat creeps down the stalk into the wall while you wait.',
          },
          {
            text: 'A snare mode that takes turns between cutting and coagulation',
            why: 'Coagulation seals the vessel, then a short cut moves the wire on. Your assistant closes slowly and evenly.',
          },
        ],
        answer: 3,
      },
      {
        scene:
          'The stalk parts with little blood. The tumor drops onto the carina, and the saturation falls to 86%.',
        prompt: 'What comes first?',
        options: [
          {
            text: 'Turn the oxygen to 100% and wait for the saturation to recover',
            why: 'With the pedal up and the snare out, oxygen is right. It does not move a tumor that blocks both main bronchi.',
          },
          {
            text: 'Treat the base before it bleeds',
            why: 'The base is dry. The patient is losing the airway to the tumor, not to the base.',
          },
          {
            text: 'Catch the tumor and bring it up into the tube or out',
            why: 'Basket, forceps, cryoprobe or strong suction: whatever is ready. Scope, tumor and, if need be, the tube come out together.',
          },
          {
            text: 'Laser the tumor into smaller pieces where it lies',
            why: 'Slow, smoky and at a low oxygen, in a patient who cannot spare any. It is loose: take it out.',
          },
        ],
        answer: 2,
      },
    ],
    outcome:
      'A cryoprobe freezes to the tumor and takes it out in one piece with the bronchoscope. Pathology finds a hamartoma. The base is dry, and the marked stalk is free of tumor.',
    lesson: 'electrodes',
    referenceIds: ['ppip-cautery', 'practical-guide', 'vio3-manual'],
  },
  {
    id: 'falling-co2',
    tab: 'The CO₂ falls',
    title: 'A 62-year-old during argon plasma treatment of the bronchus intermedius',
    facts: [
      { label: 'Why', value: 'Oozing bed after a renal metastasis was cored out' },
      { label: 'Setting', value: 'Argon plasma, 30 W, 0.8 L/min' },
      { label: 'Bronchoscope', value: 'Wedged in the bronchus' },
      { label: 'Ventilation', value: 'Positive pressure through a tube, 30% oxygen' },
    ],
    stages: [
      {
        scene:
          'During the fourth burst blood hides the tip. The end-tidal CO₂ drops from 36 to 14 mmHg, and the heart rate from 82 to 38. The ST segments rise.',
        prompt: 'Your first action?',
        options: [
          {
            text: 'Ask for atropine',
            why: 'It may help the rate. While you wait for it, argon is still flowing into the wall.',
          },
          {
            text: 'Look for a pneumothorax with ultrasound',
            why: 'Worth a look soon, since it can also do this. It takes a minute that the source of gas should not have.',
          },
          {
            text: 'Pedal up, argon off, probe out',
            why: 'Gas embolism until shown otherwise. The source stops in one second, and only you can stop it.',
          },
          {
            text: 'Finish this burst, so that the field is dry',
            why: 'Every second of gas adds to what is already in the heart.',
          },
        ],
        answer: 2,
      },
      {
        scene: 'The argon is off and you have called it out. Blood pressure 64/38, heart rate 40.',
        prompt: 'What do you and anesthesia do next?',
        options: [
          {
            text: '100% oxygen, flat on the back, fluid and vasopressors',
            why: 'Oxygen draws gas out of the bubbles, and pressure pushes them through. Be ready to start compressions.',
          },
          {
            text: 'Head down and left side down, to trap the gas in the heart',
            why: 'That is taught for air in the veins, on its way to the right heart. This gas is in arteries and goes where the blood goes, so the patient lies flat.',
          },
          {
            text: 'CT of head and chest at once',
            why: 'With this blood pressure the patient does not travel. A scan can come once there is a circulation.',
          },
          {
            text: 'Keep oxygen at 30%, because the airway was just burned',
            why: 'That limit belongs to the moment of heat. With the pedal up and the probe out, no spark is left.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'The circulation recovers in six minutes. On waking, the left arm is weak. An hour later the arm is strong again. The hyperbaric unit, 20 minutes away, asks whether you still want to send the patient.',
        prompt: 'What do you answer?',
        options: [
          {
            text: 'No: the deficit has gone, so the gas has gone',
            why: 'A bubble that moves on can be followed by another, and injured vessels swell. Patients have become worse again after clearing.',
          },
          {
            text: 'Yes: symptoms can come back after they clear',
            why: 'The deficit showed that gas reached the brain. Oxygen stays on, and the patient travels flat with a team that can treat an arrest.',
          },
          {
            text: 'Only if a CT shows gas in the brain',
            why: 'Early scans are often normal in gas embolism. A normal one would not change your answer.',
          },
          {
            text: 'Tomorrow, after a night in intensive care',
            why: 'Hyperbaric oxygen works best early. The hours of waiting are the hours in which it helps.',
          },
        ],
        answer: 1,
      },
    ],
    outcome:
      'One hyperbaric session the same afternoon. The patient goes home after four days without a deficit. The report names gas embolism, and the next treatment will not use argon.',
    lesson: 'gas',
    referenceIds: [
      'reddy-2008',
      'oberg-2021',
      'feller-kopman-2008',
      'kanchustambham-2017',
      'tsushima-2024',
      'jingami-2025',
    ],
  },
  {
    id: 'defibrillator',
    tab: 'A defibrillator in the path',
    title: 'A 69-year-old with a defibrillator and a tumor in the right main bronchus',
    facts: [
      { label: 'Device', value: 'Defibrillator, left chest, checked last month' },
      { label: 'Rhythm', value: 'Sinus 74, pacing 2% of the time' },
      { label: 'Heart', value: 'Ejection fraction 28%, one shock two years ago', alarm: true },
      { label: 'Plan', value: 'Contact cautery, pad on the right thigh' },
    ],
    stages: [
      {
        scene: 'The device clinic is on the phone. The patient does not depend on pacing.',
        prompt: 'What must be in place before the first burst?',
        options: [
          {
            text: 'Shock therapies off, external defibrillator on, pulse waveform in view',
            why: 'Noise can look like fibrillation to the device. While its shocks are off, you hold the only defibrillator, so the pads are on the chest.',
          },
          {
            text: 'Nothing, since the pad is far from the device',
            why: 'The tip lies in the middle of the chest. In one registry current disturbed the device in nearly half of the thoracic operations.',
          },
          {
            text: 'A magnet on the device, to make it pace at a fixed rate',
            why: 'On a defibrillator the magnet suspends shocks and leaves pacing alone. It is one way to turn shocks off, not a way to secure the rhythm.',
          },
          {
            text: 'A drug that suppresses arrhythmia, and the device left on',
            why: 'The danger is a shock for noise that is no arrhythmia at all. No drug prevents that.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'A magnet is taped on, and the external defibrillator is connected. During a burst of 4 seconds the ECG disappears in noise, and the pulse waveform goes flat for 3 seconds. It returns when you let go.',
        prompt: 'What happened?',
        options: [
          {
            text: 'The probe touched the heart through the bronchus',
            why: 'The tip is on the tumor. The current itself is too fast to stimulate the heart.',
          },
          {
            text: 'The heart was slow just then, and noise held back the pacing',
            why: 'The device read the noise as heartbeats. Two percent of the time this patient needs it, and this was such a moment.',
          },
          {
            text: 'The device gave a shock',
            why: 'The magnet holds back shocks, and a shock makes the patient jerk.',
          },
          {
            text: 'The arterial line failed because of the noise',
            why: 'Noise makes a line ragged, not flat. Take a flat waveform as no pulse until you have felt one.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'The rhythm is stable again. Half of the tumor is still there.',
        prompt: 'How do you go on?',
        options: [
          {
            text: 'The same way, with bursts of up to 5 seconds',
            why: 'You have just seen what 4 seconds do in this patient. Five is an upper limit, not a promise.',
          },
          {
            text: 'Take the magnet off, so that the device can pace',
            why: 'The magnet did not stop the pacing. Without it the next burst can end in a shock.',
          },
          {
            text: 'Change to argon plasma, which touches nothing',
            why: 'Its current runs through the chest to the same pad, and the device hears the same noise.',
          },
          {
            text: 'Finish cold, or in bursts of 1 to 2 seconds while someone watches the pulse',
            why: 'Barrel, forceps and cryoprobe make no noise. This heart rarely needs pacing, so very short bursts with long pauses are the second choice. A patient with no rhythm of their own needs asynchronous pacing first.',
          },
        ],
        answer: 3,
      },
    ],
    outcome:
      'The rest of the tumor is frozen and pulled out. Before the monitor comes off, the device is checked and its therapies are switched on again, and the report says who did it and when.',
    lesson: 'devices',
    referenceIds: [
      'crossley-2011',
      'stuhlinger-2022',
      'fernando-2026',
      'gifford-2017',
      'schulman-2019',
    ],
  },
  {
    id: 'weak-current',
    tab: 'Where does the current go?',
    title: 'A 73-year-old with tumor in the trachea and a metal hip',
    facts: [
      { label: 'Airway', value: 'Rigid barrel, coagulating suction probe' },
      { label: 'Hip', value: 'Right hip replaced in 2019' },
      { label: 'Skin', value: 'Thin, scar on the right thigh' },
      { label: 'Oxygen', value: '35% inspired and expired' },
    ],
    stages: [
      {
        scene: 'The nurse holds a split pad and asks where it goes.',
        prompt: 'Which place do you choose?',
        options: [
          {
            text: 'Right thigh, over the scar, because it is flat',
            why: 'Scar conducts poorly, so the current crowds into the skin around it, and metal lies in its path.',
          },
          {
            text: 'Over the sacrum',
            why: 'Bone lies under the skin, fluid collects there, and the weight of the patient presses on it.',
          },
          {
            text: 'Left thigh, over muscle, long edge toward the chest',
            why: 'Muscle with a good blood supply carries heat away, and the long edge spreads the current that arrives from above.',
          },
          {
            text: 'Left shoulder blade, to shorten the way',
            why: 'Close, but bony and curved, and a pad there lifts easily. A shorter way matters less than full contact.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'The pad light is green. The probe touches the tumor, blood and saline stand around it, and the tissue hardly changes. The assistant reaches for the effect button.',
        prompt: 'What do you ask for instead?',
        options: [
          {
            text: 'Suction, and a clean tip',
            why: 'Blood and saline conduct. The current spreads through the pool instead of entering at one point, and crust on the tip blocks the rest.',
          },
          {
            text: 'A second pad on the other thigh',
            why: 'The pad is not the weak link: its light is green. The current gets lost at the tip.',
          },
          {
            text: 'A higher effect, one step at a time',
            why: 'Once the field is dry, that setting burns far deeper than you want.',
          },
          {
            text: 'More saline, to improve the contact',
            why: 'Saline carries current away from the tip in all directions. That is the trouble you already have.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'Now it works. As you turn to the left wall you feel a sting in the hand that holds the barrel, and the tissue at the tip stops changing.',
        prompt: 'Most likely reason?',
        options: [
          {
            text: 'The pad has come loose',
            why: 'A split pad would have turned the light red and stopped the output. The skin of the thigh would burn, not your hand.',
          },
          {
            text: 'Your glove is too thin for a high-voltage mode',
            why: 'A thicker glove hides the sting. The patient’s trachea wears no glove, and the barrel lies on it.',
          },
          {
            text: 'The frequency of the generator has drifted',
            why: 'The frequency is fixed by the machine, and a change would not steer current into the barrel.',
          },
          {
            text: 'The bare tip has slipped back against the barrel',
            why: 'The barrel is metal and carries the current to your hand and to the mucosa along it. Let go, and bring the tip 1 to 2 cm beyond the rim.',
          },
        ],
        answer: 3,
      },
    ],
    outcome:
      'With the tip clear of the barrel and the field dry, the first setting is enough. The skin of the left thigh looks normal when the pad comes off.',
    lesson: 'circuit',
    referenceIds: ['alkatout-2012', 'practical-guide', 'vio3-manual'],
  },
  {
    id: 'covered-stent',
    tab: 'Granulation on a metal stent',
    title: 'A 60-year-old with a covered metal stent and noisy breathing',
    facts: [
      { label: 'Stent', value: 'Covered metal stent in the trachea for 4 months' },
      { label: 'Bronchoscopy', value: 'Granulation at the upper end, 50% of the lumen' },
      { label: 'Tumor', value: 'Has shrunk under treatment' },
      { label: 'Oxygen', value: '21%, SpO₂ 95%' },
    ],
    stages: [
      {
        scene:
          'A colleague suggests argon plasma: “At room air nothing can burn, and it only goes a few millimeters deep.”',
        prompt: 'What do you say?',
        options: [
          {
            text: 'Agreed, as long as the bursts stay under a second',
            why: 'The arc jumps to the metal on the first burst, and the cover is a thin film.',
          },
          {
            text: 'No heat here: forceps or a cryoprobe',
            why: 'Argon damaged covered metal stents at 21% oxygen in the laboratory. Cold and forceps leave cover and wire as they are.',
          },
          {
            text: 'Better the laser, which does not need the metal to conduct',
            why: 'Laser damaged covered stents at every power density that was tested, and heated wire burns the wall behind it.',
          },
          {
            text: 'Better the snare, which cuts without a spark',
            why: 'A snare cuts because it sparks, and a wire loop next to a metal stent will touch it.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'The notes of another hospital turn up. Two weeks ago someone touched the same granulation with a cautery probe. “No visible effect at the tip,” they say, “so we stopped after several attempts.”',
        prompt: 'Where do you look for a burn today?',
        options: [
          {
            text: 'Nowhere: no effect means that no current flowed',
            why: 'The generator delivers what the path allows. If it did not heat the tip, it went somewhere else.',
          },
          {
            text: 'Only where the probe touched',
            why: 'The probe lay against the stent. Its metal spreads the current over a larger area there, which is why the tip seemed to do nothing.',
          },
          {
            text: 'At both ends and wherever bare or broken wire meets the wall',
            why: 'The current leaves the metal where it touches tissue. A small contact there means a high density and a burn away from the tip.',
          },
          {
            text: 'On the skin of the chest above the stent',
            why: 'By the time current reaches the skin it is spread wide. The burn is where the path is narrow.',
          },
        ],
        answer: 2,
      },
    ],
    outcome:
      'A small burn at the lower end of the stent is healing. The granulation comes off with forceps and a cryoprobe. Since the tumor has shrunk, the stent is removed three weeks later.',
    lesson: 'choose',
    referenceIds: ['colt-2006', 'dalupang-2001', 'colt-murgu-2012', 'zhang-j-2010'],
  },
]
