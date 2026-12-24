import {
  ANGLE_EXAMPLES,
  OBLIQUITY_ALONG_CHEST_WALL,
  obliquityName,
  type ChestWallQuadrant,
} from '../content/angleRules'
import {
  AIRWAY_FACTS,
  airwayRouteText,
  frontalBeamShare,
  overNoduleCm,
  overNoduleSpanCm,
} from '../content/airwayFacts'
import { PI_NUMBERS } from '../content/teachingNumbers'
import type { Lesson, ObjectiveId } from '../types'

const n = PI_NUMBERS.value

/** "left anterior or right posterior": the quadrants whose chest-wall view is on one side. */
const quadrantsFor = (side: 'RAO' | 'LAO') =>
  (Object.keys(OBLIQUITY_ALONG_CHEST_WALL) as ChestWallQuadrant[])
    .filter((quadrant) => OBLIQUITY_ALONG_CHEST_WALL[quadrant] === side)
    .sort((a, b) => (a.endsWith('anterior') ? -1 : b.endsWith('anterior') ? 1 : 0))
    .join(' or ')

export const OBJECTIVES: { id: ObjectiveId; title: string; description: string }[] = [
  {
    id: 'choose',
    title: 'Define the imaging question',
    description:
      'Distinguish navigation, lesion localization, tool-in-lesion confirmation and diagnostic tissue.',
  },
  {
    id: 'optimize',
    title: 'Optimize 2D fluoroscopy',
    description:
      'Match projection, collimation, magnification and pulse settings to the imaging problem.',
  },
  {
    id: 'dts',
    title: 'Interpret digital tomosynthesis',
    description:
      'Recognize what a limited-angle acquisition resolves, and where depth uncertainty remains.',
  },
  {
    id: 'cbct',
    title: 'Optimize CBCT acquisition',
    description: 'Apply acquisition principles in fixed and mobile CBCT workflows.',
  },
  {
    id: 'verify',
    title: 'Confirm the biopsy tool',
    description:
      'Confirm tool-in-lesion on multiplanar imaging, and recognize when localization must be repeated.',
  },
  {
    id: 'protect',
    title: 'Manage radiation',
    description:
      'Protect the team from scatter, and interpret the patient dose metrics in the procedure record.',
  },
]

