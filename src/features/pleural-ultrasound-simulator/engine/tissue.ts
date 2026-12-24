/**
 * Tissue codes in the anatomy volumes. `scripts/pleural-ultrasound-simulator/cases.py` writes them
 * and the shaders read them, so the numbers are fixed.
 */
export const TISSUE = {
  skin: 1,
  fat: 2,
  muscle: 3,
  rib: 4,
  cartilage: 5,
  intercostalBundle: 6,
  vertebra: 7,
  outside: 9,
  lung: 10,
  wetLung: 11,
  atelectasis: 12,
  consolidation: 13,
  pleuralFluid: 14,
  pleuralAir: 15,
  nodule: 16,
  diaphragm: 20,
  liver: 21,
  spleen: 22,
  kidney: 23,
  bowel: 24,
  gas: 25,
  abdominalFat: 26,
  heart: 30,
  blood: 31,
  mediastinum: 32,
  gallbladder: 33,
  ascites: 34,
} as const

export type TissueName = keyof typeof TISSUE
export type TissueCode = (typeof TISSUE)[TissueName]

const names = new Map<number, TissueName>(
  (Object.entries(TISSUE) as [TissueName, TissueCode][]).map(([name, code]) => [code, name]),
)

export function tissueName(code: number): TissueName | null {
  return names.get(code) ?? null
}

/** What a sonographer would call it. */
export const TISSUE_LABEL: Record<TissueName, string> = {
  skin: 'Skin',
  fat: 'Subcutaneous fat',
  muscle: 'Chest wall muscle',
  rib: 'Rib',
  cartilage: 'Costal cartilage',
  intercostalBundle: 'Intercostal vessels and nerve',
  vertebra: 'Vertebra',
  outside: 'No contact',
  lung: 'Aerated lung',
  wetLung: 'Lung with interstitial edema',
  atelectasis: 'Atelectatic lung',
  consolidation: 'Consolidated lung',
  pleuralFluid: 'Pleural fluid',
  pleuralAir: 'Pleural air',
  nodule: 'Pleural nodule',
  diaphragm: 'Diaphragm',
  liver: 'Liver',
  spleen: 'Spleen',
  kidney: 'Kidney',
  bowel: 'Stomach or bowel',
  gas: 'Bowel gas',
  abdominalFat: 'Abdominal fat',
  heart: 'Heart',
  blood: 'Great vessel',
  mediastinum: 'Mediastinum',
  gallbladder: 'Gallbladder',
  ascites: 'Ascites',
}

const set = (...list: TissueName[]) => new Set<number>(list.map((name) => TISSUE[name]))

export const BONE_CODES = set('rib', 'vertebra')
export const AIR_CODES = set('lung', 'wetLung', 'pleuralAir', 'gas')
export const LUNG_CODES = set('lung', 'wetLung', 'atelectasis', 'consolidation')
export const ABDOMEN_CODES = set(
  'liver',
  'spleen',
  'kidney',
  'bowel',
  'gas',
  'abdominalFat',
  'gallbladder',
  'ascites',
)
export const SOLID_ORGAN_CODES = set('liver', 'spleen', 'kidney')
