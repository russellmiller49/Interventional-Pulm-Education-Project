import type { PracticeCase } from '@/features/procedure-course/course'

import type { LessonId } from '../course'

export const cases: PracticeCase<LessonId>[] = [
  {
    id: 'collapsed-left-lung',
    tab: 'Collapsed left lung',
    title: 'A left lung that went down six days ago',
    facts: [
      { label: 'Patient', value: '64 years, new squamous cell cancer' },
      { label: 'Breathlessness', value: 'At rest, for 6 days', alarm: true },
      { label: 'SpO₂', value: '91% on 4 L/min' },
      { label: 'CT', value: 'Mass in the left main bronchus, left lung collapsed' },
    ],
    stages: [
      {
        scene:
          'The lower lobe bronchi are full of fluid but open. The collapsed lung takes up contrast evenly.',
        prompt: 'Is it worth opening the left main bronchus?',
        options: [
          {
            text: 'No. A left main tumor fails too often',
            why: 'Left main disease lowers the odds a little. It does not outweigh open bronchi, a recent collapse and blood flow.',
          },
          {
            text: 'Yes. Air can reach lung that still works',
            why: 'All three signs are good: bronchi open beyond the tumor, collapse of days rather than months, and even enhancement.',
          },
          {
            text: 'Only if radiation has failed first',
            why: 'Radiation works over weeks and can swell the tumor at the start. This patient is breathless at rest today.',
          },
          {
            text: 'Yes, because a collapsed lung should always be opened',
            why: 'An old collapse, or bronchi filled with tumor to the periphery, gives nothing back. The answer depends on what lies beyond.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'In the operating room the rigid barrel is in the left main bronchus. The tumor is soft, bulky and oozes when touched. The patient needs 70% oxygen.',
        prompt: 'What do you do first?',
        options: [
          {
            text: 'Argon plasma to the surface, in short bursts',
            why: 'Coagulating before coring is sound, but not at 70% oxygen. Short bursts do not make a spark safe.',
          },
          {
            text: 'Nd:YAG laser at low power to shrink the tumor',
            why: 'Low power does not remove the fire risk. The oxygen has to come down first, and here it cannot.',
          },
          {
            text: 'Core with the barrel, then press on the base',
            why: 'Coring needs no limit on oxygen. The barrel removes the bulk in one pass and compresses the bed when it bleeds.',
          },
          {
            text: 'Contact cryotherapy, three cycles',
            why: 'It kills tissue over days and lets it swell first. The patient needs the airway now.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'The left lung inflates, and the saturation is 97% on 35% oxygen. The bronchus is 80% open and its wall holds. No cancer treatment has been given yet.',
        prompt: 'Do you leave a stent?',
        options: [
          {
            text: 'No. Clear both lungs and start cancer treatment',
            why: 'In a randomized trial a stent brought no gain at this point. The open bronchus is the chance to give treatment safely.',
          },
          {
            text: 'Yes, silicone, to keep the tumor from growing back',
            why: 'That helped only after first-line treatment had failed. Now it would add mucus, infection and a second procedure.',
          },
          {
            text: 'Yes, covered metal, because it goes in quickly',
            why: 'Easy to place is no reason to place one. The wall holds and the lumen is wide.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'The patient went home two days later and started chemotherapy with immunotherapy in the same week. The relief from debulking alone would have lasted a few months.',
    lesson: 'plan',
    referenceIds: ['giovacchini-2019', 'ost-success-2015', 'spoc-2020', 'ppip-malignant'],
  },
  {
    id: 'smooth-slit',
    tab: 'Smooth, narrow bronchus',
    title: 'Normal mucosa, almost no lumen',
    facts: [
      { label: 'Patient', value: '58 years, small cell lung cancer, untreated' },
      { label: 'CT', value: 'Subcarinal mass around the bronchus intermedius' },
      { label: 'SpO₂', value: '93% on 3 L/min' },
      { label: 'Speech', value: 'Short sentences' },
    ],
    stages: [
      {
        scene:
          'The flexible bronchoscope shows a slit under smooth, normal mucosa. Nothing grows into the lumen.',
        prompt: 'Which treatment can open this bronchus?',
        options: [
          {
            text: 'Laser to the medial wall',
            why: 'Only healthy wall lies in the beam. Behind it are the mass and the vessels.',
          },
          {
            text: 'Freeze and pull with the cryoprobe',
            why: 'It would tear off normal mucosa. There is no tumor in the lumen to remove.',
          },
          {
            text: 'Microdebrider along the narrowed segment',
            why: 'The window would draw in and cut normal wall. The mass lies outside it.',
          },
          {
            text: 'Dilation and a stent',
            why: 'Compression from outside has to be held open from inside. Every tool that removes tissue would remove the wall.',
          },
        ],
        answer: 3,
      },
      {
        scene: 'The patient is tired but stable. The oncologist can give the first cycle tomorrow.',
        prompt: 'What do you suggest?',
        options: [
          {
            text: 'Chemotherapy tomorrow, monitored bed, stent kit ready',
            why: 'Small cell cancer often shrinks within days. A stent placed now would soon be loose in a wide bronchus.',
          },
          {
            text: 'A stent tonight, then chemotherapy once the patient is stronger',
            why: 'It delays the treatment that works, and adds infection just when the white cells fall.',
          },
          {
            text: 'External radiation alone, starting next week',
            why: 'It takes weeks to work, and swelling at the start can close the slit.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'Overnight the patient tires. Breathing rate 36, on high-flow oxygen at 60%, the right lower lobe is collapsing.',
        prompt: 'The plan changes. How?',
        options: [
          {
            text: 'Hold to the plan. Chemotherapy starts in six hours',
            why: 'It needs days to work. This patient may not have hours.',
          },
          {
            text: 'Open it now: dilate and place a stent that can be removed',
            why: 'The tempo has changed, so the answer has. Plan the removal on the same day, for when the tumor has shrunk.',
          },
          {
            text: 'Bare metal stent, so that the lobes stay ventilated',
            why: 'Tumor and granulation grow through the mesh, and after a few weeks it is hard to take out. This stent should come out.',
          },
          {
            text: 'Intubate past the narrowing and wait for the chemotherapy to work',
            why: 'A tracheal tube does not reach beyond the bronchus intermedius, and pressure alone will not open a compressed bronchus.',
          },
        ],
        answer: 1,
      },
    ],
    outcome:
      'A silicone stent held the bronchus open. Chemotherapy began the next day, the mass shrank, and the stent came out at five weeks. The scan was the same on both days; the tempo decided.',
    lesson: 'obstruction',
    referenceIds: ['mudambi-2017', 'ppip-malignant', 'wabip-2024'],
  },
  {
    id: 'thin-web',
    tab: 'A thin web',
    title: 'Two years of “asthma”',
    facts: [
      { label: 'Patient', value: '36 years, never intubated' },
      { label: 'Treatment', value: 'Two inhalers, no effect' },
      { label: 'Loop', value: 'Flat in both directions', alarm: true },
      { label: 'Bronchoscopy', value: 'Ring 1.5 cm below the cords, 4 mm long, lumen 7 mm' },
    ],
    stages: [
      {
        scene:
          'The cartilage is sound and the airway beyond the ring is normal. The patient has had nosebleeds and crusts for a year.',
        prompt: 'What comes before you cut?',
        options: [
          {
            text: 'Nothing. A web can be cut today',
            why: 'Cutting an inflamed airway invites a new scar. An active disease has to be treated first.',
          },
          {
            text: 'A silicone stent to keep it open meanwhile',
            why: 'So close to the cords a stent provokes granulation tissue and may move into the larynx.',
          },
          {
            text: 'ANCA, urinalysis and a biopsy',
            why: 'Without intubation in the past, look for granulomatosis with polyangiitis. Nosebleeds and crusts point to it.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'All tests are negative. This is an idiopathic stenosis, and the patient chooses treatment through the bronchoscope.',
        prompt: 'How do you open it?',
        options: [
          {
            text: 'Burn the ring away all the way round, then dilate',
            why: 'A circular burn heals as a circular scar, usually longer and tighter than the first.',
          },
          {
            text: 'Cuts at 12, 3 and 9 o’clock, then a balloon in steps',
            why: 'The cuts let the ring open between bridges of healthy mucosa, and the back wall is spared.',
          },
          {
            text: 'The largest balloon that fits the trachea, inflated once',
            why: 'Going up in steps shows you the first tear. One large step finds it at full depth.',
          },
          {
            text: 'Cuts at 12, 4, 6 and 8 o’clock, then a balloon',
            why: 'At 6 o’clock there is no cartilage, only a thin muscle layer with the esophagus behind it.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'The lumen is 14 mm. A shallow tear, 1 cm long, runs along the left wall. No fat is visible, and the breath sounds are equal.',
        prompt: 'What now?',
        options: [
          {
            text: 'Stop at this size and watch for air under the skin',
            why: 'Shallow tears follow about half of all dilations and heal. You have the lumen you wanted.',
          },
          {
            text: 'Place a covered stent over the tear',
            why: 'It is not through the wall. A stent below the cords would cause more trouble than the tear.',
          },
          {
            text: 'Go one size up, since the scar is giving way',
            why: 'The scar has already given way. More pressure follows the tear outward.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'The patient ran up the stairs the next morning. They know that about 3 in 10 need another procedure within three years after dilation, and that resection lasts longest but carries more risk and a weaker voice.',
    lesson: 'balloon',
    referenceIds: ['ppip-benign', 'ppip-cautery', 'kim-2007', 'gelbard-2020'],
  },
  {
    id: 'stent-until-surgery',
    tab: 'A stent “until surgery”',
    title: 'Three centimeters of soft trachea',
    facts: [
      { label: 'Patient', value: '55 years, tracheostomy last year' },
      { label: 'Stenosis', value: '3 cm, A-shaped, cartilage lost' },
      { label: 'Lumen', value: '6 mm', alarm: true },
      { label: 'Heart and lungs', value: 'Fit for surgery' },
    ],
    stages: [
      {
        scene:
          'Another hospital offers a covered metal stent today, “to bridge the time until resection”.',
        prompt: 'What do you say?',
        options: [
          {
            text: 'Agree. A covered stent can always be taken out again',
            why: 'Removal is not always clean, and the ends injure healthy trachea that the surgeon needs for the join.',
          },
          {
            text: 'Agree, but for four weeks at most',
            why: 'No time limit makes it advisable. The FDA notice speaks against a metal stent as a bridge at all.',
          },
          {
            text: 'Agree, if it is a bare stent that keeps mucus moving',
            why: 'Granulation tissue grows through a bare stent and locks it into the wall. The notice covers both types.',
          },
          {
            text: 'Decline. Dilate gently if needed and call the surgeon',
            why: 'Dilation buys time without lengthening the damage. In a fit patient, resection is the treatment to discuss first.',
          },
        ],
        answer: 3,
      },
      {
        scene:
          'A month later the patient has a heart attack. The surgeon rules out resection for now, and the stenosis is back at 6 mm.',
        prompt: 'What is the better plan now?',
        options: [
          {
            text: 'Dilate every few weeks for as long as it helps',
            why: 'Most complex stenoses come back after dilation alone. Repeating it without a plan only wears the airway down.',
          },
          {
            text: 'Dilate and place a silicone stent',
            why: 'It holds the soft segment open and can be moved, exchanged and removed. Try without it after some months.',
          },
          {
            text: 'Laser the scar along its whole length',
            why: 'Heat over a long segment damages the cartilage that is left and makes the stenosis longer.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'The silicone stent is in place and the patient breathes freely.',
        prompt: 'What do they need before they go home?',
        options: [
          {
            text: 'Saline nebulizer, a stent card, and a number to call',
            why: 'Saline keeps mucus soft. The card tells anyone who may intubate that there is a stent, its size and its place.',
          },
          {
            text: 'Antibiotics for as long as the stent is in',
            why: 'They select resistant bacteria and do not prevent mucus from drying in the stent.',
          },
          {
            text: 'Nothing, unless symptoms return',
            why: 'Mucus can close a stent within hours. Patients who know the signs come in time.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'After ten months the stent came out as a trial. The segment held at 11 mm, and the surgeon now follows the patient with you.',
    lesson: 'stents',
    referenceIds: ['fda-2005', 'ppip-benign', 'ppip-silicone'],
  },
  {
    id: 'renal-metastasis',
    tab: 'Bleeding at first touch',
    title: 'A red polyp that bleeds when you touch it',
    facts: [
      { label: 'Patient', value: '67 years, renal cell cancer' },
      { label: 'Airway', value: 'Rigid barrel in the trachea, 100% oxygen' },
      { label: 'Lesion', value: 'Smooth red polyp, right main bronchus' },
      { label: 'SpO₂', value: '99%, then 86%', alarm: true },
    ],
    stages: [
      {
        scene: 'The forceps closed once. Blood wells up and runs toward the carina.',
        prompt: 'Your hands are on the barrel. What do they do?',
        options: [
          {
            text: 'Withdraw to the upper trachea to get a view',
            why: 'The view does not come back from a distance. You lose the place, and blood fills the left lung.',
          },
          {
            text: 'Take argon plasma and coat the surface',
            why: 'The oxygen is at 100% and the source is under blood. That is a fire waiting for a spark.',
          },
          {
            text: 'Advance to the polyp, press, and suction',
            why: 'The barrel is a compress, a suction channel and an airway in one. Holding the place is the first treatment.',
          },
          {
            text: 'Hand over to the anesthesiologist for a tracheal tube',
            why: 'You would give up the best tool in the room. A tube neither presses on the source nor clears clots.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'The bleeding slows under pressure and turns brisk each time you release. The table is tilted with the right side down.',
        prompt: 'What do you give into the airway?',
        options: [
          {
            text: 'Nebulized tranexamic acid through the circuit',
            why: 'It was tested in stable patients with light bleeding. It does not reach a bleeding polyp in time.',
          },
          {
            text: 'Iced saline, then epinephrine or tranexamic acid',
            why: 'This is the sequence of the randomized trial. Either drug stopped the bleeding in 83%, in patients less sick than this one.',
          },
          {
            text: 'Undiluted epinephrine, 1 mg, straight away',
            why: 'It is absorbed quickly through the airway and can cause arrhythmia. The trial used 0.2 mg, diluted.',
          },
        ],
        answer: 1,
      },
      {
        scene: 'It bleeds on. You can no longer see the carina, and the saturation is 81%.',
        prompt: 'What saves this patient?',
        options: [
          {
            text: 'Close the right side with a blocker and ventilate the left lung',
            why: 'You stop looking for the source and protect the lung that has to carry the patient. Embolization or surgery can follow.',
          },
          {
            text: 'Snare the polyp at its base without a view',
            why: 'A blind snare can take the wall with it, and the oxygen is still far above 40%.',
          },
          {
            text: 'Turn the patient onto the left side to clear the right main bronchus',
            why: 'Blood then runs into the good lung. The bleeding side stays down.',
          },
          {
            text: 'Give plasma and platelets, and wait for the clot',
            why: 'This patient drowns in minutes. Products take longer and do not clear an airway.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'With the right main bronchus blocked, the saturation returned to 95%. Embolization that evening stopped the bleeding, and two days later the polyp was removed with little blood loss. A vascular metastasis is a reason to embolize first.',
    lesson: 'bleeding',
    referenceIds: ['badovinac-2023', 'ppip-hemoptysis', 'wand-2018'],
  },
  {
    id: 'pop-and-smoke',
    tab: 'A pop and smoke',
    title: 'The oxygen was “just turned down”',
    facts: [
      { label: 'Airway', value: 'Tracheal tube 8.5' },
      { label: 'Tool', value: 'Cautery probe through a flexible bronchoscope' },
      { label: 'Dial', value: '60% to 30%, 20 seconds ago' },
      { label: 'Fresh gas', value: '2 L/min' },
    ],
    stages: [
      {
        scene: 'You press the pedal. There is a pop. Smoke rises from the tube.',
        prompt: 'What happens in the next five seconds?',
        options: [
          {
            text: 'Saline through the bronchoscope onto the flame',
            why: 'It comes later. While the tube burns and oxygen flows, water at the tip does not reach the fire.',
          },
          {
            text: 'Disconnect the circuit and leave the tube as the airway',
            why: 'The tube is the fuel. Leaving it in keeps a burning plastic pipe against the mucosa.',
          },
          {
            text: 'Tube and bronchoscope out, gases off, at the same time',
            why: 'It takes away fuel and oxygen together. Then burning pieces come out and saline goes in.',
          },
          {
            text: 'Oxygen to 100%, because the saturation will fall',
            why: 'It feeds the fire. The patient has reserve for the seconds this takes.',
          },
        ],
        answer: 2,
      },
      {
        scene: 'The fire is out. The patient is ventilated by mask, with a saturation of 93%.',
        prompt: 'What next?',
        options: [
          {
            text: 'Examine the tube for missing pieces and look into the airway',
            why: 'Pieces left behind go on injuring and can block a bronchus. The burn is often worse below than it looks above.',
          },
          {
            text: 'Wake the patient and observe on the ward',
            why: 'Swelling builds over hours. A patient who looks well now can lose the airway tonight.',
          },
          {
            text: 'Finish the cautery at 21% oxygen, since the cause is known',
            why: 'The airway is burned. Nothing that was planned today is worth another heat source.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'The team sits down together. The dial had been at 30% before the pedal was pressed.',
        prompt: 'What was missed?',
        options: [
          {
            text: 'The power was too high',
            why: 'Any spark is enough. Lower power makes a fire a little less likely, not safe.',
          },
          {
            text: 'Nobody waited for the oxygen in the circuit to fall',
            why: 'At 2 L/min it takes minutes for both readings to fall. The dial shows what you ordered, not what is in the tube.',
          },
          {
            text: 'The tracheal tube was too large',
            why: 'A large tube leaves room to ventilate and to vent smoke. Its size did not start the fire.',
          },
          {
            text: 'The dial should have been at 21%',
            why: 'Even then the gas in the circuit would have been near 60% after 20 seconds. What was missing is the wait.',
          },
        ],
        answer: 1,
      },
    ],
    outcome:
      'The burn was shallow and healed without a stenosis. The team now reads both oxygen values aloud before every activation, and either person can say stop.',
    lesson: 'fire',
    referenceIds: ['asa-fire-2013', 'remz-2013', 'ppip-laser'],
  },
  {
    id: 'cough-with-swallowing',
    tab: 'Cough with every swallow',
    title: 'Pneumonia after pneumonia',
    facts: [
      { label: 'Patient', value: '61 years, esophageal cancer after radiation' },
      { label: 'Symptom', value: 'Coughs with every sip', alarm: true },
      { label: 'History', value: 'Third pneumonia in two months' },
      { label: 'Airway', value: 'Left main bronchus narrowed to one third' },
    ],
    stages: [
      {
        scene:
          'You suspect a fistula between the esophagus and the airway. Bronchoscopy is planned for the afternoon.',
        prompt: 'What do you order now?',
        options: [
          {
            text: 'Nasogastric tube and feeding through it',
            why: 'The tube can press on the fistula and widen it. Food in the stomach comes back up into the airway.',
          },
          {
            text: 'Nothing by mouth, head up, antibiotics',
            why: 'It stops more soiling at once. Nutrition goes past the fistula later, by gastrostomy or jejunostomy.',
          },
          {
            text: 'A contrast swallow now, lying flat',
            why: 'The contrast runs into lungs that are already infected. The bronchoscopy this afternoon answers the question with less risk.',
          },
        ],
        answer: 1,
      },
      {
        scene:
          'There is an 8 mm hole in the back wall just above the carina. The left main bronchus is pressed flat from behind. The gastroenterologist has an esophageal stent ready.',
        prompt: 'In what order do you treat?',
        options: [
          {
            text: 'Esophageal stent alone, and see whether the cough stops',
            why: 'In a wide airway that is a good start. Here the expanding stent would push the bronchus shut.',
          },
          {
            text: 'Esophageal stent first, then look into the airway',
            why: 'The airway can close while the stent opens. You would be placing the second stent in an arrest.',
          },
          {
            text: 'Surgical repair, because stents only palliate',
            why: 'Palliation is the goal here. Irradiated tissue, cancer and recurrent pneumonia speak against repair.',
          },
          {
            text: 'Airway stent first, then the esophageal stent',
            why: 'The airway stent keeps the bronchus open while the esophageal stent expands behind it.',
          },
        ],
        answer: 3,
      },
      {
        scene: 'You choose a covered Y-stent. The hole measures 8 mm from edge to edge.',
        prompt: 'How far should the cover reach?',
        options: [
          {
            text: 'At least 2 cm beyond the hole at each end',
            why: 'Two round stents touch over a small area, and the edges of a malignant fistula move. Generous cover keeps the seal.',
          },
          {
            text: 'To the edges of the hole',
            why: 'Any movement would uncover it, and the end of the stent would sit on the weakest tissue.',
          },
          {
            text: 'Over the whole trachea, to be safe',
            why: 'Every extra centimeter holds mucus and stops clearance. Cover the fistula, not the airway.',
          },
        ],
        answer: 0,
      },
    ],
    outcome:
      'The patient could swallow their saliva that evening and took soup two days later. The stents do not close the hole. They seal it, and any new cough with drinking means that both must be checked.',
    lesson: 'stents',
    referenceIds: ['ppip-fistula', 'herth-2010'],
  },
  {
    id: 'hemoptysis-at-three',
    tab: 'Hemoptysis at 3 a.m.',
    title: 'Three hundred milliliters in an hour',
    facts: [
      { label: 'Patient', value: '44 years, bronchiectasis, left lower lobe' },
      { label: 'Blood', value: '300 mL in one hour', alarm: true },
      { label: 'SpO₂', value: '92% on 4 L/min' },
      { label: 'Cough', value: 'Strong, clears the airway' },
    ],
    stages: [
      {
        scene: 'The patient sits up, frightened, and coughs into a basin.',
        prompt: 'What is the first step?',
        options: [
          {
            text: 'Intubate now, before it gets worse',
            why: 'A strong cough clears blood better than any tube. Anesthesia takes it away at the worst moment.',
          },
          {
            text: 'Send the patient to the scanner',
            why: 'CT angiography comes soon, once the patient can lie flat with someone beside them. Position and help come first.',
          },
          {
            text: 'Left side down, call the team, large tube and blocker at the bedside',
            why: 'Gravity protects the right lung within seconds, and everything is ready if the cough fails.',
          },
          {
            text: 'Tranexamic acid by nebulizer, then a bed on the ward',
            why: 'The trial left out patients who bled this much. This is an intensive care patient.',
          },
        ],
        answer: 2,
      },
      {
        scene:
          'Half an hour later the cough grows weak. Saturation 82%, and blood wells up faster than it is cleared.',
        prompt: 'Now you intubate. How?',
        options: [
          {
            text: 'Tube 8.5 or larger, and on into the right main bronchus if blood hides everything',
            why: 'It takes a therapeutic bronchoscope. In the right main bronchus the cuff keeps blood out of the good lung, though it may cover the upper lobe. Draw it back once a blocker can go into the left side.',
          },
          {
            text: 'Double-lumen tube, to separate the lungs from the start',
            why: 'It is hard to place through blood, and its narrow channels clot and take only a thin bronchoscope.',
          },
          {
            text: 'Tube 7.0, because the larynx is hard to see',
            why: 'It goes in more easily, but no useful bronchoscope or blocker fits through it.',
          },
        ],
        answer: 0,
      },
      {
        scene:
          'The tube is back in the trachea. A balloon, placed under vision in the left main bronchus, has stopped the flow. The patient is stable, with a saturation of 96%.',
        prompt: 'What finishes the job?',
        options: [
          {
            text: 'Leave the balloon inflated for two days, then extubate and watch',
            why: 'Mucosa dies under a balloon that is never let down, and the artery is still open.',
          },
          {
            text: 'CT angiography and embolization of the bronchial arteries',
            why: 'It stops the bleeding early in more than 90%. Until then, let the balloon down under vision every few hours.',
          },
          {
            text: 'Emergency lobectomy tonight',
            why: 'Emergency surgery has a high mortality. It is the answer when embolization fails or cannot be done.',
          },
        ],
        answer: 1,
      },
    ],
    outcome:
      'Two bronchial arteries to the left lower lobe were embolized at 7 a.m. The patient knows that bleeding returns in 10 to 20% within a year, and has a plan for when it does.',
    lesson: 'bleeding',
    referenceIds: ['ppip-hemoptysis', 'wand-2018'],
  },
]
