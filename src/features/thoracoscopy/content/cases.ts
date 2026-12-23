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
    id: 'antiplatelet',
    tab: 'On clopidogrel',
    title: 'A stent, two antiplatelet drugs and a pleural effusion',
    facts: [
      { label: 'Heart', value: 'Coronary stent 14 months ago' },
      { label: 'Drugs', value: 'Aspirin and clopidogrel', alarm: true },
      { label: 'Fluid', value: 'Exudate, cytology negative twice' },
      { label: 'SpO₂', value: '95% on room air' },
    ],
    stages: [
      {
        scene: 'Thoracoscopy is planned for next week. The patient is comfortable.',
        prompt: 'What do you do about the drugs?',
        options: [
          {
            text: 'Agree the pause with cardiology, stop clopidogrel for 5 days and continue aspirin',
            why: 'This is an elective procedure with biopsies next to intercostal vessels, so clopidogrel comes off. The stent is why aspirin stays, and why cardiology is asked.',
          },
          {
            text: 'Stop both for 5 days',
            why: 'Stopping everything leaves the stent unprotected, and aspirin does not have to stop for this procedure.',
          },
          {
            text: 'Continue both and take fewer biopsies',
            why: 'One biopsy next to an artery is enough to bleed, and too few samples may miss the diagnosis.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'On the day: clopidogrel stopped 5 days ago, INR 1.1, platelets 41 × 10⁹/L. Three months ago they were 180.',
        prompt: 'And now?',
        options: [
          {
            text: 'Go ahead, since the INR is normal',
            why: 'The INR says nothing about platelets.',
          },
          {
            text: 'Go ahead without biopsies and give talc only',
            why: 'The biopsy is the reason for the procedure, and the port itself can bleed.',
          },
          {
            text: 'Postpone, and find out why they fell',
            why: 'Nothing here is urgent. A new low count needs an explanation first, and correction to 50 or more.',
          },
        ],
        answer: 2,
      },
    ],
    outcome:
      'The count recovered after a new drug was stopped. Thoracoscopy went ahead 2 weeks later without bleeding.',
    lesson: 'purpose',
    referenceIds: ['bts-cs-2023', 'li-2022'],
  },
  {
    id: 'no-space',
    tab: 'No fluid on the day',
    title: 'The effusion has gone',
    facts: [
      { label: 'Two weeks ago', value: 'Moderate effusion, exudate' },
      { label: 'CT', value: 'Smooth pleura, one 14 mm nodule at the 8th rib' },
      { label: 'Ultrasound today', value: 'Trace of fluid' },
      { label: 'Position', value: 'On the side, sedation not yet given' },
    ],
    stages: [
      {
        scene:
          'You scan the 4th to 8th spaces in three lines. There is no fluid you could put a trocar into. The lung slides at every site.',
        prompt: 'What do you do?',
        options: [
          {
            text: 'Use the usual site: 6th space, mid-axillary line',
            why: 'The usual site is a starting point for the scan. With no space the trocar goes into lung.',
          },
          {
            text: 'Stop here and choose another way to the diagnosis',
            why: 'Sliding shows the lung is free, but there is no room. An artificial pneumothorax is possible in trained hands. It should be planned and consented to, not improvised.',
          },
          {
            text: 'Push the trocar in more slowly and listen for air',
            why: 'Slowness does not make a space. The tip meets lung either way.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'The nodule at the 8th rib is easy to see with the probe.',
        prompt: 'Which test now?',
        options: [
          {
            text: 'Repeat the fluid cytology',
            why: 'There is hardly any fluid left, and it was not diagnostic the first time.',
          },
          {
            text: 'Follow with CT in 6 months',
            why: 'An unexplained exudate with a pleural nodule should not wait half a year for a name.',
          },
          {
            text: 'Ultrasound-guided needle biopsy of the nodule',
            why: 'With a lesion to aim at, the needle comes close to thoracoscopy: 88.1% and 95.4% in the trial. It also needs no space.',
          },
        ],
        answer: 2,
      },
    ],
    outcome: 'The needle found metastatic adenocarcinoma. No thoracoscopy was needed.',
    lesson: 'port',
    referenceIds: ['bts-cs-2023', 'nccp-ics-2024', 'metintas-2024'],
  },
  {
    id: 'pain',
    tab: 'Pain with each bite',
    title: 'Awake, and it hurts',
    facts: [
      { label: 'Sedation', value: 'Midazolam 2 mg, fentanyl 50 µg' },
      { label: 'Lidocaine so far', value: '12 mL of 1%, at the port' },
      { label: 'Vital signs', value: 'HR 98, BP 146/82, SpO₂ 95%' },
      { label: 'Done', value: 'Survey complete, 2 biopsies' },
    ],
    stages: [
      {
        scene: 'The patient cries out at the second biopsy and moves. The pleura is red and thick.',
        prompt: 'What do you do?',
        options: [
          {
            text: 'Take the last three samples quickly',
            why: 'A patient who moves with forceps closed on the pleura gets a torn vessel or lung.',
          },
          {
            text: 'Give another 4 mg of midazolam',
            why: 'Midazolam does not treat pain. A large dose on top of an opioid slows breathing with one lung down.',
          },
          {
            text: 'Pause, numb the biopsy area and add a small dose of opioid',
            why: 'The parietal pleura is what hurts. Numbing it under vision, with a small opioid dose, treats the cause.',
          },
        ],
        answer: 2,
      },
      {
        scene: 'The patient weighs 70 kg.',
        prompt: 'How much more 1% lidocaine keeps you within 3 mg/kg?',
        options: [
          {
            text: 'About 9 mL',
            why: '3 mg/kg is 210 mg, or 21 mL of 1%. 12 mL are in, so 9 mL remain.',
          },
          {
            text: 'About 21 mL',
            why: 'That is the whole allowance. It forgets the 12 mL already given at the port.',
          },
          {
            text: 'As much as the pain requires',
            why: 'Inflamed pleura absorbs lidocaine fast. The total still counts.',
          },
        ],
        answer: 0,
      },
    ],
    outcome: 'Three more samples were taken without pain.',
    lesson: 'entry',
    referenceIds: ['bts-cs-2023', 'sutanto-2026'],
  },
  {
    id: 'infection',
    tab: 'Asked to wash out pus',
    title: 'Septated fluid and a fever',
    facts: [
      { label: 'Temperature', value: '39.1 °C', alarm: true },
      { label: 'Fluid', value: 'pH 7.02, LDH 2400 U/L' },
      { label: 'Ultrasound', value: 'Many septations' },
      { label: 'So far', value: 'Antibiotics for 6 hours, no tube' },
    ],
    stages: [
      {
        scene: 'The ward asks you for thoracoscopy tonight to break the septations.',
        prompt: 'What do you advise?',
        options: [
          {
            text: 'Chest tube now, and tPA with DNase if it does not clear',
            why: 'Antibiotics and drainage come first. tPA with DNase has trial evidence and does not need an operating room.',
          },
          {
            text: 'Thoracoscopy tonight',
            why: 'It is not the first treatment for pleural infection. The patient has not yet had the simple one.',
          },
          {
            text: 'Antibiotics alone, and look again in 3 days',
            why: 'pH below 7.2 with septations needs a drain today.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'Day 5. Six doses of tPA with DNase through a tube in a good position. Still 38.9 °C, CRP rising, and a large collection with a thick peel on CT.',
        prompt: 'Who do you call?',
        options: [
          {
            text: 'Nobody yet: repeat the six doses',
            why: 'The patient is getting worse on full treatment. More of the same delays what is needed.',
          },
          {
            text: 'Thoracic surgery',
            why: 'Failed drainage with a peel calls for VATS or decortication, which medical thoracoscopy cannot offer. Earlier, with fibrin but no peel, an experienced operator may use it once enzymes have failed.',
          },
          {
            text: 'The thoracoscopy list for tomorrow',
            why: 'One port under sedation will not take a thick peel off the lung.',
          },
        ],
        answer: 1,
      },
    ],
    outcome: 'VATS decortication on day 6. Home on day 13.',
    lesson: 'purpose',
    referenceIds: ['bts-guideline-2023', 'wabip-aabip-2026'],
  },
  {
    id: 'nonspecific',
    tab: 'Nonspecific pleuritis',
    title: 'The biopsy found no cancer',
    facts: [
      { label: 'Work', value: 'Insulation fitter for 20 years', alarm: true },
      { label: 'Biopsies', value: '8, with fat in 5' },
      { label: 'Report', value: 'Fibrinous pleuritis, no malignancy' },
      { label: 'Cultures', value: 'Negative' },
    ],
    stages: [
      {
        scene:
          'Clinic, 2 weeks later. The patient feels well and asks whether cancer is ruled out.',
        prompt: 'What do you say?',
        options: [
          {
            text: 'Yes. The samples were good, so no follow-up is needed',
            why: 'Good samples make cancer less likely. About 1 in 10 of these reports is followed by a cancer diagnosis.',
          },
          {
            text: 'Probably, but we will repeat the thoracoscopy now to be sure',
            why: 'Nothing has changed since eight good samples. Repeat it when something does.',
          },
          {
            text: 'Very likely, and we will watch you for at least a year, often two',
            why: 'It tells the truth about what is left: 8% to 12% later prove malignant, most often mesothelioma.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'Month 7. The fluid is back, with a constant ache. CT shows new nodular thickening low at the back.',
        prompt: 'What do you do?',
        options: [
          {
            text: 'Drain it and see the patient in 6 months as planned',
            why: 'Pain, fluid and new nodules are the change you were watching for.',
          },
          {
            text: 'Biopsy the new thickening',
            why: 'Now there is a target. An image-guided needle, or thoracoscopy again if there is space, can both reach it.',
          },
          {
            text: 'Give talc for the effusion',
            why: 'Talc before a diagnosis closes the space you may need for the biopsy.',
          },
        ],
        answer: 1,
      },
    ],
    outcome: 'Needle biopsy showed epithelioid mesothelioma, found because the follow-up was kept.',
    lesson: 'appearances',
    referenceIds: ['wabip-aabip-2026', 'davies-2010', 'wrightson-2011'],
  },
  {
    id: 'first-film',
    tab: 'The first radiograph',
    title: 'One hour after talc',
    facts: [
      { label: 'Tube', value: '20F on water seal, swinging, no bubbles' },
      { label: 'SpO₂', value: '95% on 2 L' },
      { label: 'Radiograph', value: 'Lung two thirds up, air at the apex' },
      { label: 'Patient', value: 'Comfortable' },
    ],
    stages: [
      {
        scene: 'The nurse asks if you want −40 cmH₂O to get the lung up.',
        prompt: 'What do you order?',
        options: [
          {
            text: 'Yes, −40 until the lung is up',
            why: 'Hard suction on a lung that has been down invites re-expansion edema.',
          },
          {
            text: 'Water seal, and gentle suction to −20 if it stalls',
            why: 'The lung is coming up and the patient is well. Give it time. If you use suction, do not go beyond −20.',
          },
          {
            text: 'Clamp the tube so the talc stays in',
            why: 'After poudrage the talc is already on the pleura. A clamp keeps the air in and the lung down.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'Next morning: 38.4 °C, HR 92, lung fully up. No cough, no sputum. The patient feels a little achy.',
        prompt: 'What do you make of the fever?',
        options: [
          {
            text: 'Empyema: broad antibiotics and a CT',
            why: 'It is possible but unlikely on day 1 in a patient who looks well. Keep it in mind if the fever stays or the fluid turns cloudy.',
          },
          {
            text: 'A reaction to the drug used for sedation',
            why: 'Sedative fever a day later would be rare. There is a common explanation at hand.',
          },
          {
            text: 'Talc reaction: treat it and watch',
            why: 'Fever followed pleurodesis in 60.9% of one series. It starts within hours and can last up to 3 days.',
          },
        ],
        answer: 2,
      },
      {
        scene: 'Day 3. No fever, lung up, no air leak, 160 mL in the last 24 hours.',
        prompt: 'The tube?',
        options: [
          {
            text: 'Take it out',
            why: 'Lung up, no leak and less than 200 to 250 mL a day: all three are met. The Indian guideline waits for 50 to 100 mL.',
          },
          {
            text: 'Leave it until nothing drains',
            why: 'Pleura always makes some fluid, and the tube adds a little. Waiting for zero keeps the patient in bed.',
          },
          {
            text: 'Give a second dose of talc through it first',
            why: 'The first dose is working. More talc only adds risk.',
          },
        ],
        answer: 0,
      },
    ],
    outcome: 'Home the same afternoon. No fluid at 3 months.',
    lesson: 'talc',
    referenceIds: ['bts-cs-2023', 'bts-mpe-2010', 'wan-2019', 'nccp-ics-2024'],
  },
  {
    id: 'plaque',
    tab: 'Hard white patches',
    title: 'The forceps slide off',
    facts: [
      { label: 'Work', value: 'Shipyard, 1970s' },
      { label: 'Seen', value: 'Shiny white plates over the ribs' },
      { label: 'Between them', value: 'Red, slightly thick pleura' },
      { label: 'Fluid', value: 'Exudate, lymphocytes' },
    ],
    stages: [
      {
        scene: 'You try to biopsy a plate. It is as hard as cartilage and the jaws skid.',
        prompt: 'Where next?',
        options: [
          {
            text: 'The same plate again, with more force',
            why: 'A plaque is dense scar. It shows exposure and gives no diagnosis.',
          },
          {
            text: 'The red pleura between the plates, over a rib',
            why: 'If there is mesothelioma or another cause of the fluid, it is in the abnormal pleura and not in the plaque.',
          },
          {
            text: 'The lung just below, which looks gray',
            why: 'Lung biopsy leaks air, and gray lung with carbon in it is a normal finding.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'The two samples you have look thin and shiny, with no yellow on the back.',
        prompt: 'What is missing?',
        options: [
          {
            text: 'Nothing: two samples are enough',
            why: 'Two shallow samples do not rule out mesothelioma.',
          },
          {
            text: 'A sample of the diaphragm',
            why: 'It adds risk, and it does not solve the lack of depth.',
          },
          {
            text: 'Fat: go deeper, and take more from other sites',
            why: 'Growth into fat is what separates mesothelioma from inflamed pleura under the microscope.',
          },
        ],
        answer: 2,
      },
    ],
    outcome: 'Seven deep samples: fibrous pleuritis. The patient is in follow-up.',
    lesson: 'biopsy',
    referenceIds: ['nccp-ics-2024', 'bhatnagar-2016', 'bts-cs-2023'],
  },
  {
    id: 'choice',
    tab: 'Talc or catheter',
    title: 'What the patient wants',
    facts: [
      { label: 'Diagnosis', value: 'Lung adenocarcinoma, fluid positive' },
      { label: 'Fluid', value: 'Back every 2 weeks' },
      { label: 'After each tap', value: 'Breathing better, lung fully up' },
      { label: 'Function', value: 'Out of bed most of the day' },
    ],
    stages: [
      {
        scene:
          'The molecular tests are complete. The patient asks if there is any need to go in with a camera.',
        prompt: 'What do you say?',
        options: [
          {
            text: 'No. Talc through a chest tube, or a catheter at home, both do well',
            why: 'The diagnosis is made. In TAPPS talc failed in 22% by thoracoscopy and in 24% through a tube.',
          },
          {
            text: 'Yes, talc works far better through the scope',
            why: 'The trial found no meaningful difference between the two.',
          },
          {
            text: 'Yes, to be certain about the diagnosis',
            why: 'It is already certain, and the tissue has been enough for every test.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'The patient lives alone, 2 hours from the hospital, and wants no tube or bottles at home.',
        prompt: 'Which of the two fits?',
        options: [
          {
            text: 'A catheter anyway, since it means fewer days in hospital',
            why: 'It needs drainage at home by someone willing and able. This patient has said no.',
          },
          {
            text: 'Tap it every 2 weeks as before',
            why: 'That is 4 hours of travel every fortnight for something that can be settled once.',
          },
          {
            text: 'A few days in hospital for talc through a tube',
            why: 'The lung comes up, so talc can work, and nothing is left in the chest afterward.',
          },
        ],
        answer: 2,
      },
    ],
    outcome: 'Talc slurry, 3 days in hospital, and no further taps.',
    lesson: 'talc',
    referenceIds: ['tapps-2020', 'ats-2018'],
  },
]
