/** Every source the course cites. Lessons and the numbers register refer to these by id. */
export const SOURCES = [
  {
    id: 'issa2023',
    title:
      'Issa MA, Clementsen PF, et al. Using the endoscope for endobronchial ultrasound in the esophagus. J Vis Exp 2023',
    url: 'https://doi.org/10.3791/65741',
    type: 'Technique description',
  },
  {
    id: 'bugalho2018',
    title:
      'Bugalho A, de Santis M, Szlubowski A, Rozman A, Eberhardt R. Trans-esophageal endobronchial ultrasound-guided needle aspiration (EUS-B-NA): a road map for the chest physician. Pulmonology 2018',
    url: 'https://doi.org/10.1016/j.rppnen.2017.10.004',
    type: 'Review and technique description',
  },
  {
    id: 'shweihat2019',
    title:
      'Shweihat Y, Singh S. EUS-B for the interventional pulmonologist using the EBUS scope in the esophagus. In: Interventional Pulmonology and Pulmonary Hypertension: Updates on Specific Topics. IntechOpen 2019',
    url: 'https://doi.org/10.5772/intechopen.84280',
    type: 'Book chapter',
  },
  {
    id: 'nayahangan2022',
    title:
      'Nayahangan LJ, Clementsen PF, Doubleday A, Riddle J, Annema JT, Konge L. Developing a simulation-based training curriculum in transesophageal ultrasound with the use of the endobronchial ultrasound-endoscope. Endosc Ultrasound 2022',
    url: 'https://doi.org/10.4103/EUS-D-21-00126',
    type: 'Curriculum description',
  },
  {
    id: 'ers2026',
    title:
      'ERS/ESGE/ESTS clinical practice guidelines on endobronchial and oesophageal endosonography for the diagnosis and staging of lung cancer (2026)',
    url: 'https://doi.org/10.1183/13993003.00097-2026',
    type: 'Guideline',
  },
  {
    id: 'combined2015',
    title:
      'ESGE/ERS/ESTS guideline: combined endobronchial and esophageal endosonography for the diagnosis and staging of lung cancer (2015)',
    url: 'https://doi.org/10.1055/s-0034-1392040',
    type: 'Guideline',
  },
  {
    id: 'korevaar2016',
    title:
      'Korevaar DA, et al. Added value of combined endobronchial and oesophageal endosonography for mediastinal nodal staging in lung cancer: a systematic review and meta-analysis. Lancet Respir Med 2016',
    url: 'https://doi.org/10.1016/S2213-2600(16)30317-4',
    type: 'Systematic review and meta-analysis',
  },
  {
    id: 'oki2024',
    title:
      'Oki M, et al. Utility of adding oesophageal to endobronchial endosonography when staging lung cancer: a randomised trial. ERJ Open Res 2024',
    url: 'https://doi.org/10.1183/23120541.00326-2024',
    type: 'Randomised trial',
  },
  {
    id: 'moretti2023',
    title:
      'Moretti A, et al. Performance of EUS-FNA and EUS-B-FNA for the diagnosis of left adrenal gland metastases in patients with lung cancer: a systematic review and meta-analysis. Lung Cancer 2023',
    url: 'https://doi.org/10.1016/j.lungcan.2023.107391',
    type: 'Systematic review and meta-analysis',
  },
  {
    id: 'christiansen2020',
    title:
      'Christiansen IS, Ahmad K, Bodtger U, et al. EUS-B for suspected left adrenal metastasis in lung cancer. J Thorac Dis 2020',
    url: 'https://doi.org/10.21037/jtd.2020.01.43',
    type: 'Retrospective cohort',
  },
  {
    id: 'fassnacht2023',
    title:
      'Fassnacht M, et al. European Society of Endocrinology clinical practice guidelines on the management of adrenal incidentalomas, in collaboration with the European Network for the Study of Adrenal Tumors. Eur J Endocrinol 2023',
    url: 'https://doi.org/10.1093/ejendo/lvad066',
    type: 'Guideline',
  },
] as const

export type SourceId = (typeof SOURCES)[number]['id']

export const SOURCE_IDS: ReadonlySet<string> = new Set(SOURCES.map((source) => source.id))
