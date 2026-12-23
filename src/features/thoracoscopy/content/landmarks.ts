import type { Part, Zone } from '../engine/anatomy'
import type { StructureId } from '../engine/naming'

export interface Landmark {
  id: StructureId | 'recess' | 'fissure'
  name: string
  text: string
  /** Lies on this part of the surface. */
  part: Part
  zone?: Zone
  /** Asked in the round where the learner finds structures. */
  quiz?: string
}

export const landmarks: Landmark[] = [
  {
    id: 'rib',
    name: 'Ribs and interspaces',
    text: 'Pale arches with darker muscle between them. They count the levels for you, and every biopsy goes over one.',
    part: 'wall',
    zone: 'lateral',
  },
  {
    id: 'bundle',
    name: 'Intercostal vessels',
    text: 'They run under the lower edge of each rib. Near the spine nothing covers them: the artery crosses the open interspace for the first 6 cm, and only then tucks under the rib.',
    part: 'wall',
    zone: 'posterior',
    quiz: 'Find intercostal vessels that no rib covers.',
  },
  {
    id: 'sympathetic',
    name: 'Sympathetic chain',
    text: 'A thin pale cord with small swellings, running over the heads of the ribs beside the spine. Do not biopsy here: the artery is uncovered here too.',
    part: 'wall',
    zone: 'posterior',
  },
  {
    id: 'azygos',
    name: 'Azygos vein',
    text: 'Climbs the right side of the vertebral bodies, then arches forward over the lung root into the superior vena cava.',
    part: 'mediastinum',
    quiz: 'Find the azygos vein.',
  },
  {
    id: 'phrenic',
    name: 'Phrenic nerve',
    text: 'Runs down on the superior vena cava, passes in front of the lung root and crosses the pericardium to the diaphragm. The fallen lung covers most of its course.',
    part: 'mediastinum',
  },
  {
    id: 'internal-thoracic',
    name: 'Internal thoracic vessels',
    text: 'An artery and vein behind the costal cartilages, close to the sternum.',
    part: 'wall',
    zone: 'anterior',
    quiz: 'Find the internal thoracic vessels.',
  },
  {
    id: 'muscle',
    name: 'Diaphragm',
    text: 'The red dome at the foot end that moves with every breath. The pale center is its tendon.',
    part: 'diaphragm',
    quiz: 'Find the diaphragm.',
  },
  {
    id: 'recess',
    name: 'Costophrenic recess',
    text: 'The gutter between diaphragm and ribs. Early metastases favor it, and a scope that never turns toward the feet misses it.',
    part: 'wall',
    zone: 'recess',
    quiz: 'Look into the costophrenic recess.',
  },
  {
    id: 'fissure',
    name: 'Lobes and fissures',
    text: 'The oblique fissure separates the lower lobe. The horizontal fissure separates the upper and middle lobes, and is often incomplete.',
    part: 'lung',
  },
]
