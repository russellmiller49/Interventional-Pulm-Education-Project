import { CLEAR_FLUID } from '../engine/renderer'
import type { PatientId, PatientLook } from './types'

const look = (
  id: PatientId,
  label: string,
  fluid: Partial<PatientLook['fluid']> = {},
  rest: Partial<Pick<PatientLook, 'position' | 'wetness'>> = {},
): PatientLook => ({
  id,
  label,
  position: 'seated',
  wetness: 0.2,
  ...rest,
  fluid: { ...CLEAR_FLUID, ...fluid },
})

export const PATIENTS: Record<PatientId, PatientLook> = {
  normal: look('normal', 'Healthy lungs'),
  'free-flowing': look('free-flowing', 'Free-flowing right effusion', { float: 2 }),
  small: look('small', 'Thin layer of left fluid', { float: 0.3 }),
  septated: look('septated', 'Septated right effusion', {
    debris: 0.35,
    septa: 1,
    swirl: 0.3,
    float: 0.4,
  }),
  malignant: look('malignant', 'Left effusion with pleural nodules', {
    debris: 0.25,
    swirl: 1,
    float: 1,
  }),
  hemothorax: look('hemothorax', 'Left hemothorax', {
    layering: 1,
    swirl: 0.4,
    debris: 0.15,
    layerHeight: -402,
    float: 0.8,
  }),
  pneumothorax: look('pneumothorax', 'Right pneumothorax', { sweep: 0.9 }, { position: 'supine' }),
  edema: look('edema', 'Pulmonary edema', { float: 0.6 }, { wetness: 1 }),
  ascites: look('ascites', 'Ascites'),
}
