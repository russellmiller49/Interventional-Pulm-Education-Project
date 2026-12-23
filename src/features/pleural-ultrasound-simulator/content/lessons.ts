import {
  batSign,
  boundedFluid,
  lungBase,
  lungPoint,
  markerToHead,
  tracesFluidToLung,
  tracesLung,
} from './goals'
import { num } from './teachingNumbers'
import type { Lesson } from './types'
import { VIEWS } from './views'

export const LESSONS: readonly Lesson[] = [
  {
    id: 'orientation',
    title: 'Hold the probe and find the pleura',
    aim: 'Orient the image and recognize the pleural line between two ribs.',
    patient: 'normal',
    start: VIEWS.frontAcross,
    sources: ['volpicelli2012'],
    steps: [
      {
        kind: 'scan',
        title: 'Point the marker at the head',
        text: [
          'The ridge on one side of the probe is the marker. Tissue under the marker appears on the left of the screen, beside the green dot.',
          'For the pleura, point the marker at the patient’s head. Every image then reads the same way: head on the left, feet on the right.',
        ],
        task: 'Rotate the probe until the marker points to the head.',
        met: (scan) => markerToHead(scan),
        found: 'Head is now on the left of the screen and feet on the right.',
        show: VIEWS.frontRibs,
      },
      {
        kind: 'scan',
        start: VIEWS.frontOneRib,
        title: 'Frame two ribs',
        text: [
          'A rib is a bright curved surface with a black shadow under it. Sound does not pass through it.',
          'Slide along the chest until a rib shadow stands on each side of the image. The space between them is your window.',
        ],
        task: 'Bring two ribs into view with one clear interspace between them.',
        met: (scan) => markerToHead(scan, 30) && batSign(scan.now),
        found:
          'Two ribs with a bright line between and just below them: the bat sign. That line is the pleura.',
        show: VIEWS.frontRibs,
      },
      {
        kind: 'ask',
        title: 'Name the line',
        text: [
          'There is more than one bright line here. One lies above the ribs in the chest wall. Another lies just deep to the ribs.',
        ],
        show: VIEWS.frontRibs,
        question: 'Which line is the pleura, and how do you know?',
        options: [
          {
            text: 'The line above the ribs, because it is continuous across the whole image',
            why: 'That line is the fascia over the chest wall muscle. It passes over the ribs without a break. The pleura is deep to them, so each rib shadow interrupts it.',
          },
          {
            text: 'The line just below the ribs, because the rib shadows interrupt it',
            why: 'The ribs fix the depth. The pleural line sits a few millimeters deep to the rib surface, and each rib shadow cuts it. Find the ribs first and you will not mistake fascia for pleura.',
          },
          {
            text: 'The brightest line, whatever its depth',
            why: 'Brightness depends on gain and on how squarely the sound meets the surface. A fascial plane can be as bright as the pleura. Depth below the ribs is the reliable guide.',
          },
          {
            text: 'The faint line at twice the depth of the pleura',
            why: 'That is an A-line: sound bouncing between the pleura and the probe. It repeats at equal intervals and marks no structure.',
          },
        ],
        key: 1,
      },
    ],
    takeaways: [
      'Marker to the head: head on the left of the screen, feet on the right.',
      'Find two ribs first. The pleural line lies just below them.',
      'A-lines repeat the pleural line at equal depths. They mean air under the pleura.',
    ],
  },
  {
    id: 'sliding',
    title: 'Lung sliding, and its absence',
    aim: 'Tell sliding lung from a still pleural line, and find the edge of a pneumothorax.',
    patient: 'normal',
    start: VIEWS.frontRibs,
    sources: ['lichtenstein2000', 'volpicelli2012'],
    steps: [
      {
        kind: 'scan',
        title: 'Watch the line, then trace it',
        text: [
          'Look at the pleural line for one full breath. It shimmers from side to side as the lung slides against the chest wall.',
          'M-mode records one scan line over time. The chest wall holds still and draws straight lines. Moving lung draws grain.',
        ],
        task: 'Turn on M-mode and set its line on the pleura between the ribs.',
        met: tracesLung,
        found:
          'Straight lines above the pleura and sand below it: the seashore sign. The lung is sliding here.',
        show: VIEWS.frontRibs,
      },
      {
        kind: 'ask',
        title: 'The next patient, same place',
        text: [
          'This patient had a CT-guided lung biopsy an hour ago and lies supine. The probe and the M-mode line are where you left them.',
        ],
        patient: 'pneumothorax',
        start: VIEWS.frontRibs,
        show: VIEWS.frontRibs,
        motionTrace: true,
        question: 'What does this trace tell you?',
        options: [
          {
            text: 'The pleural layers are not sliding at this site',
            why: 'The lines run straight above and below the pleura: the barcode sign. It proves absent sliding at this one place. After a biopsy, pneumothorax is likely, and the next step is to look for its edge.',
          },
          {
            text: 'A pneumothorax is proven and needs a chest drain',
            why: 'Absent sliding is not proof. Pleurodesis, adhesions, apnea and mainstem intubation also stop the lung. The lung point is what settles it, and the drain decision rests on symptoms and size.',
          },
          {
            text: 'Fluid separates the lung from the chest wall',
            why: 'Fluid would show as a dark space under the chest wall with lung deep to it. Here the bright line is unbroken and A-lines repeat below it. That is air.',
          },
          {
            text: 'The gain is too low to show the lung',
            why: 'Gain changes brightness, not motion. The chest wall is well seen, so the settings are adequate. The grain is missing because nothing moves.',
          },
        ],
        key: 0,
      },
      {
        kind: 'scan',
        title: 'Find the lung point',
        text: [
          'Pleural air collects at the front in a supine patient. Follow the pleura toward the side of the chest until lung returns.',
          'Then turn the marker toward the back so the image lies along the interspace. No rib interrupts the line there.',
        ],
        patient: 'pneumothorax',
        task: 'Slide toward the side until sliding lung and still pleura share one image.',
        met: lungPoint,
        found: `The lung slides in and out from one side of the image: the lung point. In the original study it had a ${num('lung-point-accuracy')} for pneumothorax.`,
        show: VIEWS.lungPoint,
      },
    ],
    takeaways: [
      'Sliding, a B-line or a lung pulse (a twitch of the line with each heartbeat) excludes pneumothorax at that spot only. Check several spaces.',
      'Absent sliding raises the question. The lung point answers it.',
      'A large pneumothorax may have no lung point, because the lung touches the chest wall nowhere.',
    ],
  },
  {
    id: 'diaphragm',
    title: 'Start at the diaphragm',
    aim: 'Identify the diaphragm, the organ below it and the lung above it before calling anything fluid.',
    patient: 'normal',
    start: VIEWS.rightHigh,
    sources: ['bts2023procedures'],
    steps: [
      {
        kind: 'scan',
        title: 'Find the lung base',
        text: [
          'The curved probe sees deeper. Use it for the lung base.',
          'Start on the right posterolateral chest and slide toward the feet. The liver appears as even gray tissue. The thin bright line on its surface is the diaphragm.',
        ],
        task: 'Show lung, diaphragm and liver together, marker to the head.',
        met: (scan) => markerToHead(scan, 35) && lungBase(scan),
        found:
          'Lung on the left, liver on the right with the diaphragm over it. The straight edge between them is the lower border of the lung.',
        show: VIEWS.rightBase,
      },
      {
        kind: 'ask',
        title: 'Watch a deep breath',
        text: [
          'The patient is taking deep breaths. A gray veil moves across the liver with each breath in, then withdraws.',
        ],
        breath: 'deep',
        show: VIEWS.rightBase,
        question: 'What is the veil?',
        options: [
          {
            text: 'Free fluid moving into the costophrenic recess',
            why: 'Fluid would be dark and would let you see through it to the lung or diaphragm. This veil is gray and hides everything behind it.',
          },
          {
            text: 'Aerated lung descending into the recess',
            why: 'This is the curtain sign. Air-filled lung comes down between chest wall and liver on inspiration and hides the liver. A curtain that covers the diaphragm means no large effusion at this site.',
          },
          {
            text: 'A rib shadow',
            why: 'A rib shadow is black, begins at a bright curved surface and stays with the chest wall. It does not sweep with the breath.',
          },
          {
            text: 'Atelectatic lung at the base',
            why: 'Airless lung looks solid, much like liver, and is seen through fluid. A shimmering gray veil that hides deeper tissue is lung that still holds air.',
          },
        ],
        key: 1,
      },
    ],
    takeaways: [
      'Find the diaphragm first, on every scan and before every needle.',
      'The curtain sign: air-filled lung sweeps down over the organ with each breath in.',
      'A copy of the liver above the diaphragm is a mirror image. It means air-filled lung lies there, not fluid.',
      'Tilt slowly at each position. A small move shows a new slice.',
    ],
  },
  {
    id: 'fluid',
    title: 'Is it fluid, and what kind?',
    aim: 'Prove free fluid by its borders and movement, then describe its contents.',
    patient: 'free-flowing',
    start: VIEWS.rightUpper,
    sources: ['yang1992', 'chen2008', 'shkolnik2020', 'dickman2015', 'qureshi2009', 'bts2023'],
    steps: [
      {
        kind: 'scan',
        title: 'Find the borders',
        text: [
          'Pleural fluid is a space with borders: chest wall in front, lung deep, diaphragm below. Name all of them.',
        ],
        task: 'Show the fluid with the diaphragm and the lung edge in the same image.',
        met: boundedFluid,
        found:
          'Dark fluid bounded by chest wall, lung and diaphragm. The tongue of collapsed lung waves in it.',
        show: VIEWS.rightFluid,
      },
      {
        kind: 'scan',
        title: 'Prove that it moves',
        text: [
          'Thickened pleura can also look dark. Movement separates the two.',
          'Run M-mode through the fluid and into the lung beyond it. In free fluid the lung comes toward the chest wall on inspiration and falls back on expiration.',
        ],
        task: 'Turn on M-mode and set its line through fluid and lung.',
        met: tracesFluidToLung,
        found:
          'The deep border rises and falls with the breath: the sinusoid sign. This is free fluid and it will flow through a needle.',
        show: VIEWS.rightFluid,
      },
      {
        kind: 'ask',
        title: 'Strands in the fluid',
        text: [
          'A second patient, scanned at the same level. Watch the strands as the patient breathes.',
        ],
        patient: 'septated',
        start: VIEWS.rightSepta,
        show: VIEWS.rightSepta,
        question: 'What can you conclude from the image alone?',
        options: [
          {
            text: 'It is an exudate',
            why: 'Fibrin strands form in protein-rich, inflamed fluid. In a series of 320 effusions, every septated effusion was an exudate. The cause still needs a sample.',
          },
          {
            text: 'It is an empyema and needs a drain now',
            why: `Infection is one cause; tuberculosis, malignancy and old blood also form septa. Drain for pus, a positive Gram stain or culture, or a pH of ${num('infection-ph')}. Consider a drain for ${num('infection-ldh')}. The picture tells you to sample, and where.`,
          },
          {
            text: 'It is a transudate from heart failure',
            why: `Heart failure fluid does not form septa. In one series ${num('transudate-echoes')} of transudates showed fine floating echoes, and none had septa. Strands that divide the fluid mean something has inflamed the space.`,
          },
          {
            text: 'It is too thick to sample with a needle',
            why: 'The fluid between the strands is usually thin enough to aspirate. Choose the largest pocket that you can reach and sample there.',
          },
        ],
        key: 0,
      },
      {
        kind: 'ask',
        title: 'Two shades of fluid',
        text: [
          'A third patient, on the left side. The fluid is darker toward the head and grayer toward the feet, with a level between.',
        ],
        patient: 'hemothorax',
        start: VIEWS.leftBlood,
        show: VIEWS.leftBlood,
        question: 'What produces the level?',
        options: [
          {
            text: 'Red cells settling below plasma',
            why: 'This is the hematocrit sign. Cells are denser and echogenic, so they settle to the lowest part with clearer plasma above. It points to blood in the pleural space.',
          },
          {
            text: 'The gain is set too high at depth',
            why: 'A gain error brightens a band at one depth right across the image. This level is horizontal in the patient, not parallel to the probe face.',
          },
          {
            text: 'Atelectatic lung beside clear fluid',
            why: 'Airless lung has a sharp pleural edge, bright bronchi and its own movement. This gray layer has no surface and its echoes swirl.',
          },
          {
            text: 'Spleen seen through the diaphragm',
            why: 'The spleen lies below the bright line of the diaphragm. This layer lies above it.',
          },
        ],
        key: 0,
      },
    ],
    takeaways: [
      'Clear fluid can be a transudate or an exudate. Septa mean an exudate. Floating echoes favor an exudate or blood but do not prove it.',
      'The sinusoid sign shows that fluid is free. A spine that can be followed above the diaphragm means fluid or solid lung lies in front of it, not air.',
      `Pleural nodules, or thickening (${num('malignant-thickness')}), suggest malignancy.`,
    ],
  },
  {
    id: 'site',
    title: 'Measure the fluid and mark the site',
    aim: 'Measure depth at the right moment and choose a site that stays safe through the whole breath.',
    patient: 'free-flowing',
    start: VIEWS.rightFluid,
    sources: ['colice2000', 'lichtenstein1999', 'balik2006', 'helm2013', 'bts2023procedures'],
    steps: [
      {
        kind: 'measure',
        title: 'Measure the separation',
        text: [
          'Measure at the end of expiration, straight across from the chest wall to the lung or diaphragm. An oblique line overestimates.',
          `Below ${num('working-depth')} there is seldom a safe pocket. In ventilated patients the safety study used ${num('ventilated-depth')}.`,
        ],
        breath: 'quiet',
        task: 'Freeze at the end of expiration. Then drag across the fluid at its widest.',
        found: 'Measured square to the chest wall, at the point where the fluid is widest.',
        show: VIEWS.rightFluid,
      },
      {
        kind: 'ask',
        title: 'Estimate the volume',
        text: [
          'A ventilated patient lies supine with the trunk raised 15°. At end expiration the separation at the posterior axillary line is 40 mm.',
        ],
        question: 'About how much fluid is there?',
        options: [
          {
            text: '400 mL',
            why: `That is 10 mL for each millimeter. The published estimate is ${num('volume-estimate')}, so 40 mm is about 800 mL.`,
          },
          {
            text: '800 mL',
            why: `The estimate is ${num('volume-estimate')}: 40 × 20 = 800 mL. The average error in the study was about 160 mL, so treat it as large or small, not as an exact figure.`,
          },
          {
            text: '1,600 mL',
            why: `That is 40 mL for each millimeter. The published estimate is ${num('volume-estimate')}, so 40 mm is about 800 mL.`,
          },
          {
            text: 'It cannot be estimated supine',
            why: 'The formula was derived in exactly this position. It does not carry over to a seated patient, where fluid gathers at the base.',
          },
        ],
        key: 1,
      },
      {
        kind: 'ask',
        title: 'Two good pockets',
        text: [
          'You find two sites, 3 cm and 9 cm from the spine. Both show 4 cm of free fluid through the whole breath, with no lung or diaphragm in the path.',
        ],
        question: 'Where do you put the needle in an 80-year-old?',
        options: [
          {
            text: 'At 3 cm, where the chest wall is flat and the patient leans away',
            why: 'At 3 cm the rib shielded only 17% of intercostal arteries in a CT study. The artery runs across the open interspace there, and its position varies more with age.',
          },
          {
            text: 'At 9 cm, just above a rib',
            why: `Beyond ${num('spine-distance')} from the spine the rib shielded 97% of intercostal arteries. Entering just above the lower rib keeps the needle away from the bundle under the upper one.`,
          },
          {
            text: 'Either site, because the fluid is equally deep at both',
            why: 'Depth protects the lung. It does nothing for the artery in the chest wall. Close to the spine the artery is exposed.',
          },
          {
            text: 'At 3 cm, just above a rib',
            why: 'Entering above the rib helps only where the artery keeps to its groove. Near the spine it often lies in the middle of the space. If a posterior pocket is the only one, get help. Color Doppler may show the artery.',
          },
        ],
        key: 1,
      },
      {
        kind: 'mark',
        title: 'Mark your site',
        text: [
          'Prefer the side of the chest, in or near the triangle of safety. Avoid the back, where the rib may not cover the artery.',
          'Watch the pocket through a deep breath, because lung and diaphragm both move into the path. After you mark, the patient must hold still. If they move, scan again.',
        ],
        breath: 'deep',
        start: VIEWS.rightFluidSide,
        task: 'Put the fluid under the middle of the probe, clear of ribs, then mark the skin.',
        found: 'Fluid stays under the mark through the breath, and nothing else enters the path.',
        show: VIEWS.rightSite,
      },
    ],
    takeaways: [
      'Measure at end expiration, square to the chest wall.',
      `Choose the side of the chest, just above a rib, and stay more than ${num('spine-distance')} from the spine.`,
      'Watch the site through a deep breath before you mark it.',
    ],
  },
  {
    id: 'needle',
    title: 'Follow the needle in',
    aim: 'Guide a needle in the image plane, over the rib and into fluid, with its tip always in view.',
    patient: 'free-flowing',
    start: VIEWS.rightSite,
    sources: ['helm2013', 'dancel2018', 'bts2023procedures'],
    steps: [
      {
        kind: 'ask',
        title: 'Plan the path',
        text: [
          'A large free pocket is usually tapped as soon as it is marked, without moving the patient. Guide the needle in real time when the pocket is small or loculated. Practice that here, on a large one.',
          'The needle will enter beside the lower end of the probe, on the right of the screen, and pass up under it through this interspace.',
        ],
        show: VIEWS.rightSite,
        question: 'Which border of the interspace should the needle hug?',
        options: [
          {
            text: 'The upper border of the lower rib',
            why: 'The main intercostal vessels and nerve run under the upper rib. Passing just over the lower rib keeps the full width of the space between them and the needle.',
          },
          {
            text: 'The lower border of the upper rib',
            why: 'That is where the intercostal vein, artery and nerve run. A needle there risks a hemothorax.',
          },
          {
            text: 'The exact middle of the space',
            why: 'The middle is often clear, but near the spine the artery itself can cross it. The upper border of the lower rib leaves the widest margin.',
          },
          {
            text: 'Whichever gives the shortest path to fluid',
            why: 'Depth matters less than the vessels. A path a few millimeters longer over the lower rib is the safer one.',
          },
        ],
        key: 0,
      },
      {
        kind: 'needle',
        title: 'Advance into the fluid',
        text: [
          'Set the angle before you advance. The dashed line shows where the needle will go.',
          'Advance slowly and keep the tip in view. Stop once it is clearly in fluid. Going further only brings it closer to lung and diaphragm.',
        ],
        task: 'Pass over the lower rib and stop with the tip at least 5 mm into the fluid.',
        found: 'Fluid returns. The tip is in the pocket, clear of lung, diaphragm and the vessels.',
        show: VIEWS.rightSite,
      },
    ],
    takeaways: [
      'If you cannot see the tip, stop. Find it by tilting the probe, not by advancing.',
      'Bone means withdraw to the skin and change the angle.',
      `Drain slowly, ${num('drain-limit')} at one sitting. Stop for chest tightness, pain, persistent cough or worse breathlessness.`,
      'After the tap, look again for sliding at the top and front of the chest.',
    ],
  },
]
