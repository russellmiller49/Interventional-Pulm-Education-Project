import type { SceneLabel } from '../neck/sceneLabel'
import { type Keyframe, type Pose, withPose } from '../neck/pose'
import { interspaceY } from '../neck/space'

export interface EmergencyStage {
  /** What the learner sees now. */
  now: string
  spo2: number
  co2: 'none' | 'trace' | 'good'
  options: { text: string; why: string }[]
  answer: number
  /** Line added to the record of what was done. */
  done: string
  keys: Keyframe[]
  labels?: SceneLabel[]
}

export interface Emergency {
  id: string
  tab: string
  title: string
  pose: Pose
  stages: EmergencyStage[]
  end: { text: string; spo2: number; co2: 'none' | 'trace' | 'good' }
  after: string[]
}

export const emergencies: Emergency[] = [
  {
    id: 'blocked',
    tab: 'Cannot breathe',
    title: 'Day 12, breathing through a filter on the tube',
    pose: withPose({
      ett: 0,
      scopeOut: 0,
      hold: 5.9,
      tubeOn: 0.42,
      tube: 83,
      tubeCuff: 1,
      loaderOn: 0,
      plug: 1,
      inner: 0.02,
    }),
    stages: [
      {
        now: 'You are called to a patient who is sweating and using every accessory muscle. No breath sounds, and no CO₂ on the capnograph you attach. The bed sign says the upper airway is patent.',
        spo2: 84,
        co2: 'none',
        options: [
          {
            text: 'Connect a bag to the tube and squeeze hard to see whether the chest moves',
            why: 'If the tube has slipped out of the trachea, that breath goes into the neck. Prove the tube is open before you push gas through it.',
          },
          {
            text: 'Put high-flow oxygen on the face and another source over the tube',
            why: 'You do not know yet which route is open, so use both. Someone else brings the airway trolley while you do it.',
          },
          {
            text: 'Take the tube out',
            why: 'You may have to within a minute, but two faster steps often solve it and keep the airway.',
          },
        ],
        answer: 1,
        done: 'Oxygen to face and tube',
        keys: [],
      },
      {
        now: 'Oxygen is on both. The chest still hardly moves.',
        spo2: 83,
        co2: 'none',
        options: [
          {
            text: 'Take off the filter and pull out the inner cannula',
            why: 'Anything attached to the tube, and the inner cannula inside it, are the commonest places for a plug and come off in seconds.',
          },
          {
            text: 'Deflate the cuff',
            why: 'That is two steps away. It gives up the seal before you know whether the tube is blocked.',
          },
          {
            text: 'Instill saline to loosen secretions',
            why: 'Saline does not dissolve a dried plug and it takes time the patient does not have.',
          },
        ],
        answer: 0,
        done: 'Filter off, inner cannula out',
        keys: [{ at: 1, pose: { inner: 1 } }],
      },
      {
        now: 'The inner cannula is clean. Still no CO₂ from the tube.',
        spo2: 80,
        co2: 'none',
        options: [
          {
            text: 'Pass a suction catheter down the tube',
            why: 'A soft catheter that runs well past the tip shows that the tube is open and lies in the trachea. One that stops shows that it is blocked or displaced.',
          },
          {
            text: 'Put in a new inner cannula and reconnect the bag',
            why: 'The old one was clear, so a new one changes nothing. You still do not know whether the tube is open.',
          },
          {
            text: 'Pass a bougie and change the tube over it',
            why: 'A stiff bougie can make a false passage if the tube is displaced.',
          },
        ],
        answer: 0,
        done: 'Suction catheter passed: it stops',
        keys: [
          { at: 0.02, pose: { catheterOn: 1, catheter: -20 } },
          { at: 0.6, pose: { catheter: 67 } },
          { at: 0.7, pose: { catheter: 60 } },
          { at: 0.85, pose: { catheter: 67 } },
          { at: 1, pose: { catheter: 67 } },
        ],
        labels: [{ text: 'Catheter stops here', at: [0, -48, 2], dx: 30, dy: 74, tone: 'danger' }],
      },
      {
        now: 'The catheter stops before the tip.',
        spo2: 77,
        co2: 'none',
        options: [
          {
            text: 'Suction harder through the same catheter',
            why: 'The plug is dry and stuck. Each pass costs oxygen.',
          },
          {
            text: 'Deflate the cuff',
            why: 'With the cuff down the patient can breathe around the blocked tube through the mouth. Look, listen and feel at the mouth straight afterward.',
          },
          {
            text: 'Inflate the cuff further in case it is a leak',
            why: 'A leak gives you CO₂ and low pressure. This is an obstruction, and the cuff is closing the only way around it.',
          },
        ],
        answer: 1,
        done: 'Cuff deflated',
        keys: [
          { at: 0.4, pose: { catheter: -30 } },
          { at: 0.42, pose: { catheterOn: 0 } },
          { at: 1, pose: { tubeCuff: 0 } },
        ],
      },
      {
        now: 'A little air moves at the mouth, but the patient is tiring and turning blue.',
        spo2: 72,
        co2: 'trace',
        options: [
          {
            text: 'Leave the tube until the airway team arrives',
            why: 'A blocked tube is not an airway. It is an obstruction in the middle of the trachea.',
          },
          {
            text: 'Take the tube out',
            why: 'It does nothing except block the trachea. The upper airway is patent, and at day 12 the tract gives a second way in.',
          },
          {
            text: 'Give a relaxant and bag through the tube',
            why: 'That stops the small amount of breathing that is keeping the patient alive.',
          },
        ],
        answer: 1,
        done: 'Tube removed',
        keys: [
          { at: 0.85, pose: { tube: -40 } },
          { at: 0.88, pose: { tubeOn: 0, plug: 0 } },
          { at: 1, pose: { hold: 4.6 } },
        ],
      },
      {
        now: 'The tube is out with a brown plug in its tip. The patient takes shallow breaths.',
        spo2: 74,
        co2: 'trace',
        options: [
          {
            text: 'Cover the stoma and ventilate by mask over the mouth and nose',
            why: 'With the stoma covered, the breath goes down the trachea instead of out of the neck. If this fails, turn it around: close the mouth and nose and ventilate through the stoma with a small mask.',
          },
          {
            text: 'Push in a new tube of the same size at once',
            why: 'You can try it in a mature tract once the patient is oxygenated. At 74% a failed attempt may be the last one.',
          },
          {
            text: 'Mask over the mouth, stoma left open to see secretions',
            why: 'The breath takes the easy way out through the stoma.',
          },
        ],
        answer: 0,
        done: 'Stoma covered, mask ventilation',
        keys: [
          { at: 0.02, pose: { fingerOn: 1, finger: -26 } },
          { at: 0.5, pose: { finger: 13, hold: 4.4 } },
        ],
      },
    ],
    end: {
      text: 'The chest rises, CO₂ is back and the saturation climbs. Now there is time to intubate from above or place a new tube through the stoma over a bronchoscope.',
      spo2: 96,
      co2: 'good',
    },
    after: [
      'Dried secretions mean dry gas. Fix the humidification before the next tube.',
      'If the bed sign says laryngectomy, the mouth leads nowhere. All oxygen goes to the stoma.',
    ],
  },
  {
    id: 'bleeding',
    tab: 'Bright bleeding',
    title: 'Day 16, low stoma',
    pose: withPose({
      level: interspaceY(4),
      ett: 0,
      ettTip: 60,
      scopeOut: 0,
      hold: 5.9,
      tubeOn: 1,
      tube: 83,
      tubeCuff: 0.82,
      loaderOn: 0,
      blood: 0.8,
    }),
    stages: [
      {
        now: 'An hour ago a cupful of bright blood came from the tube and stopped by itself. Now bright blood is pouring out through and around it.',
        spo2: 88,
        co2: 'good',
        options: [
          {
            text: 'Take the tube out to find the bleeding point',
            why: 'The cuff is the only thing you have against the artery, and the airway fills the moment it goes.',
          },
          {
            text: 'Overinflate the cuff',
            why: 'The artery lies on the front wall, right at the cuff. In a review of 148 cases overinflation alone controlled the bleeding in 7 of 10. If it slows, leave it exactly as it is.',
          },
          {
            text: 'Pack gauze firmly around the flange',
            why: 'The blood you see at the skin comes from inside the trachea. Packing hides it.',
          },
          {
            text: 'Suction, then do a bronchoscopy to find the source',
            why: 'The picture will be red. In that review bronchoscopy found the fistula in about 3 of 10.',
          },
        ],
        answer: 1,
        done: 'Cuff overinflated',
        keys: [{ at: 1, pose: { tubeCuff: 1.35, blood: 0.6 } }],
        labels: [
          { text: 'Innominate artery', at: [0, -59, 18], dx: 90, dy: -40, tone: 'danger' },
          { text: 'Cuff against the front wall', at: [0, -52, -6], dx: 20, dy: 74, tone: 'target' },
        ],
      },
      {
        now: 'It slowed for a minute. Now it is pouring again. A colleague is ready at the head with a laryngoscope.',
        spo2: 85,
        co2: 'trace',
        options: [
          {
            text: 'Give blood and wait for the operating room to call',
            why: 'Order the blood, but nobody survives this rate of loss without compression.',
          },
          {
            text: 'Deflate the cuff and place it higher',
            why: 'The cuff is the only pressure on the hole. Deflated, it lets blood flood the airway, and higher up it presses on nothing.',
          },
          {
            text: 'Oral tube down past the stoma as the tracheostomy tube comes out, then a finger through the stoma, pressing the artery forward against the sternum',
            why: 'The oral cuff below the hole protects the lungs. The finger slides down in front of the trachea and compresses the artery against bone.',
          },
        ],
        answer: 2,
        done: 'Oral tube below the stoma, finger on the artery',
        keys: [
          { at: 0.02, pose: { ett: 1, ettTip: 60, ettCuff: 0 } },
          { at: 0.35, pose: { tube: -45, tubeCuff: 0 } },
          { at: 0.37, pose: { tubeOn: 0, front: 0 } },
          { at: 0.6, pose: { ettTip: -92 } },
          { at: 0.68, pose: { ettCuff: 1, fingerOn: 0, finger: -40, front: 0 } },
          { at: 0.7, pose: { front: 11, fingerOn: 1 } },
          { at: 1, pose: { finger: 62, blood: 0.1 } },
        ],
        labels: [
          { text: 'Finger presses forward', at: [0, -48, 16], dx: -60, dy: -92, tone: 'target' },
          { text: 'Sternum', at: [0, -72, 44], dx: 50, dy: -40 },
        ],
      },
      {
        now: 'The bleeding stops under your finger. Surgeons are on their way to the operating room.',
        spo2: 93,
        co2: 'good',
        options: [
          {
            text: 'Ease the pressure to see whether it has clotted',
            why: 'It has not. The hole is in an artery as wide as your finger.',
          },
          {
            text: 'Stop at CT for an angiogram on the way',
            why: 'You know the diagnosis and the vessel. A scan is for a patient who has stopped bleeding.',
          },
          {
            text: 'Keep the finger where it is and travel with the patient',
            why: 'Only surgical or endovascular control ends this. Until then your finger is the treatment.',
          },
        ],
        answer: 2,
        done: 'Finger stays until the vessel is controlled',
        keys: [{ at: 1, pose: { blood: 0.02 } }],
      },
    ],
    end: {
      text: 'The artery is divided or covered with a stent graft in the operating room.',
      spo2: 97,
      co2: 'good',
    },
    after: [
      'The first bleed was the warning. Nearly half of patients have one, and in most of those the major bleed follows within a week.',
      'Major bleeding from 3 days to 6 weeks after a tracheostomy is this until shown otherwise. It also happens later: the median in the review was 80 days.',
      'After a small bleed that has stopped: leave the cuff up, crossmatch, and get a CT angiogram with the surgeons aware.',
    ],
  },
]