export const LESSONS: Lesson[] = [
  {
    id: 'imaging-questions',
    title: 'What are you trying to confirm?',
    shortTitle: 'Localization vs confirmation',
    group: 'Plan',
    stage: 'Orientation',
    minutes: 10,
    objective: 'choose',
    outcome:
      'Distinguish what navigation, intraprocedural imaging and a tissue result can each confirm.',
    concept: 'Separate navigation, localization, confirmation and diagnosis',
    prerequisites: [],
    why: 'Misreading what a display confirms can lead to repeated sampling of tissue that was never the lesion.',
    recall: {
      prompt: 'Before choosing a modality, what decision is the next image meant to support?',
      answer:
        'Name the uncertainty: the airway path, the current lesion location, the biopsy tool’s position relative to the lesion, or a complication. Then choose the imaging that resolves it.',
    },
    blocks: [
      {
        title: 'Navigation, localization, confirmation, diagnosis',
        body: 'Navigation shows where the catheter is relative to a target defined on the planning CT; it cannot show what lies at that target today. Intraprocedural imaging shows current anatomy, and tissue acquisition provides a different kind of evidence again. Think of navigation as an address on a map: it can bring you to the building without showing what is inside it today.',
        points: [
          'Navigation: where is the catheter relative to the navigation target?',
          'Localization: where is the lesion now?',
          'Tool-in-lesion confirmation: where is the actual biopsy tool relative to the lesion?',
          'Diagnosis: did the specimen answer the clinical question?',
        ],
        sources: ['setser', 'confirm'],
      },
      {
        title: 'Match the modality to the question',
        body: 'Fluoroscopy provides a real-time projection. Radial endobronchial ultrasound (radial EBUS) images the tissue immediately around the probe: a concentric or eccentric view helps localize the lesion relative to the airway, but atelectatic lung can also look lesion-like, and the probe is not the biopsy tool. Digital tomosynthesis (DTS) adds depth information from a limited-angle acquisition. Cone-beam CT (CBCT) reconstructs a volume from a rotational acquisition. Augmented fluoroscopy projects a segmentation from an earlier acquisition onto the live image.',
        points: [
          'A visible needle does not establish that the lesion is visible.',
          'A tracked catheter does not establish where a different tool will exit.',
          'Tool-in-lesion confirmation does not guarantee diagnostic tissue.',
        ],
        sources: ['setser', 'frontier', 'pritchett', 'ilocate', 'mobile'],
      },
    ],
    worked: {
      scenario:
        'Navigation places the catheter at the virtual target. Fluoroscopy shows a needle but no convincing nodule.',
      reasoning:
        'The navigation target and the needle are visualized; the current lesion location and the needle–lesion depth relationship are not. Obtain localization or confirmation imaging before attributing a nondiagnostic sample to pathology alone.',
    },
    takeaway: [
      'State the question before acquiring.',
      'Separate what was visualized from what is inferred from the planning CT.',
      'Keep localization and diagnosis as separate endpoints.',
    ],
    checkIds: ['choose-1', 'choose-transfer-1'],
  },
  {
    id: 'chain-walk',
    title: 'How a fluoroscopic image is formed',
    shortTitle: 'Image formation',
    group: 'Plan',
    stage: 'Foundation',
    minutes: 11,
    objective: 'optimize',
    outcome:
      'Name the six components of image formation, from the X-ray tube to interpretation, and place each imaging term at the component it belongs to.',
    concept: 'The image is formed across six components, from tube to interpretation',
    prerequisites: ['imaging-questions'],
    why: 'Every later section highlights one component of image formation. A term learned where it acts is remembered; a term learned from a list is not.',
    recall: {
      prompt: 'Which four questions can intraprocedural imaging be asked to answer?',
      answer:
        'Where the catheter is relative to the navigation target, where the lesion is now, where the actual biopsy tool is relative to the lesion, and whether the specimen answered the clinical question.',
    },
    blocks: [
      {
        title: 'Six components, one image',
        kind: 'signals',
        body: 'A fluoroscopic image is formed in sequence. The X-ray tube emits photons, the collimated beam crosses the patient, the flat-panel detector records what arrives, the system may reconstruct or register what was acquired, and the monitor displays the result for interpretation. Each component changes the image in its own way, and fluoroscopy, DTS and CBCT use these components differently.',
        points: [
          'The X-ray tube and generator set kV, mA and pulses.',
          'Beam geometry sets the projection, collimation and distances.',
          'Patient anatomy contributes attenuation, motion and CT-to-body divergence.',
          'The detector, the reconstruction and the display decide what is acquired, what is added and what is shown.',
        ],
        sources: ['tg272', 'setser'],
      },
      {
        title: 'Walk it on a working suite',
        kind: 'pattern',
        body: 'The walk visits each component on a normal, working setup: the lesion centred, the field collimated, pulsed fluoroscopy running and the tool visible. At each component you read its precise statement, the control that acts there and a short checklist, and where a control acts you move it once to see what changes. Nothing is faulty yet; the problems come later, one at a time.',
        sources: ['tg272'],
      },
      {
        title: 'A single projection collapses depth',
        kind: 'after-commitment',
        body: 'The principle the whole course rests on is set by beam geometry. Each detector location records the attenuation along one X-ray path from the focal spot, so structures anywhere along that path land at the same location. A single image does not resolve depth along the path; changing the projection, a DTS acquisition or a CBCT spin are the ways the later sections recover it.',
        sources: ['tg272', 'setser'],
        detail: {
          title: 'Why components, not devices',
          body: 'Fluoroscopy, DTS, CBCT and augmented fluoroscopy share the X-ray tube, the beam, the patient and the detector. They differ at reconstruction and registration: how many angles were acquired, over how wide an arc, and what a prior scan contributed. Reading a modality this way makes its limits predictable.',
        },
      },
    ],
    worked: {
      scenario:
        'A colleague asks why a needle that appeared to be on the nodule turned out to be a centimetre behind it.',
      reasoning:
        'Beam geometry produced the overlap: the needle and nodule lay on one X-ray path and projected to the same location. The detector recorded that faithfully and the display showed it faithfully; nothing downstream of the beam could have separated them. A sufficiently separated second projection could.',
    },
    lab: 'geometry',
    labTask:
      'Walk the six components. At beam geometry, change the C-arm obliquity once and watch the X-ray path, the beam and the image move together.',
    takeaway: [
      'Six components form one image.',
      'Each component has its own short checklist.',
      'A single projection does not resolve depth.',
    ],
    checkIds: ['walk-1', 'choose-1'],
  },
  {
    id: 'good-image',
    title: 'Optimizing the fluoroscopic image',
    shortTitle: 'Fluoroscopy controls',
    group: 'Localize and optimize',
    stage: 'Foundation',
    minutes: 10,
    objective: 'optimize',
    outcome:
      'Distinguish the main fluoroscopy control families from the settings the system chooses for you and from operations that change only the display.',
    concept: 'Control families and system-dependent automatic exposure behavior',
    prerequisites: ['chain-walk'],
    why: 'Identify the imaging question, then choose the control family that can address its limitation. Available settings depend on the system and selected mode.',
    recall: {
      prompt:
        'At which component of image formation do two objects at different depths come to overlap?',
      answer:
        'At beam geometry. Each detector location records the attenuation along one X-ray path, so everything on that path projects to the same location.',
    },
    blocks: [
      {
        title: 'The baseline image',
        kind: 'signals',
        body: 'Before troubleshooting, know the baseline: the lesion centred, collimation tight to the task with the whole planned tool excursion inside the field, pulsed fluoroscopy at a rate that shows the movement you need, and a projection chosen from the planning CT so no dense structure is superimposed on the lesion. Every later section starts from this image and changes one thing.',
        sources: ['wabip', 'setser'],
      },
      {
        title: 'Main fluoroscopy control families',
        kind: 'after-commitment',
        body: 'This course groups the main adjustments into control families: projection and positioning, collimation, temporal acquisition, acquisition/image-quality mode, and stored-image display. Available settings and automatic exposure behavior depend on the system and selected mode. Pulse width is not independently selectable on every device.',
        points: [
          'Projection: obliquity and cranial or caudal angulation.',
          'Collimation: the irradiated field.',
          'Pulse rate and pulse width: how often, and for how long.',
          'Acquisition mode: projection, DTS or CBCT.',
          'Display: zoom, window/level, overlays.',
        ],
        sources: ['tg272', 'tg125', 'wabip'],
      },
      {
        title: 'Automatic exposure regulation sets the exposure',
        kind: 'after-commitment',
        body: 'Automatic exposure regulation may select kV, mA, pulse duration and filtration according to the chosen protocol or image-quality mode. Direct controls vary by system; a brighter displayed image does not mean less output. What the system did appears on the dose readout, which is why the dose-rate and cumulative dose readouts, not image brightness, are where radiation output is judged.',
        sources: ['tg125', 'aapm12'],
      },
    ],
    worked: {
      scenario:
        'A lesion is projected over the heart. One colleague reaches for magnification; another asks for fifteen degrees of obliquity.',
      reasoning:
        'Magnification enlarges the same projection, heart included. Obliquity changes the projection, so the heart can move off the lesion. The first changes the display or the detector sampling; the second changes the projection. Name the control before you change it.',
    },
    labTask:
      'Change projection with fixed tool and lesion geometry, then inspect the same image with display zoom. Compare what each control changes and what remains unresolved.',
    lab: 'geometry',
    takeaway: [
      'Control families organize the main acquisition and display adjustments.',
      'Exposure behavior depends on the system and mode; dose readouts report quantities distinct from display brightness.',
      'Display changes are not acquisition changes.',
    ],
    checkIds: ['good-1', 'walk-1'],
  },
  {
    id: 'current-anatomy',
    title: 'CT-to-body divergence',
    shortTitle: 'CT-to-body divergence',
    group: 'Localize and optimize',
    stage: 'Foundation',
    minutes: 12,
    objective: 'choose',
    outcome:
      'Distinguish CT-to-body divergence from navigation registration error and from inadequate imaging coverage.',
    concept: 'The intraprocedural lung may differ from the planning CT',
    prerequisites: ['imaging-questions', 'chain-walk'],
    why: 'An anesthetized lung can differ from the inspiratory planning CT even while the navigation system tracks accurately.',
    recall: {
      prompt: 'Does reaching the virtual target establish where the lesion is now?',
      answer:
        'No. The virtual target comes from the planning CT. The current lesion location and the biopsy tool each need their own intraprocedural confirmation.',
    },
    blocks: [
      {
        title: 'Read the planning CT for the airway and the hazards',
        body: 'Follow the bronchus to the lesion on thin multiplanar images. Note lesion morphology, the bronchus sign and the airway–lesion relationship, and nearby pleura, fissures, vessels and diaphragm. Anticipate which projections will superimpose ribs, heart or thick chest wall on the lesion.',
        points: [
          'Confirm the intended lesion and its solid or wall component.',
          'Identify the final airway and the direction of approach.',
          'Plan which anatomy must remain visible during tool movement.',
        ],
        sources: ['setser', 'pritchett'],
      },
      {
        title: 'The planning CT is one acquisition',
        body: 'The planning CT and intraprocedural imaging can differ in lung volume, body and arm position, timing and catheter-induced deformation. CT-to-body divergence includes true anatomical change and is broader than navigation registration error. Dependent atelectasis can both displace a lesion and obscure its margin.',
        sources: ['setser', 'ilocate', 'vespa'],
        detail: {
          title: 'Respiratory motion and progressive change',
          body: 'Cyclic motion moves the lesion through each breath. Hysteresis means a similar volume or pressure does not guarantee the same regional position on inflation and deflation. Progressive atelectasis or catheter deformation changes the baseline itself. A central landmark staying aligned does not show that a peripheral lesion is unchanged.',
        },
      },
      {
        // Expert-session feedback, 2026-10 (owner-approved plan): recruitment as part of setting up
        // every case. A practice pattern, not a trial result; VESPA tested a bundle (Section 16).
        title: 'Prevent atelectasis before the first image',
        body: 'Atelectasis in the dependent lung can develop soon after induction and keep progressing through the case, and it is hard to predict in an individual patient. It defeats imaging twice: lung collapsing around a nodule removes the aerated lung that gives it contrast, and lung that keeps changing after the planning images moves the lesion away from the navigation target. Make ventilation part of setting up every case rather than a rescue once the lesion is lost.',
        points: [
          'Agree the ventilation strategy with anesthesia before induction.',
          'Perform a recruitment maneuver before the first image, and again after airway inspection and suctioning.',
          'Individualize: severe emphysema or hemodynamic instability can argue against a recruitment maneuver.',
        ],
        sources: ['ilocate', 'vespa'],
      },
      {
        title: 'Position the patient so the lesion side is up',
        body: 'Atelectasis forms in whatever lung is lowest. A wedge under the lesion side, or a lateral position, lifts that lung out of the dependent zone; it works with any navigation platform and adds little to the setup. Prone positioning does the same for a posterior lesion but changes anesthesia, airway access and platform setup far more. Lifting the lesion side also lets the soft tissue of the chest wall fall away from it, and it widens the views the C-arm can reach: rolling the patient changes the projection each C-arm angle gives. A position change also alters access, clearance and registration, so settle the position before registration and the first images.',
        sources: ['ilocate'],
      },
      {
        title: 'When the lesion is not where it was expected',
        body: 'When the expected lesion is not seen, first check coverage and acquisition quality. The lesion may be outside the reconstruction volume, faint, obscured by atelectasis or hemorrhage, or displaced since the planning CT. Re-localize the lesion on current imaging before deciding whether to redirect, change modality, or reconsider the procedure.',
        sources: ['setser', 'mobile', 'ilocate'],
      },
    ],
    worked: {
      scenario:
        'A posterior lower-lobe lesion is clear on the planning CT but becomes inseparable from a new dependent opacity during the case.',
      reasoning:
        'Navigation may still be registered to central structures while the peripheral lung has changed. Address atelectasis with anesthesia, with a recruitment maneuver and a position that lifts the lesion side, and reconfirm the lesion on current imaging; more precise navigation cannot restore the original anatomy.',
    },
    lab: 'registration',
    labTask:
      'Change the anatomy, then toggle the stored contour. Note which information is still current.',
    takeaway: [
      'Review the airway and nearby hazards on the planning CT before instrumentation.',
      'Set up ventilation and position with anesthesia before the first image.',
      'Treat every image as a record of one respiratory and anatomical state.',
      'A lesion that cannot be found needs an explanation.',
    ],
    checkIds: ['anatomy-1', 'choose-1'],
  },
  {
    id: 'airway-anatomy',
    title: 'The bronchial tree on the frontal image',
    shortTitle: 'Airway anatomy',
    group: 'Localize and optimize',
    stage: 'Foundation',
    minutes: 10,
    objective: 'optimize',
    outcome:
      'Locate the lobar and segmental bronchi on a frontal fluoroscopic image, and name the bronchi it draws short or on top of one another.',
    concept: 'The frontal image sorts the bronchi by side and by height, not by depth',
    prerequisites: ['chain-walk', 'current-anatomy'],
    why: 'Fluoroscopy shows the catheter and not the bronchus it is in, so the operator supplies the airway map.',
    recall: {
      prompt: 'On the planning CT, what do you follow to the lesion before the procedure?',
      answer:
        'The bronchus that leads to it: the final airway, the direction of approach and the anatomy that must stay visible while the tool moves.',
    },
    blocks: [
      {
        title: 'Fluoroscopy does not show the bronchi',
        body: 'The trachea and the main bronchi appear on a fluoroscopic image as lucent columns, because they are wide and the mediastinum around them is dense. Beyond them a bronchus is air inside aerated lung and has no contrast against it. In the periphery the image shows the bronchoscope, the catheter and the tool. Which bronchus they are in is read from where they lie and how they got there, against a map of the tree that comes from the planning CT. A navigation platform or a registered overlay draws that map on the image; without one, the operator carries it.',
        points: [
          'Seen on the image: the trachea, the carina and the main bronchi.',
          'Not seen: every lobar and segmental bronchus beyond them.',
          'The map comes from the CT, whether a system draws it or the operator remembers it.',
        ],
        sources: ['setser', 'pritchett'],
      },
      {
        title: 'Side and height: what the frontal image does show',
        body: `Start at the carina, which the image shows. On the CT used in this course the right main bronchus is ${AIRWAY_FACTS.rightMainMm} mm long and gives off the upper lobe bronchus almost at once; the left is ${AIRWAY_FACTS.leftMainMm} mm long before it divides. From the hila the tree fans out by height. The upper lobe bronchi turn upward: the apical bronchus on the right (RB1) and the upper division on the left run toward the apex in the plane of the image. The bronchus intermedius and the lower lobe bronchi continue downward, and the basal bronchi spread toward the diaphragm. A catheter that climbs from the hilum is in an upper lobe. One that descends is in the middle lobe, the lingula or a lower lobe, and the frontal image alone does not say which.`,
        points: [
          'Left or right: certain, once the orientation of the display has been confirmed.',
          'Upward from the hilum: an upper lobe.',
          'Downward: the middle lobe, the lingula or a lower lobe.',
        ],
        sources: ['chassagnon'],
      },
      {
        title: 'Depth: what the frontal image does not show',
        body: `A bronchus is drawn at its true length only where it runs across the beam. Several segmental bronchi run front to back. On this CT the superior segmental bronchi of the lower lobes run posteriorly, with ${frontalBeamShare('RB6')}% (RB6) and ${frontalBeamShare('LB6')}% (LB6) of their first two centimetres along the frontal beam. The anterior segmental bronchi (RB3, LB3), the medial bronchus of the middle lobe (RB5) and the superior lingular bronchus (LB4) run anteriorly by as much. Each is drawn as a short stub, or end-on as a ring. Bronchi at different depths are also drawn on top of one another: the middle lobe bronchus leaves the front of the bronchus intermedius and RB6 leaves the back of the lower lobe bronchus ${AIRWAY_FACTS.middleLobeAboveSuperiorMm} mm lower, so on the frontal image a catheter in either starts from the same place.`,
        points: [
          'Posterior: the superior segments (RB6, LB6) and the posterior segment of the right upper lobe (RB2).',
          'Anterior: the anterior segments (RB3, LB3), the middle lobe and the lingula.',
          'In the plane of the image: the apical bronchi and most of the basal bronchi.',
        ],
        sources: ['chassagnon'],
        detail: {
          title: 'Anatomy varies between patients',
          body: 'A segmental bronchus can arise from a neighbouring trunk, share a stem with another or be absent. The names and directions given here are those of one CT. During a procedure the map is the patient’s own planning CT.',
        },
      },
      {
        title: 'Name the airway to the lesion before the procedure',
        body: `The nodule in this course lies at the end of a branch of the anteromedial basal bronchus of the left lower lobe (LB7+8): the branch runs within ${AIRWAY_FACTS.noduleBronchusMm} mm of the nodule’s centre. The way to it is ${airwayRouteText(AIRWAY_FACTS.noduleRoute)}. On the frontal image that path descends to the patient’s left and ends over the cardiac silhouette, and the last bronchus runs laterally, across the beam, so a catheter in it is drawn at nearly its full length. A path described this way is what makes a frontal image readable: a catheter that turns at the top of the lower lobe bronchus and stops lengthening on the image has entered LB6, not the basal trunk.`,
        points: [
          'Lobe, then segment, then the branch that reaches the lesion.',
          'At each turn: up or down, medial or lateral, front or back.',
          'Front or back is the turn the frontal image will not confirm.',
        ],
        sources: ['chassagnon', 'setser'],
      },
    ],
    worked: {
      scenario:
        'A catheter is advanced into the left lower lobe under frontal fluoroscopy, toward a nodule off LB7+8. Just below the upper lobe bronchus its tip turns laterally and a little upward. Two more centimetres are advanced and the tip moves only a few millimetres on the image.',
      reasoning:
        'The catheter has entered the superior segmental bronchus (LB6), which runs posteriorly: most of the advance is along the beam, so the image shows almost none of it. The planned path keeps descending in the plane of the image. Withdraw to the lower lobe bronchus and re-enter the basal trunk. An oblique projection would show the posterior course directly.',
    },
    lab: 'geometry',
    labTask:
      'Draw the bronchi of each lobe on the frontal image, find the ones it draws short, then rotate the C-arm and watch them lengthen.',
    takeaway: [
      'Fluoroscopy shows the central airways and the tool; the map of the bronchi comes from the CT.',
      'The frontal image places a bronchus by side and by height.',
      'Bronchi that run front to back are drawn short, and overlap the ones in front of or behind them.',
      'Name the airway path to the lesion, turn by turn, before the procedure.',
    ],
    checkIds: ['airway-1', 'walk-1'],
  },
  {
    id: 'projection',
    title: 'Projection, superimposition, and depth',
    shortTitle: 'Projection & depth',
    group: 'Localize and optimize',
    stage: 'Foundation',
    minutes: 14,
    objective: 'optimize',
    outcome:
      'Distinguish projected overlap from a resolved three-dimensional tool–lesion relationship.',
    concept: 'A single projection collapses depth',
    prerequisites: ['imaging-questions', 'current-anatomy', 'good-image'],
    why: 'A tool can overlap a nodule on the monitor while lying anterior or posterior to it.',
    recall: {
      prompt: 'What does a stored target contour establish about the lesion now?',
      answer:
        'It shows the projected position of a prior segmentation. Whether it is still valid depends on the anatomy and on registration.',
    },
    blocks: [
      {
        title: 'Superimposition and parallax',
        kind: 'after-commitment',
        body: 'A single fluoroscopic projection collapses three-dimensional anatomy into a two-dimensional image, so structures at different depths can overlap. Rotating the C-arm produces parallax: their projected separation changes. Cranial or caudal angulation changes a different set of overlaps from obliquity.',
        points: [
          'Use the planning CT to anticipate useful projections.',
          'Change the projection enough to add depth information while preserving clearance.',
          'Recenter and recollimate after rotating the C-arm.',
        ],
        sources: ['setser', 'tg272'],
      },
      {
        // The parallax of the block above, applied to the bronchi of the course CT. Which bronchi
        // cross the nodule, how deep each lies and which leave it at each angle are computed from
        // the tree (`content/airwayFacts.ts`, `lib/airwayTree.ts`) and held by `airway-tree.test.ts`.
        title: 'Which bronchus reaches the nodule',
        body: `Superimposition applies to the airways as it does to the tool. On the frontal image of this patient four segmental bronchi cross the outline of the nodule: LB5 from the lingula, and LB7+8, LB9 and LB10 from the lower lobe. They span about ${overNoduleSpanCm} cm front to back. LB5 lies about ${overNoduleCm('LB5')} cm in front of the nodule, LB9 about ${overNoduleCm('LB9')} cm behind it and LB10 about ${overNoduleCm('LB10')} cm behind it; only LB7+8 runs at the depth of the nodule. A catheter in any of the four is drawn reaching the nodule on this one image. Rotating the C-arm sorts them by depth. A bronchus in front of the nodule and a bronchus behind it move across it in opposite directions, and a bronchus at its depth stays over it. At LAO 30° LB5 has left the nodule toward the midline, as the heart has: both lie in front of it. LB9 and LB10 still cross it, because they run back toward the spine, nearly along this beam. At RAO 30° they have left it toward the midline as well, the way the spine moves, and LB5 has left toward the chest wall. LB7+8 crosses the nodule at all three angles.`,
        points: [
          'Overlap on the frontal image names several bronchi, not one.',
          'What moves with the heart lies in front of the nodule; what moves with the spine lies behind it.',
          'The bronchus that stays over the nodule as the C-arm rotates is the one to follow. One oblique did not separate LB9 and LB10; the opposite oblique did.',
        ],
        sources: ['setser', 'chassagnon'],
      },
      {
        // Expert-session round, part 2 (2026-10-20): the educators' slides list these three benefits
        // of rotating the C-arm, with safety following from the second and third.
        title: 'Three reasons to angle the C-arm',
        body: `Every change of C-arm angle should earn its exposure by doing at least one of three things. Seeing the nodule comes first: without it there is nothing to align the tool to. In one series of percutaneous CBCT-guided biopsies of nodules 1 cm or smaller, diagnostic accuracy was ${n('fluoro-visibility-accuracy')} (Hwang, Br J Radiol 2018). Those needles went through the chest wall: take the direction of the effect from this, not a bronchoscopic yield. Seeing the pleura and the tool clearly is what makes sampling safe.`,
        points: [
          'Contrast: change what lies behind the nodule so that it stands out.',
          'The pleural boundary: show the pleura beside a peripheral nodule edge-on.',
          'The tool in profile: see the catheter and needle without foreshortening.',
        ],
        sources: ['setser', 'tg272'],
      },
      {
        title: 'Read the obliquity off the axial CT',
        body: `Obliquity swings the image receptor around the chest: RAO toward the patient’s right, LAO toward the left. To choose the side, picture a hand laid flat on the chest wall over the nodule. The beam that runs along the palm and through the nodule is tangent to the chest wall there, and the receptor goes where the fingers point. Then use the axial CT to decide how far to rotate: follow the line through the nodule at that obliquity, and stop where it misses the heart, the mediastinum and the spine. The nodule in this course lies in the posterior left lung with the heart in front of it. Every RAO projection crosses the heart; at ${obliquityName(ANGLE_EXAMPLES.clearOblique.obliquity)} only lung lies over the nodule.`,
        points: [
          `A ${quadrantsFor('RAO')} nodule: RAO.`,
          `A ${quadrantsFor('LAO')} nodule: LAO.`,
          'How far: until the line through the nodule clears the heart, the mediastinum and the spine.',
        ],
        sources: ['setser', 'tg272'],
      },
      {
        title: 'Read the cranial or caudal angle off the sagittal CT',
        body: `Cranial or caudal angulation moves the receptor along the body: cranial toward the head, caudal toward the feet. Follow the line through the nodule on the sagittal CT and tilt toward clear lung, away from the diaphragm, the heart and the hilar vessels. A low posterior nodule often needs cranial angulation to lift that line over the dome of the diaphragm; caudal angulation runs it into the upper abdomen. For the nodule in this course, straight on, about ${ANGLE_EXAMPLES.cranialFrontal.tilt}° of cranial angulation clears the heart, while caudal angulation clears it only by bringing the diaphragm over the nodule. Choose a second projection the same way, from the CT, rather than rotating until something changes.`,
        sources: ['setser', 'tg272'],
      },
      {
        title: 'Alignment view versus advancement view',
        body: 'A projection close to the axis of the tool helps judge whether the trajectory is centred on the lesion, but it foreshortens the tool. A more side-on projection places the tool in profile and better shows its advancement and depth. The best view for aligning the trajectory is not necessarily the best view for judging needle advancement; keep the distal tool and the safety landmarks in the field.',
        sources: ['setser', 'pritchett'],
        detail: {
          title: 'Verify orientation conventions',
          body: 'Patient position, detector orientation and image flips determine what left, right, cranial and caudal mean on a given console. Verify the orientation markers and the system convention, and do not rely on a memorized direction-of-parallax rule without them.',
        },
      },
      {
        title: 'Two projections still have limits',
        body: 'A sufficiently separated second projection can reveal a depth mismatch, but overlap on two projections does not prove that the sampling part of a tool lies within an irregular three-dimensional lesion. Blur, tool blooming, motion, lesion shape and residual depth uncertainty matter; use DTS or CBCT when the remaining uncertainty would change safe sampling.',
        sources: ['setser', 'pritchett'],
      },
    ],
    worked: {
      scenario:
        'A needle and nodule overlap on the frontal projection. On an oblique projection they separate.',
      reasoning:
        'The oblique view demonstrates parallax: the needle and nodule were only superimposed on the frontal view. Reassess the trajectory against the lesion; rotating the C-arm changed the image, not the position of the needle.',
    },
    lab: 'geometry',
    labTask:
      'Keep the tool depth offset, rotate the C-arm, and compare the 3D view with its projection.',
    takeaway: [
      'Overlap on one projection is superimposition until shown otherwise.',
      'Several bronchi cross a nodule on one image; the one at its depth stays over it as the C-arm rotates.',
      'Plan the obliquity on the axial CT and the cranial or caudal angle on the sagittal.',
      'Choose the projection for the question: alignment or advancement.',
      'Changing the projection does not move the tool.',
    ],
    checkIds: ['geometry-1', 'anatomy-1'],
  },
  {
    id: 'signal',
    title: 'Improving lesion conspicuity',
    shortTitle: 'Lesion visibility',
    group: 'Localize and optimize',
    stage: 'Mechanism',
    minutes: 10,
    objective: 'optimize',
    outcome: 'Distinguish quantum noise from scatter and from anatomical superimposition.',
    concept: 'Lesion conspicuity has a limiting factor',
    prerequisites: ['projection', 'good-image'],
    why: 'More radiation output can produce a cleaner image of the same unresolved superimposition.',
    recall: {
      prompt: 'When does changing the projection add more than display zoom?',
      answer:
        'When overlying anatomy or unresolved depth is the limiting problem. Display zoom keeps the same projection and the same superimposition.',
    },
    blocks: [
      {
        title: 'Identify what is limiting conspicuity',
        kind: 'after-commitment',
        body: 'Quantum noise is random variation from too few detected photons. Scatter adds unwanted signal that reduces contrast. Anatomical superimposition is real overlying structure. They can look similar at first glance but need different responses.',
        points: [
          'Noisy image: assess photon statistics and motion.',
          'Low contrast: assess collimation, scatter and the display.',
          'Heart, diaphragm, spine or vessels superimposed on the lesion: change the projection.',
          'No distinct lesion after optimization: reassess lesion identity or the modality.',
        ],
        sources: ['tg125', 'tg272', 'wabip'],
      },
      {
        // Expert-session round, part 2: the slides teach using the ribs rather than always avoiding
        // them, and the cranial/caudal parallax the nudge relies on; model-truth pins both
        // directions and the LAO 20° example.
        title: 'Put the ribs to work',
        body: 'What hides a small nodule is clutter crossing it: vessel shadows, the heart border, the dome of the diaphragm, a rib edge cutting through it. Overlap in itself is not the problem. A nodule laid on the even shadow of a rib, or against a rib’s edge, can stand out better than one over a field of vessels. Change what lies behind the nodule rather than hunting for an empty patch of lung.',
        sources: ['setser', 'tg272'],
      },
      {
        title: 'The nudge: a few degrees of cranial or caudal angulation',
        body: `Once the heart and the spine are off the nodule, small changes of cranial or caudal angulation move it against the ribs. Structures in front of the nodule and behind it shift in opposite directions: on a monitor with the head at the top, caudal angulation raises the nodule against a rib behind it and lowers it against a rib in front of it, and cranial angulation does the reverse. So know from the CT whether the rib you are aiming for lies in front of the nodule or behind it, make one small change at a time, and look again. In this course’s ${obliquityName(ANGLE_EXAMPLES.ribOblique.obliquity)} view a posterior rib lies over the nodule; ${ANGLE_EXAMPLES.ribNudgeTilt}° of cranial angulation takes it off.`,
        sources: ['setser', 'tg272'],
      },
      {
        title: 'Beam energy and photon output are different',
        body: 'kV affects the X-ray spectrum and penetration; mA and pulse duration affect photon output. Filtration removes part of the low-energy spectrum. These interact with automatic exposure regulation, so no single control maps to one universal change in dose or contrast.',
        sources: ['tg125', 'tg272'],
        detail: {
          title: 'The quantitative idea',
          body: 'In an ideal quantum-limited model, signal-to-noise ratio scales with the square root of the detected photon count: four times the photons gives about twice the SNR, with all other factors fixed. This is a physics relationship, not a prediction of diagnostic yield. Attenuation follows a line integral through heterogeneous tissue; the simple I = I₀ exp(−μx) form assumes a uniform material and a monoenergetic narrow beam.',
        },
      },
      {
        title: 'Brightness can hide an increase in output',
        body: 'Automatic exposure regulation may raise kV, mA or pulse width when the beam crosses thicker tissue or a dense object, and the monitor can stay similarly bright while output rises. Check the dose-rate or cumulative dose readout after major changes in projection, collimation, magnification mode or patient thickness.',
        sources: ['tg125', 'wabip'],
      },
    ],
    worked: {
      scenario:
        'The needle is sharp and the image is not noisy, but the nodule is projected over the cardiac silhouette.',
      reasoning:
        'Anatomical superimposition is the limiting factor. Use the planning CT to choose a projection that moves the lesion off the heart, then check the dose rate in the new projection. Increasing photon output would still image the heart superimposed on the lesion.',
    },
    lab: 'geometry',
    labTask:
      'Rotate the C-arm until the heart no longer overlaps the X-ray path through the lesion, then add angulation and read what the projection does.',
    takeaway: [
      'Name the limiting factor before changing anything.',
      'Move the nodule off clutter; a rib behind it can help rather than hide it.',
      'A few degrees of cranial or caudal angulation move the nodule against the ribs.',
      'More photons give diminishing returns.',
      'Image brightness is not a dose indicator.',
    ],
    checkIds: ['signal-1', 'geometry-1'],
  },
  {
    id: 'field',
    title: 'Collimation, geometry, and magnification',
    shortTitle: 'Collimation & zoom',
    group: 'Localize and optimize',
    stage: 'Mechanism',
    minutes: 12,
    objective: 'optimize',
    outcome:
      'Distinguish collimation and acquisition changes from operations that change only the display.',
    concept: 'Acquired information versus displayed information',
    prerequisites: ['signal', 'projection'],
    why: 'Electronic cropping can hide anatomy that was still irradiated, while a magnification control can change the acquisition without making that obvious.',
    recall: {
      prompt: 'Why might the monitor stay bright when the beam crosses more tissue?',
      answer:
        'Automatic exposure regulation can increase output to hold its detector target. Check the dose-rate readout rather than judging brightness.',
    },
    blocks: [
      {
        title: 'Collimate to the task',
        body: 'Physical collimation limits the irradiated tissue and the volume that generates scatter. Electronic cropping hides acquired pixels on the monitor. Supported virtual collimation positions the real blades on a stored image before the next exposure. Confirm which operation the console performs.',
        points: [
          'Include the lesion or its expected location, the actual tool and the landmarks you need.',
          'Allow for the complete planned tool excursion.',
          'Recenter and recollimate after each change of projection.',
          'Check the dose rate: automatic exposure regulation can partly offset a smaller field.',
        ],
        sources: ['wabip', 'tg125', 'tg272'],
      },
      {
        // Owner's teaching, 2026-10-11: why excluding the spine improves the image.
        title: 'Collimate the spine out of the field',
        body: 'Collimating the beam to exclude highly radiopaque structures such as the spine can substantially improve how well you see a pulmonary target and the instruments used to reach it. Three mechanisms contribute: less scatter, automatic image processing that works on the lung, and more favorable automatic exposure control. The tool path has to stay in the field while the tool is advancing, so this is the field for working at the lesion.',
        points: [
          'Less scatter: a tighter field irradiates less tissue, so less scattered radiation reaches the detector to lower contrast.',
          'Grayscale spent on the lung: with the spine out of the field, image processing spreads the display range across the lung, the lesion and the instrument.',
          'Automatic exposure control set by the lung: dense bone in its measuring field pushes it toward a more penetrating, lower-contrast beam.',
        ],
        detail: {
          title: 'Why each of the three helps',
          body: 'Photons that undergo Compton scattering in the patient reach the detector from unintended directions and add a background signal that lowers contrast; a tighter field produces fewer of them, so a needle, a catheter or a robotic bronchoscope stands out better against the lung, which matters most for a subtle peripheral lesion or the tip of a small biopsy instrument. The image processing sets displayed brightness, contrast and grayscale from what is in the field: a spine that fills much of the image takes the dense end of the range, and with it excluded the same range is spread across the lung, the lesion and the instrument, so small differences in attenuation, such as a needle or forceps against a lesion, are easier to see; how much this helps depends on the system. Automatic exposure control adjusts kV, mA and pulse width to hold the detector signal in its measuring field; dense structures there push it toward a more penetrating beam, which lowers contrast in the lung and can wash out the aerated lung beside them, and with them excluded the system regulates to the lung, the lesion and the instrument.',
        },
        sources: ['wabip', 'tg125', 'tg272'],
      },
      {
        title: 'Display zoom versus acquisition magnification',
        body: 'Ask whether a control changes the X-ray acquisition, the detector readout, or only the display. Display zoom enlarges acquired pixels and adds no exposure when applied to a stored image. A smaller acquisition field or magnification mode is an acquisition change, and what it changes depends on the system. When it improves edge recognition of a small nodule or a fine instrument, it often does so at a higher dose rate; collimating to the smaller field at the same time keeps the irradiated area, the scatter and the kerma–area product down.',
        sources: ['tg272', 'tg125'],
        detail: {
          title: 'Device-dependent limits of magnification modes',
          body: 'Image-intensifier electronic magnification generally required increased exposure. Flat-panel acquisition field and readout modes may change detector sampling, binning (combining adjacent detector pixels at readout), processing and automatic exposure behavior, or may simply crop; their effect on detail and dose needs local characterization.',
        },
      },
      {
        title: 'Geometry changes magnification and blur',
        body: 'For routine 2D work, avoid an unnecessary patient-to-detector gap and an unnecessarily short source-to-skin distance. Geometric magnification changes both apparent sampling and focal-spot blur. Preserve clearance and centering at the isocenter when preparing a rotational acquisition.',
        sources: ['setser', 'tg272'],
        detail: {
          title: 'A useful geometry relationship',
          body: 'Magnification M = source-to-image distance / source-to-object distance. Image-plane focal-spot blur is approximately f × (M − 1), for focal spot size f. Better apparent sampling can coexist with more focal-spot blur. A rigid C-arm keeps a fixed source–detector distance even when the whole assembly moves.',
        },
      },
    ],
    worked: {
      scenario:
        'The needle is small on a last-image-hold frame. The operator is considering a smaller acquisition field just to inspect its edge.',
      reasoning:
        'Try display zoom on the stored image first; it changes how acquired information is viewed. If true detail is insufficient, a validated acquisition change may be needed, with the dose rate checked.',
    },
    lab: 'field',
    labTask:
      'Collimate for the tool path, then collimate the spine out of the field once the tool is at the lesion. Compare the collimated field with an electronic crop and with display zoom on the stored image.',
    takeaway: [
      'Collimation acts on the beam; electronic cropping acts on the display.',
      'At the lesion, collimating the spine out of the field improves contrast: less scatter, and grayscale and automatic exposure set by the lung.',
      'A magnification label does not tell you what the acquisition changed.',
      'Keep the anatomic context and mechanical clearance.',
    ],
    checkIds: ['field-1', 'signal-1'],
  },
  {
    id: 'time',
    title: 'Pulse rate, pulse width, and image lag',
    shortTitle: 'Temporal resolution',
    group: 'Localize and optimize',
    stage: 'Mechanism',
    minutes: 11,
    objective: 'optimize',
    outcome: 'Distinguish motion blur within a frame, movement between frames, and image lag.',
    concept: 'Acquisition timing is different from display timing',
    prerequisites: ['signal', 'field'],
    why: 'A sharp or smoothly refreshed image can still miss tool movement between acquired frames.',
    recall: {
      prompt: 'Does a display-only change reduce radiation already delivered?',
      answer:
        'No. Cropping, display zoom and window/level applied to stored images change viewing, not the preceding exposure.',
    },
    blocks: [
      {
        title: 'Pulse width and pulse rate',
        body: 'Pulse width sets how much movement occurs during one exposure, and therefore within-frame motion blur. Pulse rate sets how often new images are acquired. The display refresh rate may repeat or interpolate those frames. A short pulse can freeze each frame while a low pulse rate leaves large gaps between acquired positions.',
        sources: ['tg272', 'tg125'],
      },
      {
        title: 'Match temporal settings to the task',
        body: 'Use the lowest pulse rate and image quality that reliably show the movement the task needs. Static localization may tolerate a lower pulse rate than dynamic needle advancement. A lower pulse rate does not guarantee proportionally lower output if the system lengthens pulses or raises current.',
        points: [
          'Check the actual acquisition rate.',
          'Choose a mode with a shorter pulse width when motion blur dominates.',
          'Recognize frame averaging as a cause of smear and image lag.',
          'Release the pedal to think; review last-image hold or a stored loop.',
        ],
        sources: ['tg272', 'tg125', 'wabip'],
      },
      {
        title: 'Image processing cannot create acquired information',
        body: 'Frame averaging makes noise less obvious but smears moving structures and adds lag. Edge enhancement and window/level can make an image easier to read without showing that a boundary was physically resolved. Keep the source images, and validate task-specific presets with the technologist and medical physicist.',
        sources: ['tg272', 'tg125'],
      },
    ],
    worked: {
      scenario:
        'After the pulse rate is reduced, the system doubles pulse width. Tube current is unchanged.',
      reasoning:
        'There are fewer images per second but the same mAs per second in this comparison, and each exposure spans more motion. Pulse-rate arithmetic alone does not establish a reduction in patient dose.',
    },
    lab: 'temporal',
    labTask:
      'Change pulse width alone at fixed rate and speed; restore the baseline and change pulse rate alone. Compare acquired positions and within-frame blur before the combined example.',
    takeaway: [
      'Pulse width, pulse rate and display refresh rate are different.',
      'Judge temporal resolution during the actual task.',
      'Use last-image hold to deliberate without exposure.',
    ],
    checkIds: ['time-1', 'field-1'],
  },
  {
    id: 'two-dimensional',
    title: 'Practical 2D fluoroscopy workflow',
    shortTitle: '2D fluoroscopy',
    group: 'Confirm',
    stage: 'Application',
    minutes: 12,
    objective: 'choose',
    outcome:
      'Select the next useful adjustment when fluoroscopy does not answer the procedural question.',
    concept: 'Integrate the question, projection, collimation and timing',
    prerequisites: ['current-anatomy', 'projection', 'signal', 'field', 'time'],
    why: 'Repeated exposures that add no new information delay localization and add avoidable radiation.',
    recall: {
      prompt: 'Which two temporal problems can remain in a sharp, low-rate image?',
      answer:
        'Movement between acquired frames, and lag from frame averaging or display processing. A short pulse width addresses blur within a frame, not either of these.',
    },
    blocks: [
      {
        // Expert-session round, part 2 (2026-10-20): the educators' five-step workflow, in the
        // course's own words, each step pointing back to the section that teaches it.
        title: 'The 2D workflow, in order',
        kind: 'after-commitment',
        body: 'Work the same sequence in every case. Whether the nodule can be seen is largely settled before the first frame, by the plan, the state of the lung and the projection; the controls after that refine an image that already shows it. When a step does not answer the question, go back a step before adding exposure.',
        points: [
          'Plan on the CT (Sections 4 to 6): the airway to the nodule, what will lie over it, and the obliquity and cranial or caudal angle that should clear it.',
          'Recruit and position (Section 4): a recruitment maneuver with anesthesia before the first image and again after airway inspection, with the lesion side up.',
          'Project (Sections 6 and 7): the planned projection, then a few degrees of tilt to move the nodule off clutter or onto a rib.',
          'Optimize (Sections 8 and 9): magnify for edge detail and collimate to pay for it, set the pulse for the motion, and change exposure factors last, where the system allows manual technique.',
          'Align, confirm, sample (Sections 6, 10 and 11 to 15): the tool in profile on a second projection, and DTS or CBCT when depth or lesion identity is still open.',
        ],
        sources: ['setser', 'tg272', 'wabip'],
      },
      {
        title: 'Radial EBUS is a different kind of evidence',
        body: 'Radial EBUS images the tissue around the probe without ionizing radiation. A concentric or eccentric view helps localize the lesion relative to the airway, but atelectatic lung can also look lesion-like. The radial EBUS probe is not the biopsy tool: after the probe is withdrawn and another device inserted, the sheath can move, the catheter can deform and the tool can exit in a different direction.',
        sources: ['mobile', 'ilocate', 'frontier'],
      },
      {
        title: 'Concentric view: the probe is within the lesion',
        body: `Lesion-like tissue surrounds the probe through the full circle. The probe is within it at this position and depth. Hold the scope and the sheath still, note the depth, and exchange the probe for the biopsy tool without moving either. Then show the tool itself: a second fluoroscopic projection, DTS or CBCT, because the tool can leave the sheath in a different direction from the probe. A concentric view does not name the tissue; dependent atelectasis can surround the probe too. In one series the diagnostic yield was ${n('rebus-yield-by-position')} (Chen, Ann Am Thorac Soc 2014).`,
        sources: ['ilocate', 'mobile'],
      },
      {
        title: 'Eccentric view: the probe is beside the lesion',
        body: 'Lesion-like tissue fills only part of the circle, with the bright pattern of aerated lung around the rest. The probe is in an airway that runs along the lesion’s edge, and a tool sent down the same path can run alongside it. Redirect before sampling. The probe has no steering of its own, so turn or angle the catheter or scope toward the lesion, or withdraw to the last branch point and enter the adjacent airway, and re-image. The ultrasound image has no fixed up or down: make a small adjustment and watch whether the arc of tissue widens. Repeat until the view is concentric. If it stays eccentric, use DTS or CBCT to show where the lesion lies relative to the catheter before sampling.',
        sources: ['ilocate', 'mobile', 'setser'],
      },
      {
        title: 'No lesion pattern: the probe is not at the lesion',
        body: 'The whole circle shows the bright, snowstorm-like pattern of aerated lung. The probe is in the wrong airway or at the wrong depth, or CT-to-body divergence has moved the lesion away from the navigation target. Do not sample on navigation alone. Move the probe slowly in and out along this airway, then examine the adjacent airways. If the lesion is still not found, relocalize with DTS or CBCT instead of repeating the same approach.',
        sources: ['ilocate', 'setser'],
      },
      {
        title: 'Change modality when the projection stops answering',
        body: 'Use DTS or CBCT when their depth or current anatomical information can change the next decision. More exposure in the same projection will not bring an out-of-field lesion into view, resolve every superimposition, or turn a virtual contour into an imaged nodule. Save the images that actually supported sampling.',
        sources: ['setser', 'verhoeven', 'pritchett'],
      },
    ],
    worked: {
      scenario:
        'A peripheral lesion remains poorly defined after a better oblique projection and tight collimation. The needle is easy to see.',
      reasoning:
        'Refining the needle image further does not establish lesion identity. 2D fluoroscopy is no longer resolving the depth uncertainty; a DTS acquisition or a CBCT spin may answer what the projection cannot.',
    },
    lab: 'geometry',
    takeaway: [
      'Plan, recruit, project, optimize, then align and sample.',
      'Fix the limiting factor before increasing exposure.',
      'Concentric: exchange without moving the sheath. Eccentric: redirect and re-image. No pattern: relocalize.',
      'Stop repeating the same projection when it has stopped answering.',
    ],
    checkIds: ['workflow-1', 'time-1'],
  },
  {
    id: 'dts-acquisition',
    title: 'Digital tomosynthesis: acquisition and depth localization',
    shortTitle: 'DTS acquisition',
    group: 'Confirm',
    stage: 'Mechanism',
    minutes: 12,
    objective: 'dts',
    outcome:
      'Explain what a limited-angle acquisition adds to a single projection and what it leaves incompletely resolved.',
    concept: 'Limited-angle depth reconstruction',
    prerequisites: ['projection', 'two-dimensional'],
    why: 'The label “3D” on a reconstruction does not tell you whether depth is resolved as well as the in-plane image.',
    recall: {
      prompt: 'How does changing the projection reveal a hidden depth separation?',
      answer:
        'Parallax changes the projected positions of structures at different depths. A single projection collapses that separation along the beam.',
    },
    blocks: [
      {
        title: 'Reconstructing planes from a DTS acquisition',
        body: 'Digital tomosynthesis sweeps the C-arm through a limited arc and takes a series of images. The reconstruction adds them so that the shadows of structures at one depth line up and reinforce, while everything above and below that depth is blurred out. Scroll through the depths and each level comes into focus in turn: that is a DTS plane. It reduces superimposition and adds depth information that a single projection lacks.',
        sources: ['saad', 'frontier'],
      },
      {
        title: 'Depth resolution depends on angular coverage',
        kind: 'after-commitment',
        body: 'Because the arc is limited, depth along the beam is measured less well than the image plane: a nodule and a needle can look sharp across the image yet stretched in depth, and small voxels do not change that. Some systems fill the poorly measured direction from a registered prior scan or a learned model and render a CT-like image, which hides the limit without removing it.',
        sources: ['saad', 'sumner', 'podder'],
        detail: {
          title: 'The physics behind the limit',
          body: 'Limited angular coverage leaves part of the spatial information unmeasured, often described as a missing wedge, which leaves anisotropy (resolution that differs by direction): in-plane edges can look sharp while depth stays elongated or blurred, and a reconstruction can contain small voxels without equivalent resolution in every direction. Sparse projections over a wide rotation and a limited arc are different sampling problems. Because the acquired projections do not single out one volume, a prior scan or a model decides what fills the unmeasured direction. More projections at a fixed exposure per projection increase total exposure; dividing a fixed total exposure among more projections changes sampling and noise differently, so projection count alone does not specify image quality, acquisition time or dose.',
        },
      },
      {
        // Expert-session round, part 2: where the arc is centred decides what blurs into the nodule's
        // plane. The slides show a wedged patient and an asymmetric sweep; model-truth pins the
        // contrast-to-noise gain at an LAO 20° centre (tomosynthesis.test.ts).
        title: 'Centre the arc on the view that shows the nodule',
        body: `The reconstructed planes lie parallel to the detector at the middle of the arc, and a limited arc never fully removes what lies in front of the nodule and behind it along that central beam: it is blurred across the nodule’s plane. So centre the arc on the projection that shows the nodule clear, the one you would choose for 2D fluoroscopy, and what blurs into its plane is mostly aerated lung rather than heart or chest wall. For the nodule in this course, an arc centred on ${obliquityName(ANGLE_EXAMPLES.ribOblique.obliquity)} instead of straight on more than doubles the nodule’s contrast-to-noise in its plane. If the C-arm cannot reach that centre with the patient and the equipment in place, a wedge under the nodule side rolls the chest toward it, or, where the system allows, the arc can run asymmetrically, starting near frontal on one side and finishing further round on the other.`,
        sources: ['saad', 'frontier'],
      },
      {
        title: 'Prepare the DTS acquisition',
        body: 'Keep the lesion and the relevant tool within the supported reconstruction field, use the supported trajectory, and coordinate a stable respiratory state. Patient, tool or unmodelled equipment motion can invalidate the reconstruction. Arc and acquisition settings depend on the installed system.',
        points: [
          'Confirm geometry and lesion coverage.',
          'Maintain the agreed respiratory state and tool position.',
          'Review the reconstruction before using it to guide sampling.',
        ],
        sources: ['saad', 'frontier'],
      },
    ],
    worked: {
      scenario:
        'A DTS reconstruction separates a lesion from a rib, but the lesion and needle are elongated in the depth direction.',
      reasoning:
        'The acquisition added useful depth information while leaving depth less resolved than the in-plane image. Assess the actual tool and lesion on supported views, and do not read a fine voxel grid, or a CT-like rendering, as equivalent to isotropic CT.',
    },
    lab: 'dts',
    labTask:
      'Scroll the reconstruction plane through the lesion and the tool, then compare the surrounding anatomy with a wider DTS arc.',
    takeaway: [
      'DTS adds depth information absent from a single projection.',
      'Centre the arc where the path through the nodule crosses lung.',
      'Depth resolution depends on angular coverage.',
      'Voxel size does not describe measured resolution.',
    ],
    checkIds: ['dts-1', 'geometry-1'],
  },
  {
    id: 'dts-interpretation',
    title: 'Understanding the DTS reconstruction',
    shortTitle: 'DTS reconstruction',
    group: 'Confirm',
    stage: 'Mechanism',
    minutes: 10,
    objective: 'dts',
    outcome:
      'Distinguish image content acquired now, prior-derived anatomy and navigation target updates.',
    concept: 'What the reconstruction was built from',
    prerequisites: ['dts-acquisition', 'current-anatomy'],
    why: 'A convincing prior-informed image can conceal how little current information was acquired about a changed peripheral lesion.',
    recall: {
      prompt: 'Why can an object look sharp in one DTS orientation but uncertain in another?',
      answer:
        'Limited angular coverage resolves space unevenly. Reconstruction and a small voxel grid cannot supply the missing directions.',
    },
    blocks: [
      {
        title: 'Three uses of a DTS reconstruction',
        body: 'A system may update the navigation target, display local tomographic planes, or project an augmented-fluoroscopy contour onto live imaging. These are separate capabilities. Ask which acquisition, and when, supports each display, and which part of the tool was actually imaged.',
        points: [
          'A navigation target update changes the target used for guidance.',
          'Local tomography displays reconstructed depth information.',
          'Augmented fluoroscopy projects a segmentation onto live fluoroscopy.',
        ],
        sources: ['frontier', 'saad', 'pritchett'],
      },
      {
        title: 'A prior CT can improve the reconstruction and bias it',
        body: 'Iterative reconstruction compares acquired projections with projections predicted from an estimated volume. A prior CT, or regularization — an added rule that favours one solution — can guide an incomplete problem toward a useful answer. If the anatomy has changed, the prior can also pull the result toward the older anatomy.',
        sources: ['saad'],
        detail: {
          title: 'What the reconstruction study established',
          body: 'Saad and colleagues evaluated a physical phantom and six patient imaging datasets. Prior-aided reconstruction improved image similarity to reference CBCT. This was technical evidence about reconstruction, not a diagnostic-yield trial or a measured whole-procedure dose comparison.',
        },
      },
      {
        title: 'Question the claim, not the brand name',
        body: 'For “AI tomography” or “real-time 3D,” ask about angular coverage, what was acquired, the prior CT’s contribution, motion correction and the independently validated endpoint: the outcome measured in its own study, not inferred from how the image looks. A DTS acquisition may answer the question well without being interchangeable with every CBCT protocol.',
        sources: ['saad', 'frontier', 'sumner'],
        detail: {
          title: 'What “CT-like” names, and what it does not',
          body: 'Modern platforms differ in what they build from a DTS acquisition over roughly 50–70 degrees. Several use artificial intelligence and machine learning to generate CT-like multi-axial reconstructions from those limited images; at least one uses the acquisition only to update its virtual navigation data and renders no such reconstruction at all. Where they are produced, these images are described as not fully accurate representations of what actual CT would show, because part of them is extrapolated: comparisons of target location on tomosynthesis against cone-beam CT report the distance between target centers deviating by as much as 16.2 mm. The name on the screen does not settle which of these you are looking at.',
        },
      },
    ],
    worked: {
      scenario:
        'A reconstructed lesion contour closely resembles the planning CT, but new fluoroscopic and radial EBUS findings disagree with it.',
      reasoning:
        'Do not let visual familiarity outweigh current contradictory evidence. Review the source projections, coverage, respiratory state and the prior’s contribution, and reconfirm the lesion before relying on the contour.',
    },
    takeaway: [
      'Ask what was acquired now.',
      'Navigation target update, tomography and overlay are distinct.',
      'Technical image quality is not diagnostic yield.',
    ],
    checkIds: ['prior-1', 'anatomy-1'],
  },
  {
    id: 'cbct-acquisition',
    title: 'Optimizing CBCT acquisition',
    shortTitle: 'CBCT acquisition',
    group: 'Confirm',
    stage: 'Mechanism',
    minutes: 11,
    objective: 'cbct',
    outcome:
      'Distinguish a CBCT setup that is ready from one with unresolved coverage, motion or collision problems.',
    concept: 'A CBCT spin has shared preconditions',
    prerequisites: ['current-anatomy', 'dts-acquisition', 'time'],
    why: 'A full CBCT spin with a truncated lesion or avoidable motion adds radiation without answering the question.',
    recall: {
      prompt:
        'Do many projections over a narrow arc provide the same directions as a full rotation?',
      answer:
        'No. Angular coverage and projection count are independent. A wider rotation adds directions; how they are sampled still matters.',
    },
    blocks: [
      {
        title: 'Many projections become one volume',
        body: 'CBCT rotates the X-ray tube and flat-panel detector around the patient and reconstructs the acquired projections into a volume for multiplanar review. Compared with a DTS acquisition, it generally provides much wider angular information. Contrast, scatter, motion and calibration still limit the volume, and it is not interchangeable with diagnostic multidetector CT for every task.',
        sources: ['setser', 'mobile'],
      },
      {
        title: 'Center the lesion in three dimensions',
        kind: 'after-commitment',
        body: 'A lesion centred on the frontal view can still be offset anteroposteriorly. Use supported orthogonal localization or validated positioning aids to place the lesion, the relevant tool and the safety anatomy within the reconstruction volume at the isocenter, and respect the supported collimation and table configurations.',
        sources: ['setser'],
      },
      {
        title: 'Make readiness a team check',
        body: 'Confirm the intended lesion and field of view, the tool configuration, collision clearance through the complete spin, and the breath-hold and protection plan. Perform a non-irradiating trial rotation when supported. Account for the tube and detector, the patient’s arms, the table, the robot, the bronchoscope, the lines and the anesthesia equipment.',
        points: [
          'Bronchoscopist: the lesion and the actual biopsy tool configuration.',
          'Technologist: protocol, coverage and clearance for the full spin.',
          'Anesthesia: a stable breath hold or ventilation pause, monitoring and stopping criteria.',
          'Team: effective shielding and maintained patient access.',
        ],
        sources: ['setser', 'mobile', 'wabip'],
      },
    ],
    worked: {
      scenario:
        'The lesion is centred on the frontal scout. A lateral localization view places it near the edge of the reconstruction volume.',
      reasoning:
        'Frontal centering resolved only part of the positioning problem. Fix the remaining offset with the supported method and recheck coverage and clearance before exposure; a better reconstruction cannot recover a truncated lesion.',
    },
    lab: 'acquisition',
    labTask:
      'Center the lesion and complete the readiness checks. See what happens when a checked setup is moved.',
    takeaway: [
      'Center the lesion, not just the chest.',
      'Check clearance for the whole spin.',
      'Review acquisition quality before accepting the result.',
    ],
    checkIds: ['acquisition-1', 'dts-1'],
  },
  {
    id: 'fixed-suite',
    title: 'Fixed C-arm CBCT workflow',
    shortTitle: 'Fixed CBCT',
    group: 'Confirm',
    stage: 'Application',
    minutes: 9,
    objective: 'cbct',
    outcome: 'Adapt shared CBCT acquisition requirements to an integrated fixed C-arm workflow.',
    concept: 'Fixed-room CBCT workflow',
    prerequisites: ['cbct-acquisition', 'field'],
    why: 'Integration can simplify imaging while a robotic bronchoscopy platform, the anesthesia circuit or a changed table position adds a new constraint.',
    recall: {
      prompt: 'Which positioning uncertainty can remain after a centred frontal scout?',
      answer:
        'The lesion can still be offset along the beam direction, or outside another dimension of the supported reconstruction volume.',
    },
    blocks: [
      {
        title: 'Plan around the installed room',
        body: 'A fixed C-arm may be floor-, ceiling- or robot-mounted, often with an integrated imaging table and dedicated shielding. Room access, motion limits, detector clearance and navigation integration are installation-specific. Plan bronchoscope and robot docking around the actual CBCT spin path.',
        sources: ['setser', 'wabip'],
      },
      {
        title: 'Use integration deliberately',
        body: 'Supported table and C-arm position tracking can keep an overlay aligned through recognized equipment movement. Patient movement relative to the table, lung-volume change and local deformation are separate problems. Verify which image flips, magnification changes and imported volumes preserve registration.',
        sources: ['setser', 'pritchett'],
      },
      {
        title: 'Choose the protocol for the question',
        body: 'Localization, low-contrast lesion definition and repeat tool-in-lesion confirmation can need different image quality. Establish a small set of validated presets with the technologist and medical physicist, and raise image quality for insufficient signal or margin definition only after addressing motion and coverage.',
        points: [
          'Keep access to the airway and emergency pathways.',
          'Use supported positions for 2D and rotational imaging.',
          'Record why each additional acquisition was needed.',
        ],
        sources: ['setser', 'verhoeven', 'tg272'],
      },
    ],
    worked: {
      scenario:
        'After a table move, the integrated overlay follows the displayed field correctly. A recruitment maneuver then changes peripheral lung inflation.',
      reasoning:
        'Equipment tracking and anatomical tracking are different. The supported table move may preserve geometric registration; the later change in the anatomy requires the overlay to be reconfirmed.',
    },
    lab: 'acquisition',
    labTask:
      'Select the fixed C-arm workflow, inspect the C-arm motion reference, and consider the installation-specific clearance checks.',
    takeaway: [
      'A fixed installation does not remove CT-to-body divergence.',
      'Confirm how the integration behaves.',
      'Match protocol quality to the question.',
    ],
    checkIds: ['fixed-1', 'field-1'],
  },
  {
    id: 'mobile-suite',
    title: 'Mobile CBCT workflow',
    shortTitle: 'Mobile CBCT',
    group: 'Confirm',
    stage: 'Application',
    minutes: 9,
    objective: 'cbct',
    outcome:
      'Adapt shared CBCT acquisition requirements to a mobile scanner in an existing procedure room.',
    concept: 'Mobile CBCT workflow',
    prerequisites: ['cbct-acquisition', 'fixed-suite'],
    why: 'Portability does not establish that a room, table, radiation barrier or data connection is ready for rotational imaging.',
    recall: {
      prompt: 'What does an overlay that moves correctly after a table move establish?',
      answer:
        'It demonstrates supported equipment geometry. It does not establish that the peripheral lung and the tool still match the acquisition.',
    },
    blocks: [
      {
        title: 'Commission the combination',
        body: 'Check table radiolucency, pedestal and base interference, power and parking, patient and robot clearance, image export and room shielding with the responsible team. Floor space for a C-arm is not a verified rotational clearance.',
        sources: ['mobile', 'setser', 'wabip'],
      },
      {
        title: 'Compare capabilities individually',
        body: 'Field of view, angular range, scan time, exposure modes, reconstructed image quality and workflow differ among models and software versions. A mobile label does not imply universally lower dose or poorer images, and a fixed label does not establish every navigation or overlay capability.',
        points: [
          'Can the actual lesion and tool fit in the validated volume?',
          'How are reconstructed images reviewed and transferred?',
          'Can the navigation target be updated?',
          'Is a registered live overlay available and maintained?',
        ],
        sources: ['mobile', 'setser', 'tg272'],
      },
      {
        title: 'Preserve orientation and registration',
        body: 'Verify image orientation, patient position, volume identity and supported coordinate transfer. DICOM export alone does not show that two systems share a coordinate frame. Keep roles clear during scanner entry, positioning, acquisition, review and the return to sampling.',
        sources: ['setser', 'mobile', 'pritchett'],
      },
    ],
    worked: {
      scenario:
        'A mobile scanner produces a useful volume, but the navigation platform has no validated target-update integration.',
      reasoning:
        'The volume can still support current anatomical and tool review on its own workstation. Do not assume that viewing or exporting it updates the navigation target or provides an augmented-fluoroscopy overlay.',
    },
    lab: 'acquisition',
    labTask:
      'Select the mobile CBCT workflow. Compare its room-preparation needs, and center the lesion on both scout images.',
    takeaway: [
      'Portability changes logistics, not the physics.',
      'Commission the room, table and scanner together.',
      'Image review, navigation target update and overlay are separate capabilities.',
    ],
    checkIds: ['mobile-1', 'acquisition-1'],
  },
  {
    id: 'tool-confirmation',
    title: 'Confirm the biopsy tool within the lesion',
    shortTitle: 'Tool-in-lesion',
    group: 'Sample and reconfirm',
    stage: 'Application',
    minutes: 12,
    objective: 'verify',
    outcome:
      'Distinguish projected overlap, tip position and sampling-window position on multiplanar CBCT review.',
    concept: 'The sampling part of the tool is a three-dimensional object',
    prerequisites: ['cbct-acquisition', 'projection', 'two-dimensional'],
    why: 'The brightest pixel, or a catheter parked near the nodule, may not represent where tissue is actually acquired.',
    recall: {
      prompt:
        'Why does a concentric radial EBUS view not prove where a subsequent needle will sample?',
      answer:
        'The probe imaged the tissue around itself. Tool exchange can change the trajectory, and the biopsy tool is a different device.',
    },
    blocks: [
      {
        title: 'Lesion → tool → relationship → acquisition',
        body: 'Identify the intended lesion independently, then follow the actual tool through thin axial, coronal and sagittal reconstructions, adding oblique reformats along the tool where helpful. Identify the portion of the instrument that actually acquires tissue, and the acquisition in which the relationship was shown.',
        points: [
          'Lesion: the intended lesion, its margin and its solid component.',
          'Tool: catheter, sheath, needle tip, side-cutting window, forceps jaws or cryoprobe active segment.',
          'Relationship: outside, at the margin, within, or beyond; review more than one plane.',
          'Acquisition: record when, and in what respiratory state.',
        ],
        sources: ['setser', 'pritchett', 'mobile'],
      },
      {
        title: 'Follow the tool, not the streak',
        body: 'Metal can bloom or produce streaks from beam hardening, photon starvation, scatter and reconstruction. Compare source planes and supported reconstructions. A needle tip can be inside the lesion while a side-cutting window remains outside it; forceps jaws and a cryoprobe active segment need their own interpretation.',
        sources: ['setser', 'tg272'],
      },
      {
        title: 'A slab helps tracking but can conceal depth',
        body: 'Thick slabs and maximum-intensity projections make a long metal tool easier to follow, but they also superimpose structures at different depths. Surface renderings and overlap on a MIP should complement, not replace, thin multiplanar review.',
        sources: ['setser'],
        detail: {
          title: 'Tool-in-lesion is not a diagnosis',
          body: 'A favourable tool position does not establish adequate tissue, viable lesion selection, specimen handling or a final diagnosis. Document the imaging evidence and the pathology result separately, and do not turn a high tool-in-lesion rate into a claim of guaranteed diagnostic yield.',
        },
      },
    ],
    worked: {
      scenario:
        'The needle tip is beyond the nodule, and its side-cutting window lies within part of the lesion on thin reformats.',
      reasoning:
        'Tip-in-lesion and window-in-lesion are different statements. Describe the actual component and extent shown. At the table, the interpretation depends on the tool in use, the approved technique and the surrounding anatomy at risk.',
    },
    lab: 'mpr',
    labTask:
      'Move the needle in three dimensions. Compare slices through the lesion, slices along the tool and a thick slab before revealing the geometric relationship.',
    takeaway: [
      'Identify the lesion independently.',
      'Follow the part of the tool that acquires tissue on thin planes.',
      'Document the component and the acquisition.',
    ],
    checkIds: ['tool-1', 'geometry-1'],
  },
  {
    id: 'changing-anatomy',
    title: 'When to repeat localization',
    shortTitle: 'Reconfirmation',
    group: 'Sample and reconfirm',
    stage: 'Application',
    minutes: 12,
    objective: 'verify',
    outcome:
      'Distinguish a correctable acquisition artifact from an anatomical or physiological change that requires repeat localization.',
    concept: 'Localization must be repeated after meaningful change',
    prerequisites: ['current-anatomy', 'tool-confirmation', 'time', 'dts-interpretation'],
    why: 'An image records one moment; the anatomy can change between acquisition, reconstruction and sampling.',
    recall: {
      prompt: 'What does a thick slab sacrifice when it makes a long tool easy to follow?',
      answer:
        'It combines several depths, so apparent tool–lesion overlap can hide a separation that thin planes reveal.',
    },
    blocks: [
      {
        title: 'Match the artifact to its cause',
        body: 'Duplicated edges suggest motion. Metal-adjacent streaks need artifact-aware review. A truncated lesion suggests a coverage or centering problem. A new dependent opacity may be real atelectasis. Address the likely cause before repeating the same acquisition.',
        sources: ['setser', 'tg272', 'ilocate'],
      },
      {
        title: 'Plan the breath hold with anesthesia',
        body: 'A coordinated breath hold or ventilation pause can reduce motion, but the lesion–tool relationship may change when ventilation resumes. Preserve adequate oxygenation, ventilation, airway pressure and hemodynamic tolerance. A recruitment maneuver aims to reopen lung; a breath hold maintains a chosen state. These are different tasks.',
        points: [
          'Agree the intended state, and who announces readiness for acquisition.',
          'Agree stopping criteria before the breath hold.',
          'Do not treat normal oxygen saturation as proof of adequate CO₂ elimination.',
          'Repeat localization after a clinically meaningful change.',
        ],
        sources: ['setser', 'vespa'],
      },
      {
        title: 'Treat atelectasis as anatomy, not an image-quality problem',
        body: `Ventilation research supports preventing atelectasis in studied settings, including VESPA, a multicenter randomized trial of bronchoscopy under general anesthesia in which a bundle — an endotracheal tube, a recruitment maneuver after intubation, PEEP of ${n('vespa-peep')} and an inspired oxygen fraction below 1.0 — reduced atelectasis on chest CT compared with conventional settings. On the second CT, about 40 to 45 minutes after induction, any atelectasis was present in ${n('vespa-atelectasis')} (Salahuddin, Chest 2022). The bundle was tested whole, so the effect cannot be credited to PEEP or to any one part. It does not justify one pressure, PEEP, oxygen concentration or apnea duration for all patients. Position changes may help selected dependent lesions but also change access, clearance and registration.`,
        sources: ['vespa', 'ilocate', 'setser'],
        detail: {
          title: 'Reconfirm an augmented-fluoroscopy overlay',
          body: 'Toggle the contour off to review the underlying image, and check its source acquisition and respiratory state. Refresh it or reconfirm the lesion independently after repositioning, significant tool manipulation, a recruitment maneuver or unexplained discordance. A live tool position and a prior lesion segmentation are different sources of information.',
        },
      },
    ],
    worked: {
      scenario:
        'Motion degraded a CBCT spin, and the patient did not tolerate the planned breath hold.',
      reasoning:
        'Anesthesia restores appropriate support first. Review the cause and a safer acquisition strategy before another attempt; do not prolong an unsafe physiological state to finish imaging, and do not expect more exposure to remove duplicated edges.',
    },
    lab: 'registration',
    labTask:
      'Capture a target contour, change the anatomy, and decide what the stored overlay still represents.',
    takeaway: [
      'Address the cause before repeating.',
      'Anesthesia safety governs the breath hold.',
      'Repeat localization after tool exchange, needle deployment, recruitment, repositioning, bleeding or progressive atelectasis.',
    ],
    checkIds: ['change-1', 'prior-1'],
  },
  {
    id: 'staff-protection',
    title: 'Staff radiation protection',
    shortTitle: 'Staff protection',
    group: 'Radiation safety',
    stage: 'Mechanism',
    minutes: 12,
    objective: 'protect',
    outcome:
      'Select staff protection based on the irradiated patient, the C-arm geometry and effective barriers.',
    concept: 'The patient is the principal source of scatter',
    prerequisites: ['field', 'cbct-acquisition'],
    why: 'A staff member can be outside the primary beam and still receive scatter radiation during bedside fluoroscopy.',
    recall: {
      prompt: 'Why does electronic cropping not protect tissue outside the displayed region?',
      answer:
        'It does not restrict the physical beam. Radiation and scatter are determined by the acquisition, not by the displayed border.',
    },
    blocks: [
      {
        title: 'Time, distance and shielding',
        body: 'The irradiated patient is the principal source of scatter radiation. Reduce unnecessary exposure and bedside time, increase distance when the task allows, and use properly positioned shielding. Staff not needed at the bedside should stand behind an effective barrier during a CBCT spin while monitoring and patient access continue.',
        sources: ['wabip', 'icrp'],
      },
      {
        title: 'Geometry shapes occupational exposure',
        body: 'Scatter is not a uniform circle around the patient. The tube side, angulation, patient size, field size and barriers all shape it. In lateral projections, positions on the detector side often receive less than the beam-entrance (tube) side, but a CBCT spin changes directions throughout. No room or device category creates a universal unshielded safe zone.',
        sources: ['wabip', 'icrp'],
      },
      {
        title: 'Keep hands out of the primary beam',
        callout:
          'A lead apron, glove or shield does not justify placing a hand in the primary beam, and it can drive automatic exposure regulation up.',
        body: 'Use supported tool stabilization and shielding. Wear assigned dosimeters in the specified positions, and use eye, thyroid or other protection as the institutional program directs.',
        points: [
          'Verify barrier position for the current projection.',
          'Wear the assigned dosimeters consistently.',
          'Have the radiation safety officer assess workload and room shielding.',
          'Arrange pregnancy-related work changes through the local program.',
        ],
        sources: ['icrp', 'wabip', 'tg125'],
      },
      {
        title: 'Occupational dose limits',
        body: `Your dosimeter readings are held against occupational limits, and you will meet two sets. The ICRP is an international body and its limits are recommendations: for effective dose, ${n('icrp-effective-limit')}. The limit for the lens of the eye is the same figure, and the limit for the skin, hands and feet is ${n('icrp-skin-extremity-limit')} (ICRP Publications 103 and 118). The U.S. federal limits are ${n('us-effective-limit')} for whole-body effective dose, ${n('us-lens-limit')} for the lens and ${n('us-skin-extremity-limit')} for the skin or any extremity (10 CFR 20.1201). The widest gap is at the lens. States regulate X-ray equipment and can set their own figures, so your radiation safety officer holds the limits that bind your program. These limits apply to staff. No dose limit applies to the patient, whose exposure is justified and optimized case by case.`,
        sources: ['icrp'],
      },
    ],
    worked: {
      scenario:
        'A staff member steps farther from the patient for a CBCT spin but stays outside the available barrier.',
      reasoning:
        'Distance generally reduces exposure, but no universal distance establishes safety. Use the room’s verified barrier and position plan; the right position depends on the actual scatter field, workload and radiation survey.',
    },
    lab: 'safety',
    labTask:
      'Inspect staff, patient and barrier geometry. Explore distance while noting what the inverse-square ratio cannot establish.',
    takeaway: [
      'Protect against scatter as well as the primary beam.',
      'Use effective barriers and verified positions.',
      'A dosimeter reading is useful only when the dosimeter is worn as assigned.',
    ],
    checkIds: ['safety-1', 'field-1'],
  },
  {
    id: 'dose-reporting',
    title: 'Understanding fluoroscopy and CBCT dose metrics',
    shortTitle: 'Dose metrics',
    group: 'Radiation safety',
    stage: 'Mechanism',
    minutes: 11,
    objective: 'protect',
    outcome:
      'Distinguish dose indices, their units, and the information needed for whole-procedure review.',
    concept: 'Different dose quantities answer different questions',
    prerequisites: ['staff-protection', 'time', 'field'],
    why: 'Fluoroscopy time or a small number of CBCT spins can conceal substantial exposure from other modes.',
    recall: {
      prompt: 'Why is staff dose not a substitute for the patient’s procedural exposure?',
      answer:
        'Staff may leave or stand behind barriers during a spin while the patient remains in the beam. The exposure pathways and the quantities differ.',
    },
    blocks: [
      {
        title: 'Know the quantity before comparing the number',
        body: 'Cumulative reference air kerma (Kₐ,r, in mGy or Gy) is an equipment-reference index. Kerma–area product (KAP, also called DAP, in Gy·cm²) combines air kerma and field area. Peak skin dose is the highest absorbed skin dose and requires location-specific information. Effective dose (mSv) is a population-protection quantity, not a measured individual skin dose.',
        sources: ['wabip', 'aapm12', 'skin'],
      },
      {
        title: 'A smaller field and a higher local index can coexist',
        kind: 'after-commitment',
        body: 'Collimation can reduce KAP while automatic exposure regulation maintains or raises air kerma in the remaining field. Equal KAP does not imply equal peak skin dose or organ exposure. Fluoroscopy time ignores differences in output and may exclude CBCT and radiographic acquisitions.',
        sources: ['tg125', 'aapm12', 'skin'],
        detail: {
          title: 'Units and quantities',
          body: '1 Gy = 1,000 mGy. For area products, 1 Gy·cm² = 100 µGy·m². CTDIvol and DLP are CT output descriptors under defined conditions and are not directly interchangeable with C-arm KAP. Never compare values until the quantity, units and included acquisition modes are established.',
        },
      },
      {
        title: 'Record the whole procedure once',
        body: 'Record the available total KAP and reference air kerma with units, the fluoroscopy time, the number and protocols of DTS and CBCT acquisitions, and the reasons for repeats. Distinguish component subtotals from totals to avoid double counting, and include significant notifications, limitations and any dose-management follow-up.',
        sources: ['wabip', 'aapm12'],
      },
      {
        title: 'Respond to notifications through the dose-management program',
        body: `AAPM Medical Physics Practice Guideline 12.a (2022) gives two kinds of level, both in cumulative reference air kerma or skin dose. Notifications during the procedure come ${n('aapm-first-notification')}. Each one asks you to weigh what remains to be done against the dose already given; it is not a stop. The substantial radiation dose level is ${n('aapm-substantial-dose')}. Above it the dose is documented, medical physics reviews it, and the patient is followed for skin injury through the dose-management program. Neither level is a dose limit: they decide what is reviewed and who is followed. The guideline gives no kerma–area-product level. Your institution may set its own levels. Reference air kerma is not a diagnosis of skin injury.`,
        sources: ['aapm12', 'skin'],
      },
      {
        title: 'What published procedures have delivered',
        body: `One mobile CBCT series reported a total dose–area product of ${n('mobile-cbct-total-dap')}, range 9.10 to 113.08, of which the spins gave ${n('mobile-cbct-spin-dap')}: fluoroscopy, not the spins, gave most of the dose. The CONFIRM study of robotic bronchoscopy with mobile CBCT reported ${n('confirm-dap')}, with a median of two spins. In one single-centre learning curve on fixed systems, average fluoroscopy dose–area product fell ${n('verhoeven-fluoroscopy-dap')} and the average procedural total ${n('verhoeven-total-dap')} as low-dose protocols came in, the C-arm was replaced and the team gained experience. The study cannot separate the three. These are single-study figures, not targets. Compare your own record with your unit’s history.`,
        sources: ['mobile', 'confirm', 'verhoeven'],
      },
    ],
    worked: {
      scenario:
        'The field area is reduced while local air kerma rises modestly. The reported kerma–area product falls.',
      reasoning:
        'Both readouts can be accurate, because KAP depends on both air kerma and area. Interpret each quantity and review the whole procedure; the calculation does not reveal peak skin dose or justify ignoring an institutional notification.',
    },
    lab: 'dose',
    labTask:
      'Change beam area and air kerma independently. Convert the kerma–area product, and compare a component subtotal with the procedural total.',
    takeaway: [
      'State the quantity, units and included modes.',
      'KAP, reference air kerma and peak skin dose are not interchangeable.',
      'Use the dose-management program for review and follow-up.',
    ],
    checkIds: ['dose-1', 'time-1'],
  },
  {
    id: 'suite-cases',
    title: 'Integrated peripheral bronchoscopy cases',
    shortTitle: 'Integrated cases',
    group: 'Integrated cases',
    stage: 'Independent practice',
    minutes: 9,
    objective: 'verify',
    outcome: 'Apply the imaging and radiation-safety principles to new procedural decisions.',
    concept: 'Integrate the earlier decisions',
    prerequisites: [
      'two-dimensional',
      'dts-interpretation',
      'fixed-suite',
      'mobile-suite',
      'tool-confirmation',
      'changing-anatomy',
      'staff-protection',
      'dose-reporting',
    ],
    why: 'The skill that matters is recognizing which imaging or safety problem needs attention before the next procedural step.',
    recall: {
      prompt: 'What four questions organize your final image review?',
      answer:
        'Identify the lesion, identify the part of the biopsy tool that acquires tissue, assess their three-dimensional relationship, and establish the acquisition and respiratory state.',
    },
    blocks: [
      {
        title: 'Apply the same reasoning to new situations',
        body: 'This section adds nothing new. It combines the modalities and safety questions of the course: each problem in the suite arises at one component of image formation, and naming it guides the next step. The integrated cases are on the Integrated cases tab. Every one of them is open at any time; no section has to be finished first.',
        points: [
          'Name the imaging question before naming a device.',
          'Say where in image formation the problem arises.',
          'Choose the single best action from the available information.',
        ],
        sources: ['setser', 'wabip'],
      },
      {
        // Expert-session round, part 2 (A7): the full-case run-through on the geometry lab, the one
        // place the wedge is a learner control. Every angle is held in model-truth.test.ts.
        title: 'One nodule through the workflow',
        body: `The nodule is the one this course has used throughout: in the posterior left lung, with the heart in front of it. Planning on the CT gave the projection: LAO, far enough to clear the heart, about ${obliquityName(ANGLE_EXAMPLES.clearOblique.obliquity)} through the patient. Anesthesia has recruited the lung. In this room the docked robotic platform leaves the C-arm no more than ${ANGLE_EXAMPLES.runThroughOrbitLimit}° of LAO, so the setup has to supply the rest: a ${ANGLE_EXAMPLES.wedge.wedge}° wedge under the left side rolls the chest, and the projection through the patient is the C-arm obliquity less the wedge. Project, then nudge, then collimate and inspect, reading the anatomy over the nodule at each step.`,
        points: [
          'Position: the wedge under the nodule side.',
          'Project: rotate the C-arm toward LAO until only lung lies over the nodule.',
          'Optimize: collimate around the lesion, keeping the tool path and landmarks, and zoom the stored image.',
          'Nudge: a degree or two of beam tilt moves a rib across the nodule.',
        ],
        sources: ['setser', 'tg272'],
      },
    ],
    worked: {
      scenario: 'Before starting, organize your own approach without a model answer.',
      reasoning:
        'Name the imaging question, the likely limiting factor, the acquisition that can resolve it, and the conditions needed to acquire it safely.',
    },
    lab: 'geometry',
    labTask:
      'Run one nodule through the workflow: wedge the nodule side up, project it clear, collimate and inspect, then nudge the tilt and take the wedge out.',
    takeaway: [
      'Choose imaging for the unanswered question.',
      'Reconfirm the current anatomy and the biopsy tool.',
      'Protect the team, and record the dose indices that matter.',
    ],
    checkIds: ['capstone-1', 'capstone-transfer-1'],
  },
]
