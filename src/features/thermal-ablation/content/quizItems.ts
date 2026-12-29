import type { AssessmentQuestion } from '@/features/procedure-course/course'

import type { LessonId } from './course'

export const assessmentQuestions: AssessmentQuestion<LessonId>[] = [
  {
    id: 'thin-rim',
    lesson: 'heat',
    prompt:
      'You divide a tumor with a cutting current. It opens fast and the edge looks clean and pale, yet it bleeds from the whole cut. Why?',
    options: [
      {
        text: 'The temperature stayed below 60 °C, so nothing coagulated',
        why: 'Tissue that opens under a spark has boiled. The edge is pale because a thin layer did coagulate.',
      },
      {
        text: 'The dead rim is thinner than the vessels are wide',
        why: 'Fast heat takes tissue away before it can spread. What it leaves is too thin to close a vessel of any size.',
      },
      {
        text: 'Char on the edge keeps the vessels open',
        why: 'A clean pale edge carries no char. Where there is char, vessels often look closed until it falls off.',
      },
      {
        text: 'Heat dissolves clots, so more of it means more bleeding',
        why: 'Heat closes small vessels by shrinking their walls. It needs time and depth to do so.',
      },
    ],
    answer: 1,
    referenceIds: ['zenker-2008', 'marin-gabriel-2019'],
  },
  {
    id: 'nd-yag-first',
    lesson: 'light',
    prompt:
      'A tumor stands 8 mm into the trachea and bleeds on touch. An Nd:YAG and a CO₂ laser are both ready. Why do you take the Nd:YAG?',
    options: [
      {
        text: 'Its light travels deep, so it heats the vessels inside the tumor',
        why: 'Water hardly absorbs it. Heat arises several millimeters below the surface, where the vessels are.',
      },
      {
        text: 'It has a shorter wavelength, so each photon burns hotter',
        why: 'The energy of a photon does not decide this. What counts is where the light is absorbed.',
      },
      {
        text: 'It can be seen, so you know where the beam falls',
        why: 'Light at 1,064 nm is invisible. The colored spot is a separate aiming beam.',
      },
      {
        text: 'It is absorbed at the surface, which spares the wall',
        why: 'That describes the CO₂ laser, which cuts precisely and seals vessels poorly.',
      },
    ],
    answer: 0,
    referenceIds: ['ppip-laser', 'kou-1993', 'bosschaart-2014'],
  },
  {
    id: 'close-fiber',
    lesson: 'power',
    prompt:
      'In a narrow bronchus the fiber can be no farther than 4 mm from the tumor. At your usual 30 W the first pulse chars. You want to coagulate. What do you change?',
    options: [
      {
        text: 'The wavelength',
        why: 'Another laser changes how deep the light goes. Here the spot is too small for this many watts.',
      },
      {
        text: 'The length of the pulse, to 3 seconds',
        why: 'That puts three times the energy into the same small spot.',
      },
      {
        text: 'The power, down',
        why: 'The spot is about half as wide as at 1 cm. Fewer watts bring the power density back to where tissue whitens.',
      },
      {
        text: 'Nothing: char shows that vessels are sealed',
        why: 'Char is a crust. It stops the light at the surface and feeds a fire.',
      },
    ],
    answer: 2,
    referenceIds: ['cavaliere-2000', 'colt-murgu-2012'],
  },
  {
    id: 'pop',
    lesson: 'power',
    prompt:
      'You hold an Nd:YAG beam at 30 W on one spot of a thick, pale tumor. After 10 seconds the surface still looks intact. What are you about to cause?',
    options: [
      {
        text: 'Nothing: pale tissue reflects the light',
        why: 'About half comes back. The other half has been heating the depth for 10 seconds.',
      },
      {
        text: 'An even coagulation down to the wall',
        why: 'Heat does spread, but below the surface water has begun to boil with nowhere to go.',
      },
      {
        text: 'A clean cut through the tumor',
        why: 'A cut needs high power density at the surface. This beam is wide and its heat lies deep.',
      },
      {
        text: 'A burst of steam from below the surface',
        why: 'The popcorn effect. It throws tissue and can tear a vessel. Move after one or two pulses, long before this.',
      },
    ],
    answer: 3,
    referenceIds: ['bezzi-2023'],
  },
  {
    id: 'aim',
    lesson: 'airway-laser',
    prompt:
      'Tumor fills most of the left main bronchus. You can see the lumen continue beyond it. How do you aim the laser?',
    options: [
      {
        text: 'Along the bronchus, parallel to its wall',
        why: 'If the beam passes the tumor it meets air. The wall, 1 to 3 mm thick, is never straight ahead.',
      },
      {
        text: 'Straight at the base, where the vessels enter',
        why: 'Behind the base lies the wall, and behind the left main bronchus wall lie the aorta and the pulmonary artery.',
      },
      {
        text: 'At the edge between tumor and wall, all the way around',
        why: 'That treats the wall itself, over the full circle.',
      },
      {
        text: 'Across the bronchus, so that you see both sides of the spot',
        why: 'The view is good and the direction is not: the beam ends in the opposite wall.',
      },
    ],
    answer: 0,
    referenceIds: ['ppip-laser', 'cavaliere-2000'],
  },
  {
    id: 'half-a-pad',
    lesson: 'circuit',
    prompt:
      'Half of a return pad has peeled off. The current through the patient is the same as before. How much heat arises in each patch of skin that still touches the pad?',
    options: [
      {
        text: 'Half as much',
        why: 'Half the area does not mean half the heat. The same current now squeezes through what is left.',
      },
      {
        text: 'The same',
        why: 'It would be, if the current also fell by half. It does not.',
      },
      {
        text: 'Four times as much',
        why: 'The density doubles, and heat follows the square of the density.',
      },
      {
        text: 'Twice as much',
        why: 'That is the rise in current density. Heat grows faster than density does.',
      },
    ],
    answer: 2,
    referenceIds: ['zenker-2008', 'alkatout-2012'],
  },
  {
    id: 'no-twitch',
    lesson: 'circuit',
    prompt:
      'Current from the probe crosses the chest on its way to the pad. Why does it not stimulate the heart muscle?',
    options: [
      {
        text: 'It is too weak by the time it reaches the heart',
        why: 'It is spread wide there, but a small current from the wall socket can stop a heart. Strength is not the reason.',
      },
      {
        text: 'It changes direction too fast for muscle to respond',
        why: 'At about 350,000 cycles per second the cell membrane has no time to discharge. Only heat is left.',
      },
      {
        text: 'Air in the lung keeps it away from the heart',
        why: 'Lung conducts poorly, so more of the current runs through the heart and great vessels, not less.',
      },
      {
        text: 'Anesthesia blocks the response of the heart',
        why: 'Muscle relaxants do not act on the heart. It would respond if the frequency were low.',
      },
    ],
    answer: 1,
    referenceIds: ['zenker-2008', 'vio3-manual'],
  },
  {
    id: 'same-watts',
    lesson: 'waveforms',
    prompt:
      'Two outputs deliver the same average power. In one, peak voltage is 1.6 times the effective voltage. In the other it is 6 times. What does the second one do in tissue?',
    options: [
      {
        text: 'It cuts more smoothly',
        why: 'A smooth cut comes from a steady wave with a low ratio, where the spark hardly ever stops.',
      },
      {
        text: 'The same, since the watts are equal',
        why: 'Watts give the amount of heat. The shape of the wave decides whether it sparks and how long tissue rests between bursts.',
      },
      {
        text: 'It coagulates without any sparks',
        why: 'That needs peaks below about 200 V. A ratio of 6 means high peaks.',
      },
      {
        text: 'It coagulates with sparks and leaves char',
        why: 'Short, high bursts jump to the tissue, and heat spreads in the long pauses. The edge is thick, dry and dark.',
      },
    ],
    answer: 3,
    referenceIds: ['vio3-manual', 'marin-gabriel-2019'],
  },
  {
    id: 'snare-shape',
    lesson: 'electrodes',
    prompt: 'Four lesions, each about 12 mm across. Which one do you take off with a snare?',
    options: [
      {
        text: 'Firm tumor with a base as wide as itself',
        why: 'The loop slides off or gathers the wall. Nothing narrow is there to close on.',
      },
      {
        text: 'Round tumor that swings when you push it',
        why: 'It hangs on a stalk. The loop closes on a small neck, and the current is dense just there.',
      },
      {
        text: 'Flat tumor that spreads along the mucosa',
        why: 'A loop needs something that stands out into the lumen.',
      },
      {
        text: 'Smooth bulge under normal mucosa',
        why: 'It may be a tumor outside the bronchus, or a vessel. Look with ultrasound before you put a wire around it.',
      },
    ],
    answer: 1,
    referenceIds: ['ppip-cautery', 'practical-guide'],
  },
  {
    id: 'colored-mark',
    lesson: 'electrodes',
    prompt:
      'Why do you wait for the colored mark on the sheath to come into view before you use current through a flexible bronchoscope?',
    options: [
      {
        text: 'It shows that the generator has recognized the tool',
        why: 'Some generators do recognize tools, but they show it on their screen.',
      },
      {
        text: 'It is a ruler for the depth of the burn',
        why: 'Depth follows from time and contact. You judge it on the tissue.',
      },
      {
        text: 'It tells you that the electrode has cleared the tip of the bronchoscope',
        why: 'An electrode at the lens or inside the channel burns the bronchoscope and can send current along it.',
      },
      {
        text: 'It is the point to which the assistant closes the loop',
        why: 'The assistant closes to resistance. The mark on the sheath stays where it is.',
      },
    ],
    answer: 2,
    referenceIds: ['practical-guide', 'ppip-cautery'],
  },
  {
    id: 'nearest-tissue',
    lesson: 'argon',
    prompt:
      'You point the argon catheter at a bleeding tumor 8 mm ahead. The side wall of the bronchus is 2 mm from the tip. Where does the arc go?',
    options: [
      {
        text: 'To the side wall',
        why: 'The arc takes the easiest path to tissue that conducts, not the direction you point. Bring the tip closer to the tumor than to anything else.',
      },
      {
        text: 'To the tumor, because the gas is blown that way',
        why: 'The gas leaves forward, but the current runs through whatever ionized gas reaches tissue first.',
      },
      {
        text: 'To the tumor, because blood attracts it',
        why: 'Wet tissue is preferred at an equal distance. Here the wall is four times closer.',
      },
      {
        text: 'Nowhere, since the target is out of reach',
        why: 'The tumor may be. The wall is not, and the arc will light there.',
      },
    ],
    answer: 0,
    referenceIds: ['ppip-cautery', 'zenker-2008'],
  },
  {
    id: 'new-laser',
    lesson: 'time-out',
    prompt:
      'Halfway through a procedure the team changes from the Nd:YAG at 1,064 nm to a thulium laser at 1,940 nm. What has to change in the room?',
    options: [
      {
        text: 'Nothing, since both beams are infrared',
        why: 'Both are invisible, but filters are made for one wavelength or one band.',
      },
      {
        text: 'Goggles are no longer needed, because this light does not reach the retina',
        why: 'It stops in the cornea and burns it. That also costs sight.',
      },
      {
        text: 'Only the operator needs new goggles',
        why: 'Fibers break and beams reflect. Everyone in the room is within reach.',
      },
      {
        text: 'Everyone’s goggles, and the shield over the patient’s eyes',
        why: 'Each must state 1,940 nm and its optical density. Put the first laser on standby while you change.',
      },
    ],
    answer: 3,
    referenceIds: ['osha-laser', 'ppip-laser', 'wamsley-2021'],
  },
  {
    id: 'before-leaving',
    lesson: 'devices',
    prompt:
      'You have finished cautery in a patient whose defibrillator was programmed with its therapies off. What must happen before the monitor comes off?',
    options: [
      {
        text: 'A chest radiograph to look for a broken lead',
        why: 'Cautery at a distance does not break leads. A radiograph would not show you the settings.',
      },
      {
        text: 'A test shock',
        why: 'Not needed after ordinary cautery. Reading out the device tells you what you need.',
      },
      {
        text: 'The device is checked, and its therapies are switched on again',
        why: 'Until then the patient walks around with a defibrillator that does nothing. Write down who did it and when.',
      },
      {
        text: 'A visit to the device clinic is booked for next month',
        why: 'Good for follow-up. It leaves four weeks without protection.',
      },
    ],
    answer: 2,
    referenceIds: ['crossley-2011', 'stuhlinger-2022', 'fernando-2026'],
  },
  {
    id: 'watch-the-pulse',
    lesson: 'devices',
    prompt:
      'A patient with a pacemaker needs cautery. While the pedal is down, the ECG is nothing but noise. How do you know that the heart beats?',
    options: [
      {
        text: 'From the heart rate that the monitor displays',
        why: 'The monitor counts the noise. It can show 140 while there is no beat at all.',
      },
      {
        text: 'From the pacing spikes on the ECG',
        why: 'Noise buries them, and many monitors draw spikes that were never there.',
      },
      {
        text: 'From the ECG between two bursts',
        why: 'That tells you about the time between bursts. The danger is during them.',
      },
      {
        text: 'From the pulse waveform',
        why: 'An arterial line or the oximeter trace shows that blood moves with each beat. Someone watches it during each burst.',
      },
    ],
    answer: 3,
    referenceIds: ['crossley-2011', 'fernando-2026'],
  },
  {
    id: 'to-the-brain',
    lesson: 'gas',
    prompt:
      'After argon plasma in a lobar bronchus a patient without any heart defect has gas in the arteries of the brain. How did it get there?',
    options: [
      {
        text: 'Through a pulmonary vein into the left heart',
        why: 'Pressure drives gas from the wall into torn pulmonary veins. From there no filter lies before the aorta.',
      },
      {
        text: 'Through the pulmonary artery and an open foramen ovale',
        why: 'That is the way from a systemic vein to the brain. It needs a defect, and this patient has none.',
      },
      {
        text: 'Up the trachea and through the skull base',
        why: 'There is no such way for gas from the airway into an artery.',
      },
      {
        text: 'It dissolved in blood and came out in the brain',
        why: 'Argon in solution is carried to the lung and breathed out. Bubbles entered as bubbles.',
      },
    ],
    answer: 0,
    referenceIds: ['reddy-2008', 'feller-kopman-2008', 'oberg-2021'],
  },
  {
    id: 'sixty-percent',
    lesson: 'choose',
    prompt:
      'A broad-based tumor blocks the lower trachea. The saturation holds at 90% on 60% oxygen, and falls whenever anesthesia turns it down. Laser, cautery and argon stand ready. What do you do?',
    options: [
      {
        text: 'Argon plasma, since argon keeps oxygen away from the tissue',
        why: 'It does not. Argon plasma has lit airway fires, and the limit of 40% holds for it too.',
      },
      {
        text: 'Core the tumor out with the rigid barrel',
        why: 'It works at any oxygen, opens the airway within minutes and presses on what bleeds. Heat can follow once the need for oxygen has fallen.',
      },
      {
        text: 'Laser in pulses of half a second, with saline at hand',
        why: 'One short pulse at 60% is enough for a fire. Saline puts it out after the burn.',
      },
      {
        text: 'Turn the oxygen to 40% and accept a saturation of 80% during the laser',
        why: 'Opening a trachea with a laser takes many minutes. The patient does not have them at 80%.',
      },
    ],
    answer: 1,
    referenceIds: ['ppip-laser', 'ppip-cautery', 'asa-fire-2013'],
  },
]
