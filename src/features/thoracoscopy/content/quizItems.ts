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
    id: 'who',
    lesson: 'purpose',
    prompt:
      'All four have an undiagnosed exudate. Who gains most from thoracoscopy over a needle biopsy?',
    options: [
      {
        text: 'CT shows a 4 cm pleural mass at the 8th rib',
        why: 'There is a target. An image-guided needle gives a similar yield here.',
      },
      {
        text: 'CT shows fluid only, with smooth pleura',
        why: 'With no target, the sensitivity was 96.9% by thoracoscopy and 69.7% by needle.',
      },
      {
        text: 'Ultrasound shows lung stuck to the chest wall at every site',
        why: 'There is no space to put a scope into.',
      },
      {
        text: 'PaCO₂ is 62 mmHg and rising',
        why: 'Ventilatory failure has to be corrected first. Lying on one side under sedation makes it worse.',
      },
    ],
    answer: 1,
    referenceIds: ['metintas-2024', 'bts-lat-2010'],
  },
  {
    id: 'cytology',
    lesson: 'purpose',
    prompt: 'Which negative fluid cytology reassures you least?',
    options: [
      {
        text: 'Suspected breast cancer',
        why: 'Breast cancer sheds cells freely. Its cytology is positive more often than most.',
      },
      {
        text: 'Suspected ovarian cancer',
        why: 'Cytology is positive in most of these effusions.',
      },
      {
        text: 'Suspected lung adenocarcinoma',
        why: 'Cytology finds the majority of these.',
      },
      {
        text: 'Suspected mesothelioma',
        why: 'Cytology finds only 32% to 45% of mesotheliomas.',
      },
    ],
    answer: 3,
    referenceIds: ['bts-lat-2010', 'martinez-zayas-2022'],
  },
  {
    id: 'fissures',
    lesson: 'inside',
    prompt:
      'Right chest, patient on the left side. A blue vein as thick as a finger arches forward over a bronchus, high on the mediastinum. What is it?',
    options: [
      {
        text: 'The azygos vein',
        why: 'It climbs beside the spine and arches forward over the right main bronchus.',
      },
      {
        text: 'The internal thoracic vein',
        why: 'That one is thin and runs beside the sternum on the anterior wall.',
      },
      {
        text: 'The inferior vena cava',
        why: 'It is low, where it comes through the diaphragm.',
      },
      {
        text: 'The first intercostal vein',
        why: 'It is small, and lies on the wall near the apex.',
      },
    ],
    answer: 0,
    referenceIds: ['ryan-2017'],
  },
  {
    id: 'site',
    lesson: 'port',
    prompt: 'Four sites on the same patient. Where do you put the trocar?',
    options: [
      {
        text: '8th space, mid-axillary: 4 cm of fluid, diaphragm 1 cm below',
        why: 'The deepest fluid is here, but the diaphragm rises with the next breath out.',
      },
      {
        text: '6th space, posterior axillary: 3 cm of fluid, lung tethered to the wall beside it',
        why: 'A stuck lung next to the entry can tear when the trocar or the lung moves.',
      },
      {
        text: '6th space, mid-axillary: 3 cm of fluid, sliding lung, diaphragm 4 cm below',
        why: 'Room, a free lung and distance from the diaphragm, in the line with the best swing.',
      },
      {
        text: '3rd space, mid-axillary: 1 cm of fluid, sliding lung',
        why: 'Little room, high in the axilla, and a long way from the low posterior pleura.',
      },
    ],
    answer: 2,
    referenceIds: ['nccp-ics-2024', 'bts-cs-2023'],
  },
  {
    id: 'lateral',
    lesson: 'port',
    prompt:
      'You marked a site while the patient sat up. The patient now lies on the other side. What next?',
    options: [
      {
        text: 'Use the mark, since the ribs have not moved',
        why: 'The ribs may be the same, but fluid, lung and diaphragm all move with the patient.',
      },
      {
        text: 'Go one space higher to be safe',
        why: 'A guess in either direction is no substitute for seeing the space.',
      },
      {
        text: 'Confirm with a needle alone',
        why: 'A needle shows fluid at one point. It does not show stuck lung or the diaphragm.',
      },
      {
        text: 'Scan again in the position you will operate in',
        why: 'Fluid shifts to the new low side. The site has to be right for this position.',
      },
    ],
    answer: 3,
    referenceIds: ['bts-cs-2023', 'nccp-ics-2024'],
  },
  {
    id: 'rib-edge',
    lesson: 'entry',
    prompt: 'You enter through the 6th space. Which path through the chest wall do you take?',
    options: [
      {
        text: 'Against the lower edge of the 6th rib',
        why: 'Vein, artery and nerve run under that edge.',
      },
      {
        text: 'Over the upper edge of the 7th rib',
        why: 'It is the part of the space farthest from the main vessels.',
      },
      {
        text: 'Exactly halfway between the ribs',
        why: 'The artery can sag into the middle of the space, above all toward the back.',
      },
      {
        text: 'Over the upper edge of the 6th rib',
        why: 'That path leads into the 5th space.',
      },
    ],
    answer: 1,
    referenceIds: ['bts-procedures-2010', 'helm-2013'],
  },
  {
    id: 'drain-all',
    lesson: 'entry',
    prompt:
      'Why can you take off 3 L at once through an open port, but not through a closed chest tube?',
    options: [
      {
        text: 'Air comes in as the fluid leaves, so the lung is not held open under negative pressure',
        why: 'Pleural pressure stays near that of the room. A closed tube turns it steeply negative.',
      },
      {
        text: 'Sedation prevents the cough reflex',
        why: 'Cough is a warning sign. Losing it would add risk.',
      },
      {
        text: 'The scope shows when to stop',
        why: 'You can see the lung, but you cannot see the pressure across it.',
      },
      {
        text: 'The patient lies on the good side',
        why: 'Position changes where the fluid lies. It does not change pleural pressure enough to matter.',
      },
    ],
    answer: 0,
    referenceIds: ['li-2022', 'bts-mpe-2010'],
  },
  {
    id: 'beside-port',
    lesson: 'driving',
    prompt:
      'With a rigid 0° scope you have seen everything except the wall around your own port. What is the simplest way to see it?',
    options: [
      {
        text: 'Make a second port straight away',
        why: 'A second port works, but it is another wound for something a lens can do.',
      },
      {
        text: 'Press the shaft hard against the rib to gain angle',
        why: 'It hurts, it can injure the nerve, and the lens still looks forward.',
      },
      {
        text: 'Change to an angled lens or a scope that bends',
        why: 'The lens has to look sideways or back. A 30° or a flex-rigid scope does that.',
      },
      {
        text: 'Leave it out, since deposits are rare there',
        why: 'The lateral wall is parietal pleura like the rest, and can carry disease.',
      },
    ],
    answer: 2,
    referenceIds: ['bts-cs-2023'],
  },
  {
    id: 'scope-size',
    lesson: 'driving',
    prompt: 'The pleura is thick and tough. Which scope do you choose, and why?',
    options: [
      {
        text: 'Flex-rigid, because it reaches more of the pleura',
        why: 'True, but the small forceps may fail on tough pleura.',
      },
      {
        text: 'Rigid, because it takes larger and deeper samples',
        why: 'Samples measured 13.9 mm against 4.4 mm in the randomized trial.',
      },
      {
        text: 'Flex-rigid, because it hurts less',
        why: 'Comfort matters. Here the first question is whether you get tissue.',
      },
      {
        text: 'Rigid, because the operation is shorter',
        why: 'It may be a little quicker, but with tough pleura the reason is the sample.',
      },
    ],
    answer: 1,
    referenceIds: ['dhooria-2014', 'nccp-ics-2024'],
  },
  {
    id: 'look-low',
    lesson: 'survey',
    prompt:
      'The anterior and lateral walls look clean. The fluid is bloody. Where do you look most carefully next?',
    options: [
      {
        text: 'The surface of the upper lobe',
        why: 'Visceral deposits come later as a rule, and you would not biopsy them.',
      },
      {
        text: 'The apex',
        why: 'It belongs to the survey, but early deposits are less common there.',
      },
      {
        text: 'The pleura over the heart',
        why: 'Look at it, but it is not a favored site and not one to biopsy.',
      },
      {
        text: 'The low posterior wall and the recess',
        why: 'Early deposits favor the low posterior pleura and the diaphragm.',
      },
    ],
    answer: 3,
    referenceIds: ['bhatnagar-2016', 'nccp-ics-2024'],
  },
  {
    id: 'benign-look',
    lesson: 'appearances',
    prompt: 'The pleura is red, without nodules. How often does it prove malignant?',
    options: [
      {
        text: 'Under 1%',
        why: 'It would be a comfort, but the figures are far higher.',
      },
      {
        text: 'About 3%',
        why: 'Still too low. This is why every chest is sampled.',
      },
      {
        text: 'About 16%',
        why: 'Of 70 chests that looked benign, 15.7% had malignant histology.',
      },
      {
        text: 'About 60%',
        why: 'The eye is not that poor. Its sensitivity for cancer was 91.5% in the same study.',
      },
    ],
    answer: 2,
    referenceIds: ['madani-2022'],
  },
  {
    id: 'plaque-eye',
    lesson: 'appearances',
    prompt: 'You see smooth, hard, ivory plates over the ribs. What do they tell you?',
    options: [
      {
        text: 'The patient has been exposed to asbestos',
        why: 'Plaques are benign and mark exposure. The cause of the fluid lies elsewhere.',
      },
      {
        text: 'The patient has mesothelioma',
        why: 'Exposure raises the risk. The plaque itself is not a tumor and does not turn into one.',
      },
      {
        text: 'The patient has had talc before',
        why: 'Old talc leaves the two surfaces joined, with no free plates.',
      },
      {
        text: 'The patient has tuberculosis',
        why: 'Tuberculosis shows red pleura with small granules, fibrin and strands.',
      },
    ],
    answer: 0,
    referenceIds: ['bhatnagar-2016', 'inchingolo-2026'],
  },
  {
    id: 'where-bite',
    lesson: 'biopsy',
    prompt: 'The same nodules lie in all of these places. Which do you biopsy?',
    options: [
      {
        text: 'On the lung, where they are largest',
        why: 'Biopsy of the lung causes air leaks.',
      },
      {
        text: 'In the 9th space, 2 cm from the spine',
        why: 'The intercostal artery lies bare in the space this close to the spine.',
      },
      {
        text: 'On the pericardium, where they are easy to reach',
        why: 'Easy to reach is not the same as safe. The heart is behind it.',
      },
      {
        text: 'On the 7th rib, in the posterior axillary line',
        why: 'Bone behind the pleura protects vessel and lung.',
      },
    ],
    answer: 3,
    referenceIds: ['nccp-ics-2024', 'helm-2013', 'bts-cs-2023'],
  },
  {
    id: 'bleed',
    lesson: 'trouble',
    prompt: 'A pulsing jet starts at the edge of a rib. What is the first thing you do?',
    options: [
      {
        text: 'Press on the site from outside and call for help',
        why: 'Pressure is the only treatment you have at once. The rest can be done by others while you hold.',
      },
      {
        text: 'Take the trocar out to see the wound better',
        why: 'The trocar may be what holds the artery closed.',
      },
      {
        text: 'Dust the area with talc',
        why: 'Talc does not stop arterial bleeding.',
      },
      {
        text: 'Send blood for a hemoglobin and wait for it',
        why: 'Send it, but do not wait. An early value can be normal after a large bleed.',
      },
    ],
    answer: 0,
    referenceIds: ['bts-cs-2023'],
  },
  {
    id: 'trapped',
    lesson: 'talc',
    prompt:
      'Malignant effusion. After drainage only a quarter of the lung touches the chest wall. What do you offer?',
    options: [
      {
        text: 'Talc poudrage, 4 g',
        why: 'Talc joins surfaces that touch. Here three quarters do not.',
      },
      {
        text: 'Talc slurry in place of poudrage',
        why: 'The route does not change the problem: the surfaces do not meet.',
      },
      {
        text: 'An indwelling pleural catheter',
        why: 'It relieves breathlessness without needing the lung to come up.',
      },
      {
        text: 'Suction at −40 cmH₂O for 3 days',
        why: 'A peel does not give way to suction, and suction this strong risks re-expansion edema.',
      },
    ],
    answer: 2,
    referenceIds: ['ats-2018', 'bts-mpe-2010'],
  },
  {
    id: 'edema',
    lesson: 'trouble',
    prompt:
      'One hour after 3 L were drained, with suction on a tube that is not bubbling: cough, frothy sputum, SpO₂ 84%. What do you do first?',
    options: [
      {
        text: 'Give a liter of fluid and send a D-dimer',
        why: 'Embolism is possible, but timing, froth and suction point elsewhere, and fluid would do harm.',
      },
      {
        text: 'Stop the suction, clamp the tube and give oxygen',
        why: 'This is re-expansion edema. Get a radiograph at once, and consider CPAP in critical care. Clamp only because there is no air leak.',
      },
      {
        text: 'Raise the suction to clear the rest',
        why: 'Fast re-expansion is what caused it.',
      },
      {
        text: 'Put in a second chest tube',
        why: 'The pleural space is drained. The fluid is now in the lung.',
      },
    ],
    answer: 1,
    referenceIds: ['bts-cs-2023', 'bts-mpe-2010'],
  },
]
