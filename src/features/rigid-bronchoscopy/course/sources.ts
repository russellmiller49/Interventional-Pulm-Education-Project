import type { CourseSources } from '@/features/procedure-course/course'

const pubmed = (pmid: number) => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
const PPIP = 'https://doi.org/10.1007/978-3-031-80466-3'
const PRACTICAL_GUIDE =
  'https://shop.elsevier.com/books/practical-guide-to-interventional-pulmonology/wahidi/978-0-323-70954-5'

export const sources: CourseSources = {
  topics: {
    guidance: 'Guidelines and statements',
    technique: 'Technique',
    ventilation: 'Anesthesia and ventilation',
    outcomes: 'Results and complications',
    lesions: 'Foreign bodies, bleeding and tears',
    training: 'Training',
    anatomy: 'Anatomy',
  },
  references: [
    {
      id: 'chest-2025',
      short: 'CHEST guideline',
      topic: 'guidance',
      title:
        'Management of central airway obstruction: an American College of Chest Physicians clinical practice guideline',
      citation: 'Mahmood K, Frazer-Green L, Gonzalez AV, et al. Chest. 2025;167(1):283-295.',
      url: pubmed(39029785),
      use: 'Rigid over flexible, and general anesthesia or deep sedation over moderate sedation. Both conditional, very low certainty.',
    },
    {
      id: 'accp-2003',
      short: 'ACCP guidelines',
      topic: 'guidance',
      title:
        'Interventional pulmonary procedures: guidelines from the American College of Chest Physicians',
      citation: 'Ernst A, Silvestri GA, Johnstone D. Chest. 2003;123(5):1693-1717.',
      url: pubmed(12740291),
      use: 'Number of supervised procedures to start, and per year to keep the skill.',
    },
    {
      id: 'asa-fire-2013',
      short: 'ASA fire advisory',
      topic: 'guidance',
      title: 'Practice advisory for the prevention and management of operating room fires',
      citation: 'Apfelbaum JL, Caplan RA, Barker SJ, et al. Anesthesiology. 2013;118(2):271-290.',
      url: pubmed(23287706),
      use: 'Waiting time after oxygen is lowered, and the first actions in an airway fire.',
    },
    {
      id: 'chest-antithrombotic-2022',
      short: 'CHEST antithrombotic guideline',
      topic: 'guidance',
      title:
        'Perioperative management of antithrombotic therapy: an American College of Chest Physicians clinical practice guideline',
      citation:
        'Douketis JD, Spyropoulos AC, Murad MH, et al. Chest. 2022;162(5):e207-e243. Correction: 2023;164(1):267.',
      url: pubmed(35964704),
      use: 'When to stop and restart antithrombotic drugs for elective procedures.',
    },
    {
      id: 'bts-2013',
      short: 'BTS bronchoscopy guideline',
      topic: 'guidance',
      title: 'British Thoracic Society guideline for diagnostic flexible bronchoscopy in adults',
      citation: 'Du Rand IA, Blaikley J, Booton R, et al. Thorax. 2013;68(Suppl 1):i1-i44.',
      url: pubmed(23860341),
      use: 'Longer interval for clopidogrel.',
    },
    {
      id: 'ppip-rigid',
      short: 'Gorden and Solanki',
      topic: 'technique',
      title: 'Rigid bronchoscopy technique and therapeutic applications',
      citation:
        'Gorden JA, Solanki KK. Chapter 34 in: Principles and Practice of Interventional Pulmonology. 2nd ed. Springer; 2026:387-398.',
      url: PPIP,
      use: 'Instrument, indications, intubation, ventilation, tumor, foreign body and hemoptysis.',
    },
    {
      id: 'ppip-energy',
      short: 'Howe et al.',
      topic: 'technique',
      title: 'Malignant central airway obstruction',
      citation:
        'Howe JE, Giovacchini CX, Mahmood K. Chapter 32 in: Principles and Practice of Interventional Pulmonology. 2nd ed. Springer; 2026:359-365.',
      url: PPIP,
      use: 'Oxygen limit for heat, and rigid compared with flexible.',
    },
    {
      id: 'pg-rigid',
      short: 'Miller and Mudambi',
      topic: 'technique',
      title: 'Mechanical debridement',
      citation:
        'Miller RJ, Mudambi L. Chapter 7 in: Wahidi MM, Ost DE, eds. Practical Guide to Interventional Pulmonology. Elsevier; 2023:63-66.',
      url: PRACTICAL_GUIDE,
      use: 'Coring, compression of the tumor base, and dilation.',
    },
    {
      id: 'pg-anesthesia',
      short: 'Giovacchini and Mahmood',
      topic: 'technique',
      title: 'Rigid bronchoscopy',
      citation:
        'Giovacchini CX, Mahmood K. Chapter 6 in: Wahidi MM, Ost DE, eds. Practical Guide to Interventional Pulmonology. Elsevier; 2023:51-62.',
      url: PRACTICAL_GUIDE,
      use: 'Airway examination, position, jet settings, and entry into the main bronchi.',
    },
    {
      id: 'colt-murgu-2012',
      short: 'Colt and Murgu',
      topic: 'technique',
      title: 'Bronchoscopy and central airway disorders: a patient-centered approach',
      citation: 'Colt H, Murgu S, eds. Elsevier/Saunders; 2012:58-59, 72-73, 99.',
      url: 'https://shop.elsevier.com/books/bronchoscopy-and-central-airway-disorders/colt/978-1-4557-0320-3',
      use: 'Observation after work on the larynx and subglottis, and treatment of swelling.',
    },
    {
      id: 'ipm-2010',
      short: 'Yarmus and Feller-Kopman',
      topic: 'technique',
      title: 'New bronchoscopic instrumentation: a review and update in rigid bronchoscopy',
      citation:
        'Yarmus L, Feller-Kopman D. Chapter 1 in: Beamis JF, Mathur P, Mehta AC, eds. Interventional Pulmonary Medicine. 2nd ed. Informa Healthcare; 2010:1-8.',
      url: 'https://www.routledge.com/Interventional-Pulmonary-Medicine/BeamisJr-Mathur-Mehta/p/book/9780367384821',
      use: 'Tracheoscope compared with bronchoscope.',
    },
    {
      id: 'flannery-2018',
      short: 'Flannery et al.',
      topic: 'technique',
      title: 'The art of rigid bronchoscopy and airway stenting',
      citation: 'Flannery A, Daneshvar C, Dutau H, Breen D. Clin Chest Med. 2018;39(1):149-167.',
      url: pubmed(29433711),
      use: 'Turn at the cords, head position for each main bronchus, choice of forceps.',
    },
    {
      id: 'batra-2018',
      short: 'Batra and Yarmus',
      topic: 'technique',
      title: 'Indications and complications of rigid bronchoscopy',
      citation: 'Batra H, Yarmus L. Expert Rev Respir Med. 2018;12(6):509-520.',
      url: pubmed(29727208),
      use: 'Indications and contraindications.',
    },
    {
      id: 'jet-anesthesia',
      short: 'Anesthesia for Interventional Pulmonary Procedures',
      topic: 'ventilation',
      title: 'Anesthesia for interventional pulmonary procedures',
      citation:
        'Springer; 2026. Chapters 3 (Naganuma), 4 (Abou Daher et al.), 7 (Wang and Zura) and 8 (Sarkiss).',
      url: 'https://doi.org/10.1007/978-3-032-12007-6',
      use: 'Intravenous anesthesia, manual jet, critical obstruction and mediastinal mass.',
    },
    {
      id: 'sarkiss-2023',
      short: 'Sarkiss',
      topic: 'ventilation',
      title: 'Anesthesia for interventional bronchoscopic procedures',
      citation:
        'Sarkiss M. Chapter 5 in: Diaz-Jimenez JP, Rodriguez AN, eds. Interventions in Pulmonary Medicine. 3rd ed. Springer; 2023:71-86.',
      url: 'https://doi.org/10.1007/978-3-031-22610-6',
      use: 'Fasting, relaxants and recovery.',
    },
    {
      id: 'okamoto-2020',
      short: 'Okamoto et al.',
      topic: 'ventilation',
      title:
        'Respiratory status during anesthesia for airway stenting: spontaneous respiration versus controlled ventilation with muscle relaxants',
      citation: 'Okamoto S, Somiya N, Saito AM, et al. Anesth Analg. 2020;131(3):893-900.',
      url: pubmed(31804404),
      use: 'Randomized comparison of breathing modes in 64 patients.',
    },
    {
      id: 'putz-2016',
      short: 'Putz et al.',
      topic: 'ventilation',
      title: 'Jet ventilation during rigid bronchoscopy in adults: a focused review',
      citation: 'Putz L, Mayne A, Dincq AS. Biomed Res Int. 2016;2016:4234861.',
      url: pubmed(27847813),
      use: 'Rates at which a jet still exchanges gas, and barotrauma.',
    },
    {
      id: 'biro-2000',
      short: 'Biro et al.',
      topic: 'ventilation',
      title:
        'Carbon dioxide elimination during high-frequency jet ventilation for rigid bronchoscopy',
      citation: 'Biro P, Layer M, Wiedemann K, et al. Br J Anaesth. 2000;84(5):635-637.',
      url: pubmed(10844843),
      use: 'Removal of CO₂ on a high-frequency jet.',
    },
    {
      id: 'fernandez-2006',
      short: 'Fernandez-Bustamante et al.',
      topic: 'ventilation',
      title:
        'High-frequency jet ventilation in interventional bronchoscopy: factors with predictive value on high-frequency jet ventilation complications',
      citation:
        'Fernandez-Bustamante A, Ibanez V, Alfaro JJ, et al. J Clin Anesth. 2006;18(5):349-356.',
      url: pubmed(16905080),
      use: 'Complications of the high-frequency jet, including barotrauma.',
    },
    {
      id: 'godden-1982',
      short: 'Godden et al.',
      topic: 'ventilation',
      title:
        'Rigid bronchoscopy under intravenous general anaesthesia with oxygen Venturi ventilation',
      citation: 'Godden DJ, Willey RF, Fergusson RJ, et al. Thorax. 1982;37(7):532-534.',
      url: pubmed(6813987),
      use: 'Retention of CO₂ in the minutes after the scope is out.',
    },
    {
      id: 'hartigan-2022',
      short: 'Hartigan et al.',
      topic: 'ventilation',
      title: 'Mediastinal masses, anesthetic interventions, and airway compression in adults',
      citation: 'Hartigan PM, Karamnov S, Gill RR, et al. Anesthesiology. 2022;136(1):104-114.',
      url: pubmed(34724550),
      use: 'One side of the debate on relaxants with a mediastinal mass.',
    },
    {
      id: 'conacher-2004',
      short: 'Conacher and Curran',
      topic: 'ventilation',
      title:
        'Local anaesthesia and sedation for rigid bronchoscopy for emergency relief of central airway obstruction',
      citation: 'Conacher ID, Curran E. Anaesthesia. 2004;59(3):290-292.',
      url: pubmed(14984529),
      use: 'The other side: keep the patient breathing.',
    },
    {
      id: 'chung-1993',
      short: 'Chung and Rowbottom',
      topic: 'ventilation',
      title: 'A very small dose of suxamethonium relieves laryngospasm',
      citation: 'Chung DC, Rowbottom SJ. Anaesthesia. 1993;48(3):229-230.',
      url: pubmed(8460802),
      use: 'Smallest dose of succinylcholine for laryngospasm.',
    },
    {
      id: 'hampson-evans-2008',
      short: 'Hampson-Evans et al.',
      topic: 'ventilation',
      title: 'Pediatric laryngospasm',
      citation: 'Hampson-Evans D, Morgan P, Farrar M. Paediatr Anaesth. 2008;18(4):303-307.',
      url: 'https://doi.org/10.1111/j.1460-9592.2008.02446.x',
      use: 'Order of treatment, and drug doses in children.',
    },
    {
      id: 'warner-1999',
      short: 'Warner et al.',
      topic: 'ventilation',
      title: 'Perianesthetic dental injuries: frequency, outcomes, and risk factors',
      citation: 'Warner ME, Benenfeld SM, Warner MA, et al. Anesthesiology. 1999;90(5):1302-1305.',
      url: pubmed(10319777),
      use: 'Dental injury with all kinds of anesthesia.',
    },
    {
      id: 'ost-success-2015',
      short: 'AQuIRE, results',
      topic: 'outcomes',
      title:
        'Therapeutic bronchoscopy for malignant central airway obstruction: success rates and impact on dyspnea and quality of life',
      citation: 'Ost DE, Ernst A, Grosu HB, et al. Chest. 2015;147(5):1282-1298.',
      url: pubmed(25358019),
      use: 'Airways reopened, breathlessness and quality of life.',
    },
    {
      id: 'ost-complications-2015',
      short: 'AQuIRE, complications',
      topic: 'outcomes',
      title:
        'Complications following therapeutic bronchoscopy for malignant central airway obstruction: results of the AQuIRE registry',
      citation: 'Ost DE, Ernst A, Grosu HB, et al. Chest. 2015;148(2):450-471.',
      url: pubmed(25741903),
      use: 'Complications, death from the procedure and death within 30 days.',
    },
    {
      id: 'colt-1997',
      short: 'Colt and Harrell',
      topic: 'outcomes',
      title:
        'Therapeutic rigid bronchoscopy allows level of care changes in patients with acute respiratory failure from central airways obstruction',
      citation: 'Colt HG, Harrell JH. Chest. 1997;112(1):202-206.',
      url: pubmed(9228377),
      use: 'Patients on a ventilator before the procedure.',
    },
    {
      id: 'vishwanath-2013',
      short: 'Vishwanath et al.',
      topic: 'outcomes',
      title:
        'Rigid bronchoscopy and mechanical debulking in the management of central airway tumors: an Indian experience',
      citation:
        'Vishwanath G, Madan K, Bal A, et al. J Bronchology Interv Pulmonol. 2013;20(2):127-133.',
      url: pubmed(23609246),
      use: 'Results and bleeding with coring as the main tool.',
    },
    {
      id: 'limper-1990',
      short: 'Limper and Prakash',
      topic: 'lesions',
      title: 'Tracheobronchial foreign bodies in adults',
      citation: 'Limper AH, Prakash UB. Ann Intern Med. 1990;112(8):604-609.',
      url: pubmed(2327678),
      use: 'Rigid and flexible retrieval in adults.',
    },
    {
      id: 'ppip-hemoptysis',
      short: 'Haas',
      topic: 'lesions',
      title: 'Management of massive hemoptysis',
      citation:
        'Haas AR. Chapter 49 in: Principles and Practice of Interventional Pulmonology. 2nd ed. Springer; 2026:565-567.',
      url: PPIP,
      use: 'Size of tube, place of the rigid scope, and results of embolization.',
    },
    {
      id: 'cardillo-2010',
      short: 'Cardillo et al.',
      topic: 'lesions',
      title:
        'Tracheal lacerations after endotracheal intubation: a proposed morphological classification to guide non-surgical treatment',
      citation:
        'Cardillo G, Carbone L, Carleo F, et al. Eur J Cardiothorac Surg. 2010;37(3):581-587.',
      url: pubmed(19748275),
      use: 'Which tears heal without an operation.',
    },
    {
      id: 'mahmood-tasc-2016',
      short: 'RIGID-TASC',
      topic: 'training',
      title:
        'Development of a tool to assess basic competency in the performance of rigid bronchoscopy',
      citation: 'Mahmood K, Wahidi MM, Osann KE, et al. Ann Am Thorac Soc. 2016;13(4):502-511.',
      url: pubmed(26989810),
      use: 'Scored assessment of skill.',
    },
    {
      id: 'mahmood-curve-2021',
      short: 'Mahmood et al.',
      topic: 'training',
      title: 'Variable learning curve of basic rigid bronchoscopy in trainees',
      citation: 'Mahmood K, Wahidi MM, Shepherd RW, et al. Respiration. 2021;100(6):530-537.',
      url: pubmed(33849039),
      use: 'Procedures needed by 12 fellows to reach the target score.',
    },
    {
      id: 'ppip-training',
      short: 'DeMarco et al.',
      topic: 'training',
      title: 'Interventional pulmonary and advanced bronchoscopy training',
      citation:
        'DeMarco B, Holden VK, Lee HJ. Chapter 12 in: Principles and Practice of Interventional Pulmonology. 2nd ed. Springer; 2026:137-141.',
      url: PPIP,
      use: 'Procedures asked of a US fellowship.',
    },
    {
      id: 'ppip-anatomy',
      short: 'Patel et al.',
      topic: 'anatomy',
      title: 'Airway anatomy',
      citation:
        'Patel S, Sung A, Frye L. Chapter 5 in: Principles and Practice of Interventional Pulmonology. 2nd ed. Springer; 2026:49-57.',
      url: PPIP,
      use: 'Trachea and main bronchi.',
    },
    {
      id: 'mi-2015',
      short: 'Mi et al.',
      topic: 'anatomy',
      title:
        'Measurement and analysis of the tracheobronchial tree in Chinese population using computed tomography',
      citation: 'Mi W, Zhang C, Wang H, et al. PLoS One. 2015;10(4):e0123177.',
      url: pubmed(25894917),
      use: 'Length and angle of the main bronchi on CT.',
    },
    {
      id: 'rice-2003',
      short: 'Rice et al.',
      topic: 'anatomy',
      title: 'Variability of the carina-incisor distance as assessed by endoscopic ultrasound',
      citation: 'Rice PF, Crosby TL, Roberts SA. Clin Oncol (R Coll Radiol). 2003;15(7):383-385.',
      url: pubmed(14570085),
      use: 'Distance from the teeth to the carina.',
    },
  ],
}
