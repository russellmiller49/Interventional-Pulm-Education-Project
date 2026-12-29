import type { AssessmentQuestion } from '@/features/procedure-course/course'

import type { LessonId } from '../course'

export const questions: AssessmentQuestion<LessonId>[] = [
  {
    id: 'half-diameter',
    lesson: 'obstruction',
    prompt:
      'A trachea 18 mm wide has narrowed to 9 mm over a short segment. With smooth flow, how does the resistance of that segment change?',
    options: [
      {
        text: 'It doubles',
        why: 'That follows the diameter alone. Resistance depends on its fourth power.',
      },
      {
        text: 'It rises 4-fold',
        why: 'That is what happens to the area: one quarter is left. Resistance rises much more.',
      },
      {
        text: 'It rises 8-fold',
        why: 'That would be the third power. In smooth flow it is the fourth.',
      },
      {
        text: 'It rises 16-fold',
        why: 'Half the diameter to the fourth power is one sixteenth. Turbulence in a tight stenosis adds even more.',
      },
    ],
    answer: 3,
    referenceIds: ['brouns-2007', 'mudambi-2017'],
  },
  {
    id: 'normal-loop',
    lesson: 'obstruction',
    prompt:
      'CT shows a mass in the trachea with a lumen of 11 mm. The flow-volume loop is normal. How do you read this?',
    options: [
      {
        text: 'The loop changes late, so the mass still needs bronchoscopy',
        why: 'The curve flattens only at a lumen of about 8 to 10 mm. A tumor can grow for months under a normal loop.',
      },
      {
        text: 'The mass is mucus, since a tumor of this size would flatten the loop',
        why: 'Mucus is possible, but the loop cannot tell. Repeat the CT after coughing, or look.',
      },
      {
        text: 'The narrowing is dynamic and closes only when lying flat',
        why: 'A mass on CT is a fixed lesion. Dynamic collapse flattens the expiratory limb.',
      },
      {
        text: 'The test should be repeated after a bronchodilator',
        why: 'A bronchodilator acts on small airways. It says nothing about the trachea.',
      },
    ],
    answer: 0,
    referenceIds: ['itip'],
  },
  {
    id: 'old-collapse',
    lesson: 'plan',
    prompt:
      'A lung has been collapsed for four months. Tumor fills every lobar bronchus, and contrast does not reach the lung. The patient’s breathing has not changed for weeks. What do you advise?',
    options: [
      {
        text: 'Core the main bronchus, because it can be opened in 93%',
        why: 'That figure is about the lumen, not about breathing. Air would reach no working lung.',
      },
      {
        text: 'Place a long stent through the main bronchus into the lower lobe',
        why: 'It ends in tumor. There is no open bronchus beyond it to ventilate.',
      },
      {
        text: 'Leave it closed, unless infection or bleeding gives a reason',
        why: 'No open bronchi, an old collapse and no blood flow: opening it would only add dead space.',
      },
      {
        text: 'Start with a balloon to test whether the lung expands',
        why: 'The CT has already answered. Dilation adds a risk of bleeding and shows nothing new.',
      },
    ],
    answer: 2,
    referenceIds: ['giovacchini-2019', 'ppip-malignant'],
  },
  {
    id: 'relaxant-stage',
    lesson: 'plan',
    prompt:
      'A tumor leaves 5 mm of the mid trachea. The patient sits upright, breathing on their own. When does a muscle relaxant help?',
    options: [
      {
        text: 'At induction, to make the larynx easy to see',
        why: 'If the airway closes then, nobody can ventilate. Keep the patient breathing until it is secure.',
      },
      {
        text: 'Once the rigid barrel is in and ventilates',
        why: 'In a randomized trial of airway stenting, 10% desaturated with a relaxant and controlled ventilation, against 75% breathing on their own. With a critical trachea, wait until the barrel holds the airway.',
      },
      {
        text: 'Never in central airway obstruction',
        why: 'The rule is about timing. With a secure airway a still patient is safer.',
      },
      {
        text: 'Only when a jet ventilator is used',
        why: 'The benefit does not depend on the ventilator. It depends on a barrel that holds the airway open.',
      },
    ],
    answer: 1,
    referenceIds: ['okamoto-2020', 'ppip-malignant'],
  },
  {
    id: 'oxygen-check',
    lesson: 'fire',
    prompt:
      'You want to use argon plasma through a tracheal tube. The oxygen was turned from 60% to 30%. What tells you that you may start?',
    options: [
      {
        text: 'The pulse oximeter has stayed above 90% since the change',
        why: 'It shows that the patient tolerates less oxygen, not that the gas in the tube has changed.',
      },
      {
        text: 'The dial has been at 30% for 30 seconds',
        why: 'On the bench, with the dial at 21%, the expired oxygen took 104 seconds to fall below 30% at 5 L/min, and more than four minutes at 2 L/min.',
      },
      {
        text: 'The inspired oxygen reads 38%',
        why: 'That is half of the check. At high fresh gas flow the expired value falls last, and it passes your spark too.',
      },
      {
        text: 'Inspired and expired oxygen both read 40% or less',
        why: 'Gas flows past the tip in both directions. Measure both, in every pause, before every activation.',
      },
    ],
    answer: 3,
    referenceIds: ['remz-2013', 'ppip-laser', 'asa-fire-2013'],
  },
  {
    id: 'rigid-fire',
    lesson: 'fire',
    prompt:
      'You are working through a rigid barrel in the trachea. A laser fiber and a suction catheter catch fire. Foot off, gases off. What do you pull out at the same moment?',
    options: [
      {
        text: 'The burning fiber and catheter; the barrel stays',
        why: 'Take out what burns. The metal barrel does not, and it is the only airway the patient has.',
      },
      {
        text: 'Everything, the barrel included, as with a tracheal tube',
        why: 'A tracheal tube is fuel, a metal barrel is not. Without it a swollen airway may not open again.',
      },
      {
        text: 'Nothing, until the airway is flooded with saline',
        why: 'Fuel goes first. Saline follows as soon as the burning pieces are out.',
      },
      {
        text: 'The telescope only, to see where the flame is',
        why: 'The telescope gives you the view. The fiber and the catheter are what burns.',
      },
    ],
    answer: 0,
    referenceIds: ['asa-fire-2013', 'ppip-laser'],
  },
  {
    id: 'microdebrider',
    lesson: 'mechanical',
    prompt: 'The microdebrider runs at 6,000 rpm and removes almost nothing. What do you change?',
    options: [
      {
        text: 'Raise the speed further, to 10,000 rpm',
        why: 'The faster the window opens and closes, the less tissue enters it.',
      },
      {
        text: 'Lower the oxygen below 40% and try again',
        why: 'The blade makes no spark. Oxygen has nothing to do with cutting.',
      },
      {
        text: 'Slow it to 1,000 to 2,000 rpm and check the suction',
        why: 'Suction has to draw tissue into the window before the blade comes around.',
      },
      {
        text: 'Press the window firmly against the airway wall',
        why: 'It would cut what lies there: mucosa, then cartilage or the back wall.',
      },
    ],
    answer: 2,
    referenceIds: ['ipm2', 'lunn-2005'],
  },
  {
    id: 'high-oxygen-tool',
    lesson: 'mechanical',
    prompt:
      'A large tumor fills the right main bronchus. The saturation falls below 88% whenever the oxygen goes under 60%. Which tool can you use now?',
    options: [
      {
        text: 'Argon plasma at 20 W, in bursts of less than a second',
        why: 'Low power and short bursts still make a spark, and at 60% oxygen that is enough.',
      },
      {
        text: 'The rigid barrel, then the cryoprobe for the rest',
        why: 'Neither can start a fire, so the oxygen can stay where the patient needs it.',
      },
      {
        text: 'An electrocautery snare around the largest lobe',
        why: 'A snare cuts with current. It follows the same rule as every other source of heat.',
      },
      {
        text: 'Nd:YAG laser through a flexible bronchoscope',
        why: 'The fiber, the bronchoscope and charred tissue all burn at this oxygen concentration.',
      },
    ],
    answer: 1,
    referenceIds: ['ppip-malignant', 'ppip-cryo', 'ppip-laser'],
  },
  {
    id: 'cautery-five-seconds',
    lesson: 'heat',
    prompt:
      'A contact cautery probe at 30 W rests on one spot of normal bronchial wall for 5 seconds. What have you done?',
    options: [
      {
        text: 'Whitened the mucosa; it heals without a trace',
        why: 'That describes about 1 second, with necrosis 0.2 mm deep.',
      },
      {
        text: 'Coagulated 10 mm deep, as a laser would',
        why: 'Contact cautery acts from the surface down. Depths like that belong to scattered Nd:YAG light.',
      },
      {
        text: 'Dried the surface, so that no more heat could go deeper',
        why: 'Drying protects with argon plasma, where the arc jumps away. A probe goes on heating what it touches.',
      },
      {
        text: 'Killed about 2 mm of tissue and damaged cartilage',
        why: 'Measured necrosis was 1.9 mm. Cartilage that dies here can collapse or scar weeks later.',
      },
    ],
    answer: 3,
    referenceIds: ['van-boxem-2000'],
  },
  {
    id: 'pale-tumor-laser',
    lesson: 'heat',
    prompt:
      'You coagulate a pale tumor with an Nd:YAG laser. After three pulses on one spot the surface has hardly changed. What do you do?',
    options: [
      {
        text: 'Move on. The damage lies below what you can see',
        why: 'In pale tissue the light scatters 5 to 15 mm deep. Heat builds under a quiet surface until steam bursts it.',
      },
      {
        text: 'Raise the power until the surface turns white',
        why: 'You would be steering by the one sign that does not show the depth.',
      },
      {
        text: 'Bring the fiber into contact with the tumor',
        why: 'Contact chars the tip, and with a gas-cooled fiber it can push gas into a vessel.',
      },
      {
        text: 'Turn the beam toward the base, at right angles to the wall',
        why: 'The light does not stop at the base. Cartilage and vessels lie within its reach.',
      },
    ],
    answer: 0,
    referenceIds: ['ppip-laser', 'mudambi-2017'],
  },
  {
    id: 'after-contact-cryo',
    lesson: 'cold',
    prompt:
      'You have treated residual tumor in the left main bronchus with three freeze-thaw cycles. The lumen is open. What must be arranged before the patient goes home?',
    options: [
      {
        text: 'Nothing. The lumen is open',
        why: 'It is open today. The dead tissue swells and comes loose over the next days.',
      },
      {
        text: 'A silicone stent, to press the dead tissue to the wall',
        why: 'The lumen is open and the wall holds. A stent would trap the slough.',
      },
      {
        text: 'A date to clear dead tissue, sooner if breathless',
        why: 'Sources place the clean-out between a few days and two weeks. New breathlessness brings it forward.',
      },
      {
        text: 'Home oxygen, kept below 40%',
        why: 'The oxygen limit belongs to heat. Cold leaves no risk of fire.',
      },
    ],
    answer: 2,
    referenceIds: ['ppip-cryo', 'ipm3-cryo'],
  },
  {
    id: 'shallow-tear',
    lesson: 'balloon',
    prompt:
      'After dilation of a benign stenosis you see a shallow tear. No fat is visible, and the patient is stable. What follows?',
    options: [
      {
        text: 'A covered stent across the tear',
        why: 'That is for a hole through the wall that cannot wait or be repaired. Shallow tears heal.',
      },
      {
        text: 'No larger balloon today, and a watch for air leak',
        why: 'About half of dilations leave a tear, nearly all shallow. In one series those airways stayed open longer.',
      },
      {
        text: 'One more inflation at the same size to smooth the edges',
        why: 'The tear is now the weakest point, and pressure opens it further.',
      },
      {
        text: 'Surgical exploration the same day',
        why: 'Surgery is for a tear through the whole wall with a leak or infection. Nothing here suggests that.',
      },
    ],
    answer: 1,
    referenceIds: ['kim-2007', 'ppip-balloon'],
  },
  {
    id: 'loose-stent',
    lesson: 'stents',
    prompt:
      'A tumor presses on the left main bronchus. The healthy bronchus beyond it is 13 mm wide, and the narrowed part is 25 mm long. Which straight stent fits best?',
    options: [
      {
        text: '9 mm wide, 40 mm long',
        why: 'At 70% of the airway it is loose. In one series of silicone stents, 15% migrated below 80%.',
      },
      {
        text: '12 mm wide, 25 mm long',
        why: 'The width is good. But both ends would sit on the tumor, which grows over them.',
      },
      {
        text: '16 mm wide, 40 mm long',
        why: 'It is 3 mm wider than the bronchus. It cannot open fully, so it folds and presses on the wall.',
      },
      {
        text: '12 mm wide, 40 mm long',
        why: 'It fills the healthy bronchus without stretching it, and reaches more than 5 mm past the lesion at each end.',
      },
    ],
    answer: 3,
    referenceIds: ['ppip-silicone', 'ipm3-stents'],
  },
  {
    id: 'pdt-timing',
    lesson: 'delayed',
    prompt:
      'A patient received porfimer on Monday and light on Wednesday. On Friday they are more breathless than before. What is the most likely reason?',
    options: [
      {
        text: 'The tumor did not respond and is growing',
        why: 'Tumor does not grow this much in two days. The treatment did what it does.',
      },
      {
        text: 'Dead tumor fills the airway and has to be cleared',
        why: 'Slough peaks 2 to 3 days after the light. That is why this bronchoscopy is booked in advance.',
      },
      {
        text: 'The drug has injured the healthy lung',
        why: 'The drug does nothing without light, and the light reached only the treated segment.',
      },
      {
        text: 'Fluid given with the infusion has overloaded the heart',
        why: 'The drug is a small injection. Four days later it explains nothing.',
      },
    ],
    answer: 1,
    referenceIds: ['ppip-pdt'],
  },
  {
    id: 'good-lung-first',
    lesson: 'bleeding',
    prompt:
      'During a biopsy in the left upper lobe, blood fills the view. The patient has a tracheal tube and lies on the back. Which move protects them fastest?',
    options: [
      {
        text: 'Turn them left side down, scope and suction in place',
        why: 'It takes seconds and needs no equipment. Gravity keeps blood out of the right lung while you isolate the left.',
      },
      {
        text: 'Pull the bronchoscope out, clean the lens and go back in',
        why: 'You lose the place and the suction. Clean the lens by flushing it against the wall.',
      },
      {
        text: 'Turn them right side down, to drain the left lung',
        why: 'The blood drains into the right lung, the one that has to keep the patient alive.',
      },
      {
        text: 'Call for a chest radiograph to find the source',
        why: 'You already know the side. The image takes minutes and changes nothing you do now.',
      },
    ],
    answer: 0,
    referenceIds: ['ppip-hemoptysis'],
  },
  {
    id: 'falling-carbon-dioxide',
    lesson: 'aftercare',
    prompt:
      'During argon plasma treatment, end-tidal carbon dioxide drops from 38 to 14 mmHg. Blood pressure falls and the ST segments rise. Airway pressure has not changed. What do you do first?',
    options: [
      {
        text: 'Give atropine and finish the last spot',
        why: 'It treats a number on the monitor, while gas goes on entering the vessel.',
      },
      {
        text: 'Decompress the left chest',
        why: 'A tension pneumothorax raises airway pressure. Here it has not changed.',
      },
      {
        text: 'Stop gas and current, give 100% oxygen, call for help',
        why: 'This is a gas embolism until proven otherwise. No more gas in, oxygen to shrink the bubbles, then support the circulation.',
      },
      {
        text: 'Raise the argon flow to blow the blood off the surface',
        why: 'Gas flow is the cause. More flow has been linked to more embolism.',
      },
    ],
    answer: 2,
    referenceIds: ['reddy-2008', 'ppip-cautery'],
  },
]
