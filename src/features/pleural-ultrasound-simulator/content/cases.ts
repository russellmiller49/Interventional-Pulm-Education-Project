import {
  airUnderProbe,
  boundedFluid,
  fluidBelowDiaphragm,
  lungPoint,
  markerToHead,
  nodules,
  wetInterspace,
} from './goals'
import { seen } from '../engine/readout'
import { num } from './teachingNumbers'
import type { CaseStudy } from './types'
import { VIEWS } from './views'

export const CASES: readonly CaseStudy[] = [
  {
    id: 'hydrothorax',
    title: 'Breathless with a white right base',
    aim: 'Confirm, measure and tap a free-flowing effusion.',
    patient: 'free-flowing',
    start: VIEWS.rightUpper,
    stem: 'A 68-year-old with heart failure has been diuresed for five days. The left base has cleared on the chest film. The right effusion has not changed, and she is still breathless.',
    diagnosis: 'Large free-flowing right effusion',
    sources: ['yang1992', 'shkolnik2020', 'helm2013', 'bts2023', 'bts2023procedures'],
    steps: [
      {
        kind: 'scan',
        title: 'Scan the right base',
        text: ['Start with the diaphragm, then name what lies above it.'],
        task: 'Show the abnormality with its borders in one image.',
        met: boundedFluid,
        found: 'A large dark space above the diaphragm with collapsed lung floating in it.',
        show: VIEWS.rightFluid,
      },
      {
        kind: 'ask',
        title: 'Decide',
        text: ['The fluid is clear and moves freely.'],
        show: VIEWS.rightFluid,
        question: 'What is the next step?',
        options: [
          {
            text: 'Continue diuresis and repeat the film in two weeks',
            why: 'Bilateral effusions that clear together need no tap. This one is now one-sided and has not responded to five days of treatment, so heart failure can no longer be assumed.',
          },
          {
            text: 'Diagnostic and therapeutic thoracentesis today',
            why: 'It is unilateral, persistent and symptomatic. Clear fluid on ultrasound can still be an exudate, so send it for protein, LDH, cell count, pH, glucose, culture and cytology. Add a serum NT-proBNP, because diuretics can push heart failure fluid into the exudate range.',
          },
          {
            text: 'Place a small-bore chest drain',
            why: 'Nothing here suggests infection or blood. A single tap gives the diagnosis and relief. A drain waits for the result.',
          },
          {
            text: 'CT pulmonary angiography before any tap',
            why: 'Pulmonary embolism stays on the list for a one-sided effusion. This large, accessible effusion explains the breathlessness and can be sampled now. Scan if the fluid does not explain the picture.',
          },
        ],
        key: 1,
      },
      {
        kind: 'mark',
        title: 'Mark the site',
        text: ['Work from the side of the chest. Check the site through a deep breath.'],
        breath: 'deep',
        start: VIEWS.rightFluidSide,
        task: 'Center the pocket between ribs, then mark the skin.',
        found: 'The path stays clear through the breath.',
        show: VIEWS.rightSite,
      },
      {
        kind: 'needle',
        title: 'Tap it',
        text: ['Pass over the lower rib. Stop once the tip is in fluid.'],
        task: 'Place the tip at least 5 mm into the fluid with nothing else in the path.',
        found: `Straw-colored fluid returns. Drain slowly, ${num('drain-limit')} at one sitting. Stop for chest tightness, pain, persistent cough or worse breathlessness.`,
        show: VIEWS.rightSite,
      },
    ],
    takeaways: [
      'A one-sided effusion that outlasts diuresis needs a sample.',
      'Clear on ultrasound does not mean transudate.',
    ],
  },
  {
    id: 'thin-layer',
    title: 'Pneumonia with a blunted angle',
    aim: 'Recognize an effusion that is too shallow to tap.',
    patient: 'small',
    start: VIEWS.leftHigh,
    stem: 'A 54-year-old is on day three of antibiotics for left lower lobe pneumonia. The fever has settled and the white count is falling. Today’s film shows a blunted left costophrenic angle.',
    diagnosis: 'Small parapneumonic effusion, under 10 mm deep',
    sources: ['colice2000', 'bts2023'],
    steps: [
      {
        kind: 'scan',
        title: 'Scan the left base',
        text: ['The spleen is your landmark on the left. Slide low.'],
        task: 'Find the fluid.',
        met: (scan) => (scan.now.pocket?.mm ?? 0) >= 5 && seen(scan.now, 'pleuralFluid') > 0.12,
        found: 'A thin dark layer lies between chest wall and diaphragm.',
        show: VIEWS.leftSmall,
      },
      {
        kind: 'measure',
        title: 'Measure it',
        text: ['Freeze at the end of expiration. Measure straight across.'],
        task: 'Drag across the fluid at its widest.',
        found: 'Under 10 mm at its widest.',
        show: VIEWS.leftSmall,
      },
      {
        kind: 'ask',
        title: 'Decide',
        text: ['He feels better and is eating.'],
        show: VIEWS.leftSmall,
        question: 'What do you do about the fluid?',
        options: [
          {
            text: 'Tap it now, because every parapneumonic effusion needs a pH',
            why: `Most do, once they are deep enough. A free-flowing layer under ${num('minimum-depth')} carries a very low risk of a poor outcome, and the needle has almost no room before the diaphragm.`,
          },
          {
            text: 'Continue antibiotics and scan again if he stops improving',
            why: `Free-flowing fluid under ${num('minimum-depth')} in a patient who is improving is watched. Scan again promptly for returning fever, pain or a rising CRP, and tap if it has deepened.`,
          },
          {
            text: 'Place a small-bore drain before it septates',
            why: 'There is no evidence of infection in the space, and there is no safe pocket for a drain.',
          },
          {
            text: 'Send him for CT-guided aspiration',
            why: 'CT adds radiation and makes the pocket no deeper. The limit is the size of the effusion, not the imaging.',
          },
        ],
        key: 1,
      },
    ],
    takeaways: [
      `Under ${num('minimum-depth')} and improving: treat the pneumonia and scan again.`,
      'Deciding not to tap is a result of the scan. Record the depth, the site and the plan.',
    ],
  },
  {
    id: 'septated',
    title: 'Fever that will not settle',
    aim: 'Describe a complex effusion and choose where to sample it.',
    patient: 'septated',
    start: VIEWS.rightUpper,
    stem: 'A 47-year-old has had pneumonia for nine days. He is still febrile at 38.9 °C on the right antibiotics, with a CRP of 290 mg/L and a white right base.',
    diagnosis: 'Septated effusion beside consolidated lung: probable pleural infection',
    sources: ['yang1992', 'bts2023'],
    steps: [
      {
        kind: 'scan',
        title: 'Scan the right base',
        text: ['Describe the fluid and the lung beside it.'],
        task: 'Show the fluid, the lung and the diaphragm.',
        met: boundedFluid,
        found:
          'Strands divide the fluid. The lung beside it is solid, with bright air in its bronchi.',
        show: VIEWS.rightSepta,
      },
      {
        kind: 'ask',
        title: 'Read the lung',
        text: [
          'Look at the bright branching spots in the solid lung as he breathes. They glint and move.',
        ],
        show: VIEWS.rightSepta,
        question: 'What do they mean?',
        options: [
          {
            text: 'Dynamic air bronchograms: the bronchi are open and the lung is consolidated',
            why: 'Air that moves within bronchi on inspiration shows that the airway is patent. It favors pneumonia over collapse from an obstructed bronchus.',
          },
          {
            text: 'Gas-forming infection in the pleural space',
            why: 'Pleural gas rises to the highest point and throws a shimmering shadow. These echoes branch and stay inside the lung.',
          },
          {
            text: 'Static air bronchograms: the lobe has collapsed behind an obstruction',
            why: 'In obstructive collapse the trapped air does not move with the breath and is soon absorbed. These echoes move.',
          },
          {
            text: 'Calcified nodules',
            why: 'Calcium is fixed in shape and casts a clean black shadow. These change with each breath.',
          },
        ],
        key: 0,
      },
      {
        kind: 'ask',
        title: 'Decide',
        text: ['The largest pocket is more than 2 cm deep and clear of the diaphragm.'],
        show: VIEWS.rightSepta,
        question: 'What next?',
        options: [
          {
            text: 'Sample the largest pocket now and let the result decide on a drain',
            why: `He is septic with an exudate on imaging, so the sample is urgent. Pus, organisms or a pH of ${num('infection-ph')} means a chest drain today. With his fever and septa, so may ${num('infection-ldh')}. Pockets can differ, so record which one you sampled.`,
          },
          {
            text: 'Change the antibiotics and scan again in 48 hours',
            why: 'Antibiotics alone rarely clear an infected space that has begun to septate. Waiting gives it time to organize.',
          },
          {
            text: 'Refer for surgery, because a drain cannot work once septa form',
            why: 'Most patients are treated without surgery. Start with a drain. If it fails to clear the space, intrapleural tPA and DNase come next, with the surgeons told early.',
          },
          {
            text: 'Give intrapleural tPA and DNase through a thoracentesis needle',
            why: 'They need a drain, both to deliver them and to let the fluid out. The infection has to be confirmed first.',
          },
        ],
        key: 0,
      },
      {
        kind: 'mark',
        title: 'Mark the pocket',
        text: [
          'He moved while you set up, so scan again. Choose a pocket you can reach between ribs, on the side of the chest.',
        ],
        breath: 'deep',
        start: VIEWS.rightFluidSide,
        task: 'Center the pocket under the probe, then mark the skin.',
        found: 'A reachable pocket, clear through the breath.',
        show: VIEWS.rightSite,
      },
    ],
    takeaways: [
      `Septa mean an exudate. Drain for pus, organisms or a pH of ${num('infection-ph')}. Consider it for ${num('infection-ldh')}.`,
      'Air bronchograms that move favor pneumonia over obstruction.',
      'Sample a pocket you can reach safely and record where it was.',
    ],
  },
  {
    id: 'nodular',
    title: 'Weight loss and a dull left chest',
    aim: 'Look past the fluid at the pleura and diaphragm.',
    patient: 'malignant',
    start: VIEWS.leftUpper,
    stem: 'A 71-year-old former smoker has lost 8 kg and is breathless on the stairs. The left chest is dull to the scapula.',
    diagnosis:
      'Large left effusion with nodules on the diaphragm and chest wall: probable malignancy',
    sources: ['qureshi2009', 'yang1992', 'bts2023'],
    steps: [
      {
        kind: 'scan',
        title: 'Look at the surfaces',
        text: [
          'A large effusion is a window. Look through it at the diaphragm and the chest wall.',
        ],
        task: 'Bring the abnormal pleural surface into view.',
        met: nodules,
        found: 'Round solid deposits stand on the diaphragm and project into the fluid.',
        show: VIEWS.leftNodules,
      },
      {
        kind: 'ask',
        title: 'Weigh the finding',
        text: ['The fluid contains swirling echoes. The deposits do not move with it.'],
        show: VIEWS.leftNodules,
        question: 'How far does this take you?',
        options: [
          {
            text: 'Malignancy is very likely, and tissue is still needed',
            why: 'In a study of 52 patients, ultrasound recognized 26 of 33 malignant effusions and called none of the 19 benign ones malignant. Nodules make it very likely. Cytology or biopsy gives the type and the treatment.',
          },
          {
            text: 'Malignancy is proven, so pleurodesis can go ahead',
            why: 'The image cannot name the tumor. Cell type and molecular markers decide the treatment, and you need to know that the lung expands before pleurodesis.',
          },
          {
            text: 'The deposits are fibrin, because the fluid is echogenic',
            why: 'Fibrin forms strands that wave with the fluid. These are rounded, broad-based and fixed to the diaphragm.',
          },
          {
            text: 'Nothing, because echogenic fluid hides the pleura',
            why: 'Echogenic fluid still transmits sound. The diaphragm and its nodules are clearly seen.',
          },
        ],
        key: 0,
      },
      {
        kind: 'ask',
        title: 'Decide',
        text: ['She is breathless at rest today.'],
        show: VIEWS.leftNodules,
        question: 'Which plan gives relief and a diagnosis with the fewest procedures?',
        options: [
          {
            text: 'A large-volume tap with cytology, noting relief and lung expansion',
            why: `One procedure treats the breathlessness, may give the diagnosis, and tells you whether pleurodesis or an indwelling catheter would suit her. Take ${num('drain-limit')} at one sitting. Cytology finds ${num('cytology-yield')} of malignant effusions, so plan the biopsy now.`,
          },
          {
            text: 'A 20 mL diagnostic tap, then review in clinic with the result',
            why: 'It samples the fluid but leaves her breathless. You would also not learn whether drainage helps or the lung expands.',
          },
          {
            text: 'Blind closed pleural biopsy with an Abrams needle',
            why: 'The deposits are patchy and lie mainly on the diaphragm, so a blind sample may miss them. Image-guided or thoracoscopic biopsy samples what you can see.',
          },
          {
            text: 'An indwelling pleural catheter today, before a diagnosis',
            why: 'A catheter is a good choice once malignancy is established and drainage is known to help. Placed first, it can complicate thoracoscopy and may not be needed.',
          },
        ],
        key: 0,
      },
    ],
    takeaways: [
      'Scan the diaphragm and chest wall through the fluid before you drain it.',
      `Nodules, or thickening (${num('malignant-thickness')}), suggest malignancy.`,
      'The first large tap also tests symptom relief and lung expansion.',
    ],
  },
  {
    id: 'blood',
    title: 'Pale and tachycardic after a tap',
    aim: 'Recognize a hemothorax and act in the right order.',
    patient: 'hemothorax',
    start: VIEWS.leftUpper,
    stem: 'Four hours after a left thoracentesis an 82-year-old on apixaban has left chest pain. Heart rate 124, blood pressure 88/50. Hemoglobin has fallen from 11.2 to 8.1 g/dL.',
    diagnosis: 'Left hemothorax with a settled red cell layer',
    sources: ['helm2013', 'yang1992'],
    steps: [
      {
        kind: 'scan',
        title: 'Scan the left chest',
        text: ['Look for a level in the fluid.'],
        task: 'Show the fluid with the lung or diaphragm beside it.',
        met: boundedFluid,
        found: 'Two layers: darker toward the head, gray and swirling toward the feet.',
        show: VIEWS.leftBlood,
      },
      {
        kind: 'ask',
        title: 'Act',
        text: ['Resuscitation has started and you have two large-bore lines.'],
        show: VIEWS.leftBlood,
        question: 'What comes next?',
        options: [
          {
            text: 'Give blood, reverse the apixaban and place a large-bore chest drain',
            why: 'He is bleeding into the chest and in shock. Replace blood, reverse the anticoagulant and empty the space. Call thoracic surgery and interventional radiology now, because one of them may have to stop an intercostal artery.',
          },
          {
            text: 'Repeat the thoracentesis to confirm that the fluid is blood',
            why: 'The setting, the hemoglobin and the layered fluid already make the diagnosis. A needle neither empties clot nor shows whether bleeding continues.',
          },
          {
            text: 'Send him for CT angiography to locate the bleeding vessel',
            why: 'CT angiography helps to locate the bleeding once he is stable enough to travel. In shock, resuscitation, reversal and drainage come first.',
          },
          {
            text: 'Hold the next dose of apixaban and repeat the hemoglobin in six hours',
            why: 'Holding a dose does not reverse the drug that is on board. He is hypotensive now.',
          },
        ],
        key: 0,
      },
      {
        kind: 'ask',
        title: 'Look back',
        text: ['The tap was done 4 cm from the spine because the fluid looked deepest there.'],
        question: 'What about that site raised the risk?',
        options: [
          {
            text: 'The intercostal artery is often exposed that close to the spine',
            why: `Within ${num('spine-distance')} of the spine the artery often runs in the open space, and its position varies more with age. A lateral site just above a rib puts bone over it. Apixaban made the bleeding worse, but the needle met the artery because of the site.`,
          },
          {
            text: 'The pleura is thicker near the spine and tears',
            why: 'Pleural thickness does not explain arterial bleeding. The vessel in the interspace does.',
          },
          {
            text: 'The lung is closest to the chest wall there',
            why: 'Lung injury gives a pneumothorax. The fluid was deep, so the lung was well away.',
          },
          {
            text: 'The aorta lies just under the left ribs at that level',
            why: 'The descending aorta lies against the vertebral bodies, beyond the reach of a needle in fluid 4 cm from the spine.',
          },
        ],
        key: 0,
      },
    ],
    takeaways: [
      'A level between dark and gray fluid is blood until proven otherwise.',
      'Treat the patient first: blood, reversal, drain, then find the vessel.',
      `Stay more than ${num('spine-distance')} from the spine.`,
    ],
  },
  {
    id: 'after-biopsy',
    title: 'Chest pain after a lung biopsy',
    aim: 'Confirm a pneumothorax at the bedside.',
    patient: 'pneumothorax',
    start: VIEWS.frontCurvedOff,
    stem: 'An hour after CT-guided biopsy of a right upper lobe nodule, a 63-year-old with emphysema has sharp right chest pain. SpO₂ is 91% on 2 L/min. He is lying supine.',
    diagnosis: 'Right pneumothorax with a lateral lung point',
    sources: ['lichtenstein2000', 'volpicelli2012', 'gelabert2015', 'skulec2021'],
    steps: [
      {
        kind: 'scan',
        title: 'Look where air collects',
        text: [
          'Supine, the highest point is the front of the chest. The linear probe shows the pleural line best.',
        ],
        task: 'Frame the pleural line between two ribs at the front of the right chest.',
        met: (scan) => scan.probe === 'linear' && airUnderProbe(scan) && scan.now.rib > 0.1,
        found: 'The pleural line is still through the whole breath, with A-lines below it.',
        show: VIEWS.frontRibs,
      },
      {
        kind: 'ask',
        title: 'Weigh the finding',
        text: ['He has emphysema, with bullae on his last CT.'],
        show: VIEWS.frontRibs,
        question: 'What would best confirm the diagnosis at the bedside?',
        options: [
          {
            text: 'Finding the point where sliding returns',
            why: `In the original study the lung point had a ${num('lung-point-accuracy')} for pneumothorax. It also shows how far the air extends around the chest.`,
          },
          {
            text: 'Absent sliding in two more interspaces',
            why: 'It adds weight, but bullae and adhesions can also stop sliding in several spaces. A moving edge between still and sliding pleura is much harder to explain that way.',
          },
          {
            text: 'A-lines below the pleura',
            why: 'A-lines mean air below the pleura, in the lung or outside it. Normal and emphysematous lung show them too.',
          },
          {
            text: 'An absent B-line',
            why: 'A B-line would exclude pneumothorax at that spot. Its absence is the usual finding in healthy lung.',
          },
        ],
        key: 0,
      },
      {
        kind: 'scan',
        title: 'Find the edge',
        text: ['Slide toward the axilla and turn the probe along the interspace.'],
        task: 'Find sliding lung and still pleura in one image.',
        met: lungPoint,
        found:
          'The lung point is at the side of the chest. The air extends around the whole front.',
        show: VIEWS.lungPoint,
      },
      {
        kind: 'ask',
        title: 'Decide',
        text: ['He is breathless at rest and now needs 4 L/min.'],
        show: VIEWS.lungPoint,
        question: 'What next?',
        options: [
          {
            text: 'Place a small-bore chest drain',
            why: 'He has symptoms, underlying emphysema and a rising oxygen need, with air reaching the side of the chest. He needs drainage, and a small-bore drain is enough for most.',
          },
          {
            text: 'Observe and repeat the film in four hours',
            why: 'Observation suits a small pneumothorax with few symptoms. He is breathless with little reserve, and his oxygen need is rising.',
          },
          {
            text: 'Immediate needle decompression',
            why: 'That is for tension: hypotension, marked tachycardia or impending arrest. He is stable enough for a drain placed with care.',
          },
          {
            text: 'CT before any treatment',
            why: 'A large bulla can imitate a lung point. Here a biopsy an hour ago, new pain and a still pleura across the whole front make pneumothorax the diagnosis. Get CT first when the still area is small and lies over a known bulla.',
          },
        ],
        key: 0,
      },
    ],
    takeaways: [
      'In a supine patient, look at the front of the chest first.',
      'The lung point confirms the pneumothorax and shows how far it extends. Over a known bulla, check it against the CT.',
      'Symptoms and reserve decide the drain, not size alone.',
    ],
  },
  {
    id: 'wet-lungs',
    title: '“Please tap both effusions”',
    aim: 'Recognize interstitial edema and avoid a needless procedure.',
    patient: 'edema',
    start: VIEWS.frontCurvedOff,
    stem: 'A 76-year-old with an ejection fraction of 25% has missed a week of diuretics. She is orthopneic with an SpO₂ of 88% on air. The team asks for bilateral thoracentesis.',
    diagnosis: 'Pulmonary edema with modest bilateral effusions',
    sources: ['volpicelli2012', 'bts2023'],
    steps: [
      {
        kind: 'scan',
        title: 'Start at the front',
        text: ['The lungs explain more than the fluid does. Look at an anterior interspace first.'],
        task: 'Frame one anterior interspace between two ribs.',
        met: (scan) => wetInterspace(scan) && markerToHead(scan, 35) && scan.now.rib > 0.1,
        found:
          'Bright vertical lines run from the pleura to the bottom of the screen and slide with it.',
        show: VIEWS.frontCurved,
      },
      {
        kind: 'ask',
        title: 'Name the pattern',
        text: ['Two zones on each side look like this. The pleural line is thin and even.'],
        show: VIEWS.frontCurved,
        question: 'What does this show?',
        options: [
          {
            text: 'B-lines on both sides: interstitial edema',
            why: `B-lines start at the pleura, erase the A-lines and move with the lung. An interspace is abnormal with ${num('b-line-count')}. Two such zones on each side, with a smooth pleural line and this history, mean pulmonary edema.`,
          },
          {
            text: 'A-lines: the lungs are dry',
            why: 'A-lines run across the image, parallel to the pleura. These run down from it and erase them.',
          },
          {
            text: 'Bilateral pneumothorax with comet tails',
            why: 'Any vertical line that starts at the visceral pleura shows that the lung is touching the chest wall. It excludes pneumothorax at that spot.',
          },
          {
            text: 'Pulmonary fibrosis',
            why: 'Fibrosis also gives B-lines, usually worst at the bases with an irregular, thickened pleural line. This line is thin and smooth and the illness is a week old.',
          },
        ],
        key: 0,
      },
      {
        kind: 'scan',
        title: 'Now look at the fluid',
        text: ['Slide to the right base.'],
        task: 'Show the fluid above the diaphragm.',
        met: boundedFluid,
        found: 'Clear fluid, without strands or nodules, on a moving diaphragm.',
        show: VIEWS.rightEdemaBase,
      },
      {
        kind: 'ask',
        title: 'Answer the team',
        text: ['The left side is the same.'],
        show: VIEWS.rightEdemaBase,
        question: 'What do you advise?',
        options: [
          {
            text: 'Treat the heart failure and scan again after diuresis',
            why: 'Bilateral clear effusions with B-lines fit heart failure. They should clear with diuresis. Tap if they persist or become one-sided, or if fever or chest pain appears.',
          },
          {
            text: 'Tap the larger side now to improve oxygenation',
            why: 'Her hypoxemia comes mainly from edema in the lungs. Modest effusions add little, and a tap adds risk without treating the cause.',
          },
          {
            text: 'Tap both sides, because the fluid is deep enough',
            why: 'Depth says that a tap is possible. It does not say that one is needed.',
          },
          {
            text: 'Tap one side to prove that it is a transudate',
            why: 'The history and both lungs already explain the fluid. Diuretics can also raise fluid protein into the exudate range and cloud the answer.',
          },
        ],
        key: 0,
      },
    ],
    takeaways: [
      `B-lines: ${num('b-line-count')} in one interspace is abnormal. On both sides, think edema first.`,
      'A pocket that can be tapped is not always one that should be.',
    ],
  },
  {
    id: 'wrong-side',
    title: '“Right effusion, please drain”',
    aim: 'Tell fluid below the diaphragm from fluid above it.',
    patient: 'ascites',
    start: VIEWS.rightHigh,
    stem: 'A 59-year-old with alcohol-related cirrhosis is breathless. The film shows a raised, hazy right base. The ward has set up a chest drain tray.',
    diagnosis: 'Ascites with a raised right diaphragm and no pleural effusion',
    sources: ['bts2023procedures'],
    steps: [
      {
        kind: 'scan',
        title: 'Find the diaphragm',
        text: ['Fluid here could be on either side of it.'],
        task: 'Show the fluid and the diaphragm in one image.',
        met: fluidBelowDiaphragm,
        found: 'Dark fluid surrounds the liver. The bright diaphragm lies between it and the lung.',
        show: VIEWS.rightAscites,
      },
      {
        kind: 'ask',
        title: 'Place the fluid',
        text: [
          'Two bright curves border the fluid. Follow each one and decide which is the diaphragm.',
        ],
        show: VIEWS.rightAscites,
        question: 'Where is the fluid?',
        options: [
          {
            text: 'In the abdomen, between diaphragm and liver',
            why: 'The deeper curve is the surface of the liver. The one nearer the chest wall, which the lung slides down over, is the diaphragm. The fluid lies between them: ascites.',
          },
          {
            text: 'In the pleural space, above the liver',
            why: 'Pleural fluid lies between the lung or chest wall and the diaphragm, so the diaphragm would separate it from the liver. Here nothing separates them.',
          },
          {
            text: 'In both spaces',
            why: 'Hepatic hydrothorax is common and worth looking for. Above the diaphragm in this view there is only air-filled lung.',
          },
          {
            text: 'Within the liver, as a large cyst',
            why: 'A cyst has liver on all sides. This fluid follows the outer surface of the liver.',
          },
        ],
        key: 0,
      },
      {
        kind: 'ask',
        title: 'Decide',
        text: ['The tray is open and the ward is waiting.'],
        show: VIEWS.rightAscites,
        question: 'What do you do?',
        options: [
          {
            text: 'Cancel the chest drain and sample the ascites through the abdomen',
            why: 'A drain here would cross the diaphragm into the abdomen and could enter the liver. Paracentesis excludes spontaneous bacterial peritonitis and, if the ascites is tense, relieves the breathlessness. If it is not tense, look for another cause.',
          },
          {
            text: 'Place the drain one space higher',
            why: 'There is no pleural fluid at any level. One space higher the drain would enter air-filled lung.',
          },
          {
            text: 'Tap at this site, because it is the same fluid',
            why: 'The needle would cross the lower pleural space and the diaphragm. Abdominal fluid is sampled through the abdominal wall.',
          },
          {
            text: 'Ask for a lateral decubitus film first',
            why: 'Ultrasound has shown the diaphragm and both sides of it. A film would add delay.',
          },
        ],
        key: 0,
      },
    ],
    takeaways: [
      'Name the diaphragm before you name the fluid.',
      'Fluid that touches the liver directly is in the abdomen.',
    ],
  },
]
