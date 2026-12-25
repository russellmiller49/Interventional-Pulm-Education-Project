import type { PracticeCase } from '@/features/procedure-course/course'

import type { LessonId } from './course'

export const practiceCases: PracticeCase<LessonId>[] = [
  {
    id: 'pleura-or-artery',
    tab: 'Two tumors, one patient',
    title: 'A 78-year-old with severe COPD and two proven cancers',
    facts: [
      {
        label: 'Tumor 1',
        value:
          '14 mm adenocarcinoma, right upper lobe, against the costal pleura; chest wall intact',
      },
      { label: 'Tumor 2', value: '18 mm squamous carcinoma, 4 mm from a segmental artery' },
      { label: 'FEV₁ and DLCO', value: '36% and 41%', alarm: true },
      { label: 'Staging', value: 'PET and EBUS: nodes negative. No earlier radiation' },
    ],
    stages: [
      {
        scene:
          'Surgery has said no. The tumor board asks for your view on tumor 1. The CT shows emphysema and no fibrosis.',
        prompt: 'What do you recommend first for tumor 1, on the pleura?',
        options: [
          {
            text: 'Bronchoscopic microwave with a 5 mm margin',
            why: 'The zone must take in the pleura. In severe COPD a cavity that opens into the pleural space can mean weeks of air leak.',
          },
          {
            text: 'Percutaneous cryoablation',
            why: 'A reasonable second choice: less pain at the pleura, and ice you can see. It still puts a needle through emphysema.',
          },
          {
            text: 'Stereotactic radiation',
            why: 'Best record without surgery, no anesthesia and no puncture. Tell him about chest wall pain and rib fracture.',
          },
          {
            text: 'Bronchoscopic pulsed field, several activations',
            why: 'Gentle on structure, but long-term control is unknown. That belongs in a trial while a proven treatment is open to him.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'Tumor 2 is central: 15 mm from the lobar bronchus and not touching it. The segmental artery beside it is 6 mm wide. A colleague suggests microwave, “since blood flow does not shrink the zone.”',
        prompt: 'What is the main objection to heat here?',
        options: [
          {
            text: 'The margin would contain the artery, which can bleed days later',
            why: 'Zone size is not the problem; its content is. A fatal late hemoptysis in the largest radiofrequency trial began beside a vessel.',
          },
          {
            text: 'The tumor is too large for any thermal zone to cover it with a margin',
            why: '18 mm needs a zone of 28 mm, which microwave can reach.',
          },
          {
            text: 'Squamous cancer does not respond to heat',
            why: 'Heat kills by temperature. Histology affects recurrence and cavitation, not whether cells die at 60 °C.',
          },
          {
            text: 'Microwave cannot be used with emphysema',
            why: 'Air limits radiofrequency more than microwave. Emphysema matters for anesthesia and for leaks.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'Radiation oncology can treat tumor 2 with a schedule in more fractions. The patient asks whether the “cold electric” treatment would be an option if radiation were not possible.',
        prompt: 'What do you tell him about pulsed field?',
        options: [
          {
            text: 'It has the same cure rate with less harm',
            why: 'No study shows that. In one series of 7 tumors, 4 had grown by a median follow-up of 9.7 months.',
          },
          {
            text: 'It is ruled out by the artery',
            why: 'Blood flow does not cool it, and it is designed to spare the vessel wall. An artery nearby is a reason to think of it.',
          },
          {
            text: 'One activation would cover the whole tumor with a 5 mm margin',
            why: 'One covers about 14 × 11 mm by the maker’s figure. An 18 mm tumor with its margin needs many that overlap.',
          },
          {
            text: 'It is the best option for a trial or registry in that place',
            why: 'It is meant to spare the artery and bronchus. Whether it controls the tumor is what the trial is for.',
          },
        ],
        answer: 3,
      },
    ],
    outcome:
      'Both tumors go to radiation. The same energy was a poor choice for two different reasons: the pleura in one, the artery in the other.',
    lesson: 'target',
    referenceIds: [
      'revelo-2026',
      'timmerman-2010',
      'zhong-rfii-2025',
      'mahmood-2026',
      'chang-bpf-2026',
    ],
  },
  {
    id: 'early-scan',
    tab: 'The 5-minute scan',
    title: 'Microwave of a 15 mm tumor, and a thin edge on the scan',
    facts: [
      { label: 'Treatment', value: '100 W for 7 minutes, one application' },
      { label: 'Scan', value: '5 minutes after energy stopped' },
      { label: 'Posterior edge', value: 'Scalloped, 2 mm of ground glass', alarm: true },
      {
        label: 'Neighbor',
        value: '4 mm branch artery, posterior and medial; accepted by the board',
      },
    ],
    stages: [
      {
        scene: 'The antenna is still in place. The patient is stable and the airway is dry.',
        prompt: 'What do you do now?',
        options: [
          {
            text: 'Treat again at once at the same tip position',
            why: 'You would act on a scan that is not finished, and most of the growth would fall where there is cover already.',
          },
          {
            text: 'Wait, then spin again at 10 minutes',
            why: 'Ground glass is still forming. Keep the antenna in place, look at three planes and overlay the first outline.',
          },
          {
            text: 'Withdraw; the zone will reach 5 mm by tomorrow',
            why: 'Growth cannot be assumed on the side a vessel cools, and the way back in would be lost.',
          },
          {
            text: 'Send the patient for contrast CT before deciding',
            why: 'It costs the access and the anesthetic, and adds little that a second spin will not show.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'At 10 minutes the thinnest point is 2 mm, on three planes. The gap is posterior and lateral. A tip placed 5 mm behind the center and to the lateral side would keep 8 mm from the artery.',
        prompt: 'Which move closes this gap?',
        options: [
          {
            text: 'Pull back 10 mm and treat again',
            why: 'This lengthens the zone toward the hilum along the track. The gap is behind.',
          },
          {
            text: 'Double the time at the same place to widen the zone',
            why: 'It adds a little everywhere, and brings heat to the artery on the medial side.',
          },
          {
            text: 'Record 2 mm and finish',
            why: 'That is the answer when nothing safe is left to do. Here there is a safe position.',
          },
          {
            text: 'Re-place the tip posterolaterally; shorter dose',
            why: 'Moving the center of the zone closes a gap on one side. Prove the new tip with a spin before you deliver energy.',
          },
        ],
        answer: 3,
      },
      {
        scene:
          'After the second application and another 10 minutes, every side has 6 mm or more except a 3 mm strip against the artery.',
        prompt: 'How do you close the case?',
        options: [
          {
            text: 'Record A1, 3 mm, posterior and medial at the artery, and tell the radiologist',
            why: 'The thin side is where regrowth will start. Plan the 1-month scan and a PET at 3 months, and agree now on what would trigger radiation.',
          },
          {
            text: 'Record A0, because the mean margin is above 5 mm',
            why: 'The grade follows the thinnest point, not the mean.',
          },
          {
            text: 'Heat the strip against the artery until it reaches 5 mm',
            why: 'The vessel wall is what keeps that strip alive. To kill it is to risk a late bleed.',
          },
          {
            text: 'Record “complete ablation”',
            why: 'The word needs a time and a test. Today you can say what was covered, and by how much.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'The 1-month scan is the new baseline, and the radiologist knows which side to look at first.',
    lesson: 'margin',
    referenceIds: ['chan-30-2021', 'power-nct05299606', 'chheang-2013', 'wang-margin-2026'],
  },
  {
    id: 'stable-pef',
    tab: 'Stable at 3 months',
    title: 'Stage IV lung cancer, 3 months after pulsed field',
    facts: [
      { label: 'Treated', value: '21 mm nodule, right upper lobe, 8 activations' },
      { label: 'CT now', value: '20 mm, no cavity, no scar' },
      { label: 'Elsewhere', value: 'Liver and adrenal deposits unchanged' },
      { label: 'Drugs', value: 'Pembrolizumab and pemetrexed, cycle 9' },
    ],
    stages: [
      {
        scene:
          'The report says “no response to ablation.” The patient has read that the treatment “wakes up the immune system.”',
        prompt: 'How do you read this scan?',
        options: [
          {
            text: 'Treatment failure: ablate it again, this time with microwave',
            why: 'Absence of a burn or scar is expected after pulsed field. Nothing here has grown.',
          },
          {
            text: 'An immune response that is holding the disease',
            why: 'Size cannot show that, and the drugs explain the rest as well.',
          },
          {
            text: 'Stable disease: expected at this time, and not proof of control',
            why: 'In one study 8 of 12 patients treated by ablation alone were stable at 6 months, and 4 had partly responded. In another, 4 of 7 tumors grew.',
          },
          {
            text: 'Complete response with a residual scar',
            why: 'A 20 mm nodule is not a scar, and pulsed field does not leave one.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'You call the thoracic radiologist, who has not read a scan after pulsed field before.',
        prompt: 'Which message helps most?',
        options: [
          {
            text: '“Status post ablation, please assess.”',
            why: 'It invites the reader to look for a zone that this energy does not make.',
          },
          {
            text: '“Pulsed field, not heat; 8 activations in September; expect no scar; compare with the 1-month scan; call me if it grows.”',
            why: 'Energy, date, dose, what is normal, the scan to compare with, and what should trigger a call.',
          },
          {
            text: '“Expect a cavity and a dense ring for 3 months.”',
            why: 'This describes heat. A cavity here would need an explanation.',
          },
          {
            text: '“Please report an immunologic response if there is no growth.”',
            why: 'You cannot order a conclusion, and imaging does not show it.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'At 6 months the nodule measures 27 mm. Nothing else has changed.',
        prompt: 'What next?',
        options: [
          {
            text: 'Wait 3 months, since inflammation can mimic growth',
            why: 'Pseudoprogression this late after pulsed field has not been shown. Waiting assumes it.',
          },
          {
            text: 'Stop systemic therapy',
            why: 'It controls the rest of the disease. One local lesion does not decide that.',
          },
          {
            text: 'Biopsy it, then take it to the tumor board',
            why: 'Growth after pulsed field needs tissue. If alive, it is a single site that can still be treated.',
          },
          {
            text: 'Repeat pulsed field without tissue',
            why: 'You would repeat a treatment before you know whether it failed or what is there.',
          },
        ],
        answer: 2,
      },
    ],
    outcome: 'Biopsy shows living adenocarcinoma. The nodule is radiated and the drugs continue.',
    lesson: 'immune',
    referenceIds: ['moreno-gonzalez-2025', 'mahmood-2026', 'moore-2025'],
  },
  {
    id: 'day-nine',
    tab: 'The call on day 9',
    title: 'Fever and blood 9 days after radiofrequency',
    facts: [
      { label: 'Tumor', value: '24 mm solid squamous carcinoma beside a 4 mm artery' },
      { label: 'Treatment', value: '22 W for 25 minutes' },
      { label: 'Now', value: '38.6 °C; 30 mL of fresh blood this morning', alarm: true },
      { label: 'On the phone', value: 'Speaks in full sentences' },
    ],
    stages: [
      {
        scene: 'He lives 40 minutes away and asks whether tomorrow’s clinic is soon enough.',
        prompt: 'What do you tell him?',
        options: [
          {
            text: 'Tomorrow is fine if the bleeding stops',
            why: 'A small bleed from an infected zone on an artery can be the first of two.',
          },
          {
            text: 'Start an antibiotic and call if it happens again',
            why: 'The next bleed may not leave time for a call.',
          },
          {
            text: 'Drive to the clinic now for a chest film',
            why: 'He should not drive, and a film cannot show the artery.',
          },
          {
            text: 'Call an ambulance to a hospital with embolization and thoracic surgery',
            why: 'He needs a monitored route to a place that can stop arterial bleeding. Warn the team before he arrives.',
          },
        ],
        answer: 3,
      },
      {
        scene:
          'CT angiography, timed for the pulmonary and bronchial arteries: a new 3 cm cavity in the zone, touching the artery. No pseudoaneurysm is seen. Heart rate 104, SpO₂ 94%.',
        prompt: 'What does this scan change?',
        options: [
          {
            text: 'Nothing: admit, treat infection, and settle the embolization plan today',
            why: 'In an early microwave trial a patient with mild hemoptysis went home after a CT showed a cavity and no pseudoaneurysm, then collapsed and died the next day. A clean artery on CT is not safety.',
          },
          {
            text: 'It rules out arterial bleeding, so he can go to the ward',
            why: 'The wall can fail without a pseudoaneurysm first. He needs close monitoring and an airway plan.',
          },
          {
            text: 'It shows treatment failure, so re-ablate',
            why: 'More heat beside this vessel is the last thing he needs.',
          },
          {
            text: 'It calls for drainage of the cavity through the chest wall',
            why: 'A drain into a cavity on an artery can cause the bleed you fear.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'That night he coughs 200 mL and his saturation falls to 82%. The tumor is on the right.',
        prompt: 'Your first hands-on move?',
        options: [
          {
            text: 'Send for the interventional radiologist and wait',
            why: 'Call them, yes. He will drown before they arrive.',
          },
          {
            text: 'Right side down, oxygen, and secure the airway to protect the left lung',
            why: 'Keep the good lung dry first: intubate with a large tube, block the right side, then embolize.',
          },
          {
            text: 'Left side down so that blood drains out',
            why: 'Blood runs into the good lung.',
          },
          {
            text: 'Tranexamic acid by nebulizer',
            why: 'It has a place in small bleeds. It does not clear or protect an airway.',
          },
        ],
        answer: 1,
      },
    ],
    outcome:
      'The right side is blocked. The source is a pulmonary artery branch in the wall of the cavity, and it is embolized. Four warnings were present at the start: a solid squamous tumor, contact with a vessel, a long treatment, and an infected new cavity.',
    lesson: 'complications',
    referenceIds: ['zhong-rfii-2025', 'pritchett-2023'],
  },
  {
    id: 'hidden-target',
    tab: 'The target has gone',
    title: 'Baseline spin before cryoablation of a 9 mm nodule',
    facts: [
      { label: 'Nodule', value: '9 mm, posterior right lower lobe, proven metastasis' },
      { label: 'Since induction', value: '35 minutes' },
      { label: 'Ventilator', value: 'PEEP 5 cm H₂O, FiO₂ 1.0', alarm: true },
      { label: 'Spin', value: 'Dense band over the target; nodule not seen', alarm: true },
    ],
    stages: [
      {
        scene:
          'The robot shows the catheter 6 mm from the virtual target. The fellow is ready to go on.',
        prompt: 'What explains the scan?',
        options: [
          {
            text: 'Atelectasis in the dependent lung',
            why: 'It was found in 89% of patients at a median of 33 minutes. High FiO₂ and low PEEP invite it.',
          },
          {
            text: 'Bleeding from navigation',
            why: 'Possible, but the airway is clear and the band follows gravity.',
          },
          {
            text: 'The nodule has regressed',
            why: 'It cannot be judged until the lung around it is open.',
          },
          {
            text: 'A new effusion behind the lung',
            why: 'Fluid would lie between lung and chest wall. This band is in the lung, around the target.',
          },
        ],
        answer: 0,
      },
      {
        scene: 'You stop and talk to the anesthesiologist.',
        prompt: 'What first?',
        options: [
          {
            text: 'Use the virtual target and add 5 mm to the plan',
            why: 'The gap between plan and patient is a median of 12 mm. Five more will not cover it.',
          },
          {
            text: 'Lower PEEP to bring the diaphragm up',
            why: 'Less PEEP closes more of the dependent lung.',
          },
          {
            text: 'Recruit, set PEEP at 15, lower the FiO₂ and spin again in the agreed hold',
            why: 'Open the lung and keep it open. One protocol used 15 to 20 for lower-lobe targets, with a vasopressor ready.',
          },
          {
            text: 'Convert to local anesthesia so that the patient breathes',
            why: 'It gives up a still target, and the collapse will not open by itself.',
          },
        ],
        answer: 2,
      },
      {
        scene: 'After two attempts the band is smaller, but the nodule is still half hidden.',
        prompt: 'What is reasonable now?',
        options: [
          {
            text: 'Freeze a larger area to be sure',
            why: 'Without the outline you cannot measure a margin, however large the ice.',
          },
          {
            text: 'Turn the patient on their left side, spin once more, and rebook if it stays hidden',
            why: 'Gravity can open the posterior right lung. A target you cannot see is a reason to stop.',
          },
          {
            text: 'Rely on radial ultrasound alone',
            why: 'Collapsed lung and tumor can look alike, and ultrasound shows no margin.',
          },
          {
            text: 'Take a biopsy instead and call it a success',
            why: 'It is already proven. The purpose today was treatment.',
          },
        ],
        answer: 1,
      },
    ],
    outcome:
      'On the left side the lung opens and the nodule appears 14 mm from the virtual target.',
    lesson: 'room',
    referenceIds: [
      'revelo-2026',
      'ppip-2026',
      'sagar-ilocate-2020',
      'salahuddin-vespa-2022',
      'bhadra-2024',
    ],
  },
  {
    id: 'saline-haze',
    tab: 'Two hazy areas',
    title: 'Check spin after saline radiofrequency',
    facts: [
      { label: 'Tumor', value: '16 mm, left lower lobe' },
      { label: 'Treatment', value: '20 W for 10 minutes with saline through the tip' },
      { label: 'Area 1', value: 'Ground glass around the tip' },
      { label: 'Area 2', value: 'Haze 25 mm behind, in the dependent lung' },
    ],
    stages: [
      {
        scene:
          'The software has outlined both areas together and reports a posterior margin of 14 mm.',
        prompt: 'What is the second area most likely to be?',
        options: [
          {
            text: 'Ablated lung beyond a cooled vessel',
            why: 'Heat does not jump across living lung.',
          },
          {
            text: 'Metastases in the same segment',
            why: 'They would have been on the baseline spin.',
          },
          {
            text: 'Alveolar bleeding that calls for an occlusion balloon',
            why: 'Possible, so look at the airway. It is dry, and saline has been running for 10 minutes.',
          },
          {
            text: 'Saline that has run to the dependent lung',
            why: 'It lies apart from the tip and follows gravity. It is not dead tissue.',
          },
        ],
        answer: 3,
      },
      {
        scene: 'You redraw the outline by hand.',
        prompt: 'How do you measure the margin?',
        options: [
          {
            text: 'From the tumor’s first outline to the edge of the area around the tip, on the thinnest side',
            why: 'Only change that is continuous with the tip counts. The dead rim is probably narrower than the ground glass, so treat 5 mm as a floor.',
          },
          {
            text: 'From the center of the tumor to the edge of the haze behind',
            why: 'It measures saline, and from the center rather than the edge.',
          },
          {
            text: 'As the mean of six directions',
            why: 'A mean of 8 mm can hide a side with none.',
          },
          {
            text: 'It cannot be measured after saline',
            why: 'It can, once the pooled fluid is left out. If the edge is blurred, wait and spin again.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'In ground glass the posterior margin measures 4 mm. A second application behind the center brings it to 8 mm.',
    lesson: 'margin',
    referenceIds: ['revelo-2026', 'chheang-2013', 'zhong-rfii-2025'],
  },
  {
    id: 'many-nodules',
    tab: 'Four nodules',
    title: 'Four subsolid nodules after a lobectomy',
    facts: [
      { label: 'Before', value: 'Left upper lobectomy, stage IA adenocarcinoma, 3 years ago' },
      {
        label: 'Now',
        value:
          'Right lower lobe: 16 mm part-solid, growing, and two 6 mm ground glass, stable. Right upper lobe: 7 mm ground glass, stable',
      },
      { label: 'FEV₁', value: '71%' },
      { label: 'Wish', value: '“All four, today, through the robot”' },
    ],
    stages: [
      {
        scene: 'PET shows faint uptake in the 16 mm nodule only. No nodule has been biopsied.',
        prompt: 'What do you propose?',
        options: [
          {
            text: 'Ablate all four in one session',
            why: 'Three have not changed in years and one has no tissue. Four zones in the only full lung add risk for little gain.',
          },
          {
            text: 'Right lower lobectomy, which removes three of them at once',
            why: 'It takes working lung for lesions that may never matter.',
          },
          {
            text: 'Biopsy and treat the growing one; watch the rest',
            why: 'Treat what drives the outcome. Sparing lung is the point in someone who may need treatment again.',
          },
          {
            text: 'Watch all four for another year',
            why: 'The part-solid nodule is growing and has a solid part. It should not wait.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'Biopsy shows invasive adenocarcinoma, lepidic pattern. The board judges that more resection would cost too much lung. It offers stereotactic radiation, or ablation in a registry.',
        prompt: 'What makes ablation a fair option to discuss here?',
        options: [
          {
            text: 'It has better local control than radiation in ground-glass tumors',
            why: 'No trial has compared them.',
          },
          {
            text: 'It can be repeated, it spares lung, and more tumors are likely',
            why: 'That is the case for it. Say also that the evidence is mostly from single centers with 1 to 2 years of follow-up.',
          },
          {
            text: 'Lepidic cancer does not need a margin',
            why: 'It goes with less recurrence. It still needs 5 mm on every side.',
          },
          {
            text: 'It avoids a general anesthetic',
            why: 'It needs one. Radiation does not.',
          },
        ],
        answer: 1,
      },
    ],
    outcome:
      'The patient joins a registry. The three small nodules are measured every 6 to 12 months.',
    lesson: 'candidates',
    referenceIds: ['chan-many-2023', 'gao-2018', 'ppip-2026', 'revelo-2026'],
  },
  {
    id: 'bulge',
    tab: 'The scan at 9 months',
    title: 'A bulge on the edge of a scar',
    facts: [
      { label: 'Treated', value: '17 mm adenocarcinoma, microwave' },
      { label: 'Record', value: 'A1: thinnest margin 3 mm, posterior' },
      { label: '1, 3 and 6 months', value: '33, 27 and 21 mm' },
      { label: '9 months', value: '22 mm, with an 11 mm nodule behind that enhances', alarm: true },
    ],
    stages: [
      {
        scene: 'The report says “overall size stable since 6 months.”',
        prompt: 'What do you make of it?',
        options: [
          {
            text: 'Normal shrinkage has reached its end',
            why: 'A scar may stop shrinking. It does not grow an enhancing nodule.',
          },
          {
            text: 'Local tumor progression until proven otherwise',
            why: 'New nodular enhancement after 6 months, on the side recorded as thin. The longest diameter hides it.',
          },
          {
            text: 'Late inflammation that will settle; repeat in 6 months',
            why: 'Benign rims are thin and even. Six months is what regrowth needs.',
          },
          {
            text: 'Infection of the old zone',
            why: 'There is no cavity, no fluid and no fever.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'PET shows a focus at the posterior edge. EBUS is negative.',
        prompt: 'What next?',
        options: [
          {
            text: 'Biopsy the nodule, not the center of the scar, then the tumor board',
            why: 'The center is dead tissue and would mislead you. If confirmed, radiation, repeat ablation or resection can still cure.',
          },
          {
            text: 'Biopsy the middle of the scar',
            why: 'Necrosis there says nothing about the edge.',
          },
          {
            text: 'Start systemic therapy',
            why: 'Disease in one place, with negative nodes, deserves local treatment first.',
          },
          {
            text: 'Re-ablate today without tissue',
            why: 'Likely, but not certain. Tissue takes one session and can also guide drugs later.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'The needle finds adenocarcinoma. Stereotactic radiation covers the nodule. The operator adds the case to the program’s own record of thin margins.',
    lesson: 'follow-up',
    referenceIds: ['chheang-2013', 'wang-margin-2026', 'ahmed-2014'],
  },
]
