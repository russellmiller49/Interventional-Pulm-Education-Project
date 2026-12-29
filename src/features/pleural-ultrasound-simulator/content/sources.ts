/** Every source the simulator cites. The numbers register and the lessons refer to these by id. */
export const SOURCES = {
  colice2000: {
    title:
      'Colice GL, Curtis A, Deslauriers J, et al. Medical and surgical treatment of parapneumonic effusions: an evidence-based guideline. Chest 2000;118:1158-71',
    url: 'https://doi.org/10.1378/chest.118.4.1158',
  },
  lichtenstein1999: {
    title:
      'Lichtenstein D, Hulot JS, Rabiller A, et al. Feasibility and safety of ultrasound-aided thoracentesis in mechanically ventilated patients. Intensive Care Med 1999;25:955-8',
    url: 'https://doi.org/10.1007/s001340050988',
  },
  lichtenstein2000: {
    title:
      'Lichtenstein D, Mezière G, Biderman P, Gepner A. The "lung point": an ultrasound sign specific to pneumothorax. Intensive Care Med 2000;26:1434-40',
    url: 'https://doi.org/10.1007/s001340000627',
  },
  balik2006: {
    title:
      'Balik M, Plasil P, Waldauf P, et al. Ultrasound estimation of volume of pleural fluid in mechanically ventilated patients. Intensive Care Med 2006;32:318-21',
    url: 'https://doi.org/10.1007/s00134-005-0024-2',
  },
  volpicelli2012: {
    title:
      'Volpicelli G, Elbarbary M, Blaivas M, et al. International evidence-based recommendations for point-of-care lung ultrasound. Intensive Care Med 2012;38:577-91',
    url: 'https://doi.org/10.1007/s00134-012-2513-4',
  },
  helm2013: {
    title:
      'Helm EJ, Rahman NM, Talakoub O, et al. Course and variation of the intercostal artery by CT scan. Chest 2013;143:634-9',
    url: 'https://doi.org/10.1378/chest.12-1285',
  },
  yang1992: {
    title:
      'Yang PC, Luh KT, Chang DB, et al. Value of sonography in determining the nature of pleural effusion: analysis of 320 cases. AJR 1992;159:29-33',
    url: 'https://doi.org/10.2214/ajr.159.1.1609716',
  },
  qureshi2009: {
    title:
      'Qureshi NR, Rahman NM, Gleeson FV. Thoracic ultrasound in the diagnosis of malignant pleural effusion. Thorax 2009;64:139-43',
    url: 'https://doi.org/10.1136/thx.2008.100545',
  },
  bts2023procedures: {
    title:
      'Asciak R, Bedawi EO, Bhatnagar R, et al. British Thoracic Society clinical statement on pleural procedures. Thorax 2023;78(Suppl 3):s43-s68',
    url: 'https://doi.org/10.1136/thorax-2022-219371',
  },
  bts2023: {
    title:
      'Roberts ME, Rahman NM, Maskell NA, et al. British Thoracic Society guideline for pleural disease. Thorax 2023;78(Suppl 3):s1-s42',
    url: 'https://doi.org/10.1136/thorax-2022-219784',
  },
  chen2008: {
    title:
      'Chen HJ, Tu CY, Ling SJ, et al. Sonographic appearances in transudative pleural effusions: not always an anechoic pattern. Ultrasound Med Biol 2008;34:362-9',
    url: 'https://doi.org/10.1016/j.ultrasmedbio.2007.09.009',
  },
  shkolnik2020: {
    title:
      'Shkolnik B, Judson MA, Austin A, et al. Diagnostic accuracy of thoracic ultrasonography to differentiate transudative from exudative pleural effusion. Chest 2020;158:692-7',
    url: 'https://doi.org/10.1016/j.chest.2020.02.051',
  },
  dickman2015: {
    title:
      'Dickman E, Terentiev V, Likourezos A, et al. Extension of the thoracic spine sign: a new sonographic marker of pleural effusion. J Ultrasound Med 2015;34:1555-61',
    url: 'https://doi.org/10.7863/ultra.15.14.06013',
  },
  gelabert2015: {
    title:
      'Gelabert C, Nelson M. Bleb point: mimicker of pneumothorax in bullous lung disease. West J Emerg Med 2015;16:447-9',
    url: 'https://doi.org/10.5811/westjem.2015.3.24809',
  },
  skulec2021: {
    title:
      'Skulec R, Parizek T, David M, et al. Lung point sign in ultrasound diagnostics of pneumothorax: imitations and variants. Emerg Med Int 2021;2021:6897946',
    url: 'https://doi.org/10.1155/2021/6897946',
  },
  dancel2018: {
    title:
      'Dancel R, Schnobrich D, Puri N, et al. Recommendations on the use of ultrasound guidance for adult thoracentesis: a position statement of the Society of Hospital Medicine. J Hosp Med 2018;13:126-35',
    url: 'https://doi.org/10.12788/jhm.2940',
  },
} as const

export type SourceId = keyof typeof SOURCES
