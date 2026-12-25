import type { AssessmentQuestion } from '@/features/procedure-course/course'

import type { LessonId } from './course'

export const assessmentQuestions: AssessmentQuestion<LessonId>[] = [
  {
    id: 'residual',
    lesson: 'place',
    prompt:
      'The first follow-up CT, 1 month after ablation, shows a nodule of enhancing tumor at the edge of the zone. What is the right name for it?',
    options: [
      {
        text: 'Local tumor progression',
        why: 'That needs an earlier scan that showed full coverage. This is the first scan.',
      },
      {
        text: 'Local recurrence',
        why: 'The working group advises against the term, since it hides whether the tumor was ever covered.',
      },
      {
        text: 'Residual unablated tumor',
        why: 'It was never covered. Technique efficacy was not reached, and the remedy is a second treatment, not a watchful year.',
      },
      {
        text: 'Benign enhancement around the zone',
        why: 'A benign rim is thin and even. This is nodular.',
      },
    ],
    answer: 2,
    referenceIds: ['ahmed-2014'],
  },
  {
    id: 'device-implant',
    lesson: 'candidates',
    prompt:
      'A patient depends on a pacemaker. The tumor board accepts bronchoscopic ablation within a registry. Which plan is soundest?',
    options: [
      {
        text: 'Ask the device clinic; plan microwave or cryo',
        why: 'Radiofrequency and pulsed field need a return electrode. Microwave and cryoablation do not, although some lung trials still excluded these patients.',
      },
      {
        text: 'Radiofrequency with the return electrode on the thigh',
        why: 'The path still crosses the chest from the tip. Interference can stop pacing in someone who depends on it.',
      },
      {
        text: 'Pulsed field, since it is timed to the heartbeat',
        why: 'The timing protects a normal rhythm. It does not make 3,000 V beside a pacing lead safe.',
      },
      {
        text: 'No ablation of any kind, because all are ruled out',
        why: 'A review lists microwave as usable, and cryoablation carries no current. It needs a plan, not a refusal.',
      },
    ],
    answer: 0,
    referenceIds: ['paez-carpio-2021', 'wang-2025', 'power-nct05299606'],
  },
  {
    id: 'too-large',
    lesson: 'target',
    prompt:
      'A 28 mm tumor. The maker’s table for the longest microwave setting gives 42 × 35 mm. What does this mean for a single application?',
    options: [
      {
        text: 'It suffices, because 42 mm is more than 28 + 10',
        why: 'The long axis runs along the antenna. The margin fails on the short axis.',
      },
      {
        text: 'It suffices if the antenna sits exactly in the center',
        why: 'Even with perfect centering the short axis leaves 3.5 mm on each side.',
      },
      {
        text: 'It falls short: the tumor needs 56 mm, twice its width',
        why: 'The margin is a distance, not a ratio. It is added once on each side.',
      },
      {
        text: 'It falls short: the tumor needs 38 mm on every axis',
        why: '28 + 2 × 5. Plan overlapping zones, or ask whether radiation is the better treatment.',
      },
    ],
    answer: 3,
    referenceIds: ['chan-30-2021', 'ahmed-2014', 'revelo-2026'],
  },
  {
    id: 'no-airway',
    lesson: 'target',
    prompt:
      'No airway leads into a 13 mm target. The nearest bronchus passes 9 mm from it. What follows?',
    options: [
      {
        text: 'Bronchoscopic ablation is not possible',
        why: 'In two microwave series only about half of the tumors had an airway leading in, and every one was reached.',
      },
      {
        text: 'Needle tunnel from that bronchus, proved on a spin',
        why: 'The needle crosses the wall and lung in a straight line. Check what lies between, vessels first.',
      },
      {
        text: 'Place the antenna in the bronchus and use a longer time',
        why: 'The center of the zone would be 15 mm off. More time does not move it.',
      },
      {
        text: 'Choose radiofrequency, since it needs no direct contact',
        why: 'It needs contact more than the others: its heat starts at the tip.',
      },
    ],
    answer: 1,
    referenceIds: ['lau-navablate-2024', 'chan-30-2021'],
  },
  {
    id: 'activations',
    lesson: 'energies',
    prompt: 'Why does a 20 mm tumor need many standard activations of pulsed field?',
    options: [
      {
        text: 'One activation covers only about 14 × 11 mm',
        why: 'That is the maker’s figure; zones were smaller in pig lung. The field weakens quickly with distance from the needle, so zones have to overlap in three dimensions.',
      },
      {
        text: 'Vessels carry the energy away',
        why: 'Blood flow cools heat zones. The electric field is not cooled.',
      },
      {
        text: 'Char stops the current after a few pulses',
        why: 'Char belongs to radiofrequency. Pulsed field barely warms tissue.',
      },
      {
        text: 'Each of the 100 packets is a separate treatment',
        why: '100 packets timed to the heartbeat make one activation of about 5 minutes.',
      },
    ],
    answer: 0,
    referenceIds: ['galvanize-inumi', 'jimenez-2025', 'hunter-2025'],
  },
  {
    id: 'table-against-scan',
    lesson: 'zone-lab',
    prompt:
      'You planned microwave from the maker’s table. What should you expect of the zone on the check scan?',
    options: [
      {
        text: 'The size in the table, because microwave passes through air and char',
        why: 'It matched in 9 of 30 patients.',
      },
      {
        text: 'A zone larger than the table in most patients',
        why: 'It was larger in 5 of 30.',
      },
      {
        text: 'Nothing to see for the first day',
        why: 'Most zones show within 10 minutes. A late halo is the exception.',
      },
      {
        text: 'Often smaller than the table, less regular, with tissue drawn in',
        why: 'Volume averaged 21% less, and tissue shrank by 0 to 43%. Measure; do not assume.',
      },
    ],
    answer: 3,
    referenceIds: ['chan-30-2021'],
  },
  {
    id: 'larger-than-planned',
    lesson: 'zone-lab',
    prompt:
      'A catheter was wedged in a small airway throughout a heat treatment. The zone is far larger than planned and reaches the fissure. What is the likely reason?',
    options: [
      {
        text: 'Residual saline around the tip that looks like ablated lung',
        why: 'Saline pools in dependent lung, apart from the tip. This zone is one piece.',
      },
      {
        text: 'Airflow and blood flow that no longer carried heat away',
        why: 'In pigs, blocking the main bronchus and pulmonary artery made a radiofrequency zone about four times larger. A wedged catheter may act the same way on a smaller scale, so pull it back before you treat.',
      },
      {
        text: 'Char at the tip that spread the heat',
        why: 'Char insulates. It makes a radiofrequency zone smaller.',
      },
      {
        text: 'A deeper breath-hold on the check scan',
        why: 'It shifts lung by millimeters. It does not multiply a volume.',
      },
    ],
    answer: 1,
    referenceIds: ['anai-2006', 'pritchett-2023'],
  },
  {
    id: 'virtual-only',
    lesson: 'room',
    prompt:
      'The robot shows the catheter 2 mm from the virtual target. The cone-beam scanner has failed. The patient is asleep. What do you do about the ablation?',
    options: [
      {
        text: 'Go on, because 2 mm is within the margin',
        why: 'The virtual target itself may be off by 12 mm or more.',
      },
      {
        text: 'Go on once radial ultrasound shows a concentric view of it',
        why: 'It suggests that you are in something solid. It cannot tell tumor from collapse, and shows no margin.',
      },
      {
        text: 'Defer it: neither the tip nor the margin can be proved',
        why: 'Take tissue or stage nodes if that is useful. Energy needs a scan before and after.',
      },
      {
        text: 'Defer it only if fluoroscopy cannot show the nodule either',
        why: 'Fluoroscopy is flat. It cannot prove the tip in three planes, or the margin afterward.',
      },
    ],
    answer: 2,
    referenceIds: ['ppip-2026', 'revelo-2026'],
  },
  {
    id: 'predicted-thin',
    lesson: 'procedure',
    prompt:
      'Third spin: the antenna is in the tumor, but the zone predicted from its tip leaves 1 mm above. No energy has been given. What now?',
    options: [
      {
        text: 'Deliver energy, then judge the real zone',
        why: 'You would spend 20 minutes to confirm a gap that you can see now, and treated tissue is harder to pass.',
      },
      {
        text: 'Raise the power until the predicted zone covers the top',
        why: 'The zone grows on every side, toward neighbors that were safe.',
      },
      {
        text: 'Accept it, because ground glass will spread upward',
        why: 'Growth after treatment is not steered toward the thin side.',
      },
      {
        text: 'Move the antenna up, spin again, then treat',
        why: 'Place first, energy second. A shift of 4 mm now saves a second application.',
      },
    ],
    answer: 3,
    referenceIds: ['revelo-2026', 'chan-30-2021'],
  },
  {
    id: 'contraction',
    lesson: 'margin',
    prompt:
      'After microwave, vessel branches near the tumor lie 6 mm closer to the antenna than on the baseline spin. What does this do to your margin check?',
    options: [
      {
        text: 'Nothing, provided both spins were taken in the same breath-hold',
        why: 'The hold is needed, but the tissue itself has changed shape.',
      },
      {
        text: 'A plain overlay of the first outline can mislead: match nearby branch points',
        why: 'Treated lung shrinks toward the antenna. Register on landmarks beside the tumor, then look for the thinnest side.',
      },
      {
        text: 'It shows that the vessels have clotted',
        why: 'They moved with the tissue. Whether they are open needs contrast.',
      },
      {
        text: 'It adds 6 mm to every margin',
        why: 'Shrinkage is uneven, and you cannot credit it as treated lung.',
      },
    ],
    answer: 1,
    referenceIds: ['chan-30-2021'],
  },
  {
    id: 'fistula-distance',
    lesson: 'complications',
    prompt:
      'A colleague says that a bronchopleural fistula cannot follow microwave if the tumor is more than 1 cm from the pleura. What does the evidence show?',
    options: [
      {
        text: 'In four patients with a fistula the pleura lay a median of 12.7 mm away',
        why: 'A cavity can grow and open to the pleura from a distance. Tell every patient what breathlessness after discharge means.',
      },
      {
        text: 'Fistula has only been seen after the percutaneous route',
        why: 'It followed 1.9% of 209 transbronchial sessions.',
      },
      {
        text: 'The risk ends when the check scan shows no air',
        why: 'Some leaks appear days later, once dead tissue breaks down.',
      },
      {
        text: 'Fistula occurs only if the antenna crosses the pleura',
        why: 'That is one cause. Cavities that grow and rupture are another.',
      },
    ],
    answer: 0,
    referenceIds: ['chang-bpf-2026'],
  },
  {
    id: 'pet-rim',
    lesson: 'follow-up',
    prompt:
      'Two months after radiofrequency, PET shows an even rim of uptake and none in the center. Uptake has fallen by 70%. How do you read it?',
    options: [
      {
        text: 'Residual tumor along the rim',
        why: 'Living tumor shows as a focus, most often at the first tumor site or on the thin side.',
      },
      {
        text: 'Abscess until shown otherwise',
        why: 'The patient is well, and an even rim without a cavity is not its picture.',
      },
      {
        text: 'Expected healing; keep to the schedule',
        why: 'A fall of 60% or more by 2 months with an even rim is the good pattern.',
      },
      {
        text: 'Not readable, since PET has no place after ablation',
        why: 'It misleads in the first weeks. From 2 to 3 months it helps.',
      },
    ],
    answer: 2,
    referenceIds: ['chheang-2013'],
  },
  {
    id: 'hot-node',
    lesson: 'follow-up',
    prompt:
      'Three months after radiofrequency the treated area is cold on PET. A hilar node on the same side has new uptake, SUV 3.6. What next?',
    options: [
      {
        text: 'Start systemic therapy for nodal progression',
        why: 'Reactive nodes are common, reported in up to 63% of cases. You would treat inflammation.',
      },
      {
        text: 'EBUS-guided sampling before any decision',
        why: 'Uptake cannot separate reaction from cancer. A needle can.',
      },
      {
        text: 'Ablate the area again',
        why: 'The area shows no sign of living tumor.',
      },
      {
        text: 'Dismiss it, because nodes always react after heat',
        why: 'Often, not always. The patient had cancer, and the answer would change treatment.',
      },
    ],
    answer: 1,
    referenceIds: ['chheang-2013'],
  },
  {
    id: 'vaccine',
    lesson: 'immune',
    prompt:
      'A trainee suggests ablating only half of a tumor “to keep antigen for the immune system.” Which reply is supported?',
    options: [
      {
        text: 'Reasonable for cryoablation, which preserves tumor antigen',
        why: 'That is a theory. No study in people shows gain from tumor left behind.',
      },
      {
        text: 'Reasonable if a checkpoint inhibitor is given',
        why: 'The combination is under study. A trend with p = 0.115 in 14 patients does not support it.',
      },
      {
        text: 'Ablate no part of it, because heat blocks any immune response',
        why: 'That has not been shown either. The question is how much tumor to treat, and the answer is all of it.',
      },
      {
        text: 'Outside a trial, treat the whole tumor with its margin',
        why: 'Blood markers move after ablation. Better survival from leaving tumor has not been shown; regrowth has.',
      },
    ],
    answer: 3,
    referenceIds: ['revelo-2026', 'xu-cryo-2026', 'tsay-2025'],
  },
  {
    id: 'cleared',
    lesson: 'evidence',
    prompt:
      'A device is “510(k) cleared for ablation of soft tissue.” What may you tell a patient with lung cancer?',
    options: [
      {
        text: 'The FDA has approved it for early lung cancer',
        why: 'The clearance names soft tissue. No tumor or benefit was reviewed.',
      },
      {
        text: 'It is against the law to use it in the lung',
        why: 'A clinician may use it. The patient should know what the clearance does not say.',
      },
      {
        text: 'It may be sold to ablate tissue; benefit in lung cancer is still being studied',
        why: 'Both halves belong in the consent, next to the alternatives and their results.',
      },
      {
        text: 'It has been shown to equal radiation',
        why: 'Clearance compares a device with an earlier device, not with radiation.',
      },
    ],
    answer: 2,
    referenceIds: ['fda-k253826', 'fda-k163118'],
  },
  {
    id: 'two-routes',
    lesson: 'evidence',
    prompt:
      'Which statement about bronchoscopic and percutaneous microwave for stage I cancer has the best support?',
    options: [
      {
        text: 'Similar control at 1 year; less pain and fewer treated pneumothoraces through the airway',
        why: '95.0 against 95.5%, with chest pain 10.0 against 66.7%. Patients were not randomized.',
      },
      {
        text: 'Better control through the airway, because the pleura is not crossed',
        why: 'Control was the same. The pleura matters for complications.',
      },
      {
        text: 'A lower rate of bronchopleural fistula through the airway',
        why: '1.9% of sessions, against 0.4 to 2% percutaneously.',
      },
      {
        text: 'Both match radiation in randomized trials',
        why: 'No randomized comparison with radiation has been completed for the bronchoscopic route.',
      },
    ],
    answer: 0,
    referenceIds: ['wang-2025', 'chang-bpf-2026'],
  },
]
