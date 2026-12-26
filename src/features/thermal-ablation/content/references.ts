import type { CourseReference, CourseSources } from '@/features/procedure-course/course'

const topics = {
  books: 'Books and reviews',
  light: 'Light in tissue',
  current: 'Current and generators',
  argon: 'Argon plasma and gas embolism',
  cardiac: 'Pacemakers and defibrillators',
  room: 'Fire, eyes and stents',
}

const pubmed = (pmid: number) => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`
/** A chapter of Principles and Practice of Interventional Pulmonology, 2026. */
const ppip = (chapter: number) => `https://doi.org/10.1007/978-3-031-80466-3_${chapter}`
const PPIP = 'Principles and Practice of Interventional Pulmonology. Springer; 2026. Chapter'

const references: CourseReference[] = [
  {
    id: 'ppip-laser',
    short: 'PPIP, lasers',
    topic: 'books',
    title: 'Use of medical lasers for airway disease',
    citation: `Podder S, Murgu SD. ${PPIP} 38.`,
    url: ppip(38),
    use: 'The table of lasers, pulse length, oxygen, eye protection, anatomy behind the wall, contraindications.',
  },
  {
    id: 'ppip-cautery',
    short: 'PPIP, cautery and argon',
    topic: 'books',
    title: 'Electrocautery and argon plasma coagulation',
    citation: `Kim J, Wahidi MM. ${PPIP} 36.`,
    url: ppip(36),
    use: 'Power, gas flow, distance, snare and knife technique.',
  },
  {
    id: 'practical-guide',
    short: 'Practical Guide',
    topic: 'books',
    title: 'Rapid ablative techniques: laser, electrocautery and argon plasma',
    citation:
      'Lazarus DR. In: Wahidi MM, Ost DE, editors. Practical Guide to Interventional Pulmonology. Elsevier; 2022. Chapter 8.',
    url: 'https://shop.elsevier.com/books/practical-guide-to-interventional-pulmonology/wahidi/978-0-323-70954-5',
    use: 'Step by step use of probe, knife, snare and argon catheter, and the distance a probe must clear a rigid barrel.',
  },
  {
    id: 'cavaliere-2000',
    short: 'Cavaliere and Dumon',
    topic: 'books',
    title: 'Laser bronchoscopy',
    citation:
      'Cavaliere S, Dumon JF. In: Interventional Bronchoscopy. Prog Respir Res. Karger; 2000;30:108-119.',
    url: 'https://doi.org/10.1159/000062111',
    use: 'Watts and distance for coagulating and for vaporizing, vessels behind each wall, and 5,049 procedures.',
  },
  {
    id: 'bezzi-2023',
    short: 'Interventions, laser',
    topic: 'books',
    title: 'Laser bronchoscopy in tracheobronchial obstructions',
    citation:
      'Bezzi M. In: Interventions in Pulmonary Medicine, third edition. Springer; 2023. Chapter 11.',
    url: 'https://doi.org/10.1007/978-3-031-22610-6_11',
    use: 'The popcorn effect and pulse length through a flexible bronchoscope.',
  },
  {
    id: 'bezzi-2013',
    short: 'Interventions, fast methods',
    topic: 'books',
    title:
      'Reopening the airway: fast methods. Laser-assisted mechanical resection, electrocautery, and argon plasma coagulation',
    citation: 'Bezzi M. In: Interventions in Pulmonary Medicine. Springer; 2013. p. 99-121.',
    url: 'https://doi.org/10.1007/978-1-4614-6009-1_7',
    use: 'Voltage and temperature for cutting and coagulating, argon settings.',
  },
  {
    id: 'colt-murgu-2012',
    short: 'Colt and Murgu',
    topic: 'books',
    title: 'Bronchoscopic treatment of silicone stent-related granulation tissue',
    citation:
      'Colt HG, Murgu SD. In: Bronchoscopy and Central Airway Disorders. Elsevier; 2012. p. 28-41.',
    url: 'https://doi.org/10.1016/B978-1-4557-0320-3.00003-5',
    use: 'Spread of the beam from a bare fiber, temperatures, and current carried by a metal stent.',
  },
  {
    id: 'khemasuwan-2015',
    short: 'Khemasuwan',
    topic: 'books',
    title: 'Past, present, and future of endobronchial laser photoresection',
    citation: 'Khemasuwan D, Mehta AC, Wang KP. J Thorac Dis. 2015;7(Suppl 4):S380-S388.',
    url: pubmed(26807285),
    use: 'How far the fiber stands out of a flexible bronchoscope.',
  },

  {
    id: 'jacques-2013',
    short: 'Jacques',
    topic: 'light',
    title: 'Optical properties of biological tissues: a review',
    citation: 'Jacques SL. Phys Med Biol. 2013;58(11):R37-R61.',
    url: pubmed(23666068),
    use: 'Scattering of light in soft tissue, behind the paths of the photons.',
  },
  {
    id: 'kou-1993',
    short: 'Kou',
    topic: 'light',
    title: 'Refractive indices of water and ice in the 0.65- to 2.5-µm spectral range',
    citation: 'Kou L, Labrie D, Chylek P. Appl Opt. 1993;32(19):3531-3540.',
    url: pubmed(20829977),
    use: 'Absorption of infrared light by water.',
  },
  {
    id: 'bosschaart-2014',
    short: 'Bosschaart',
    topic: 'light',
    title:
      'A literature review and novel theoretical approach on the optical properties of whole blood',
    citation: 'Bosschaart N, Edelman GJ, Aalders MC, et al. Lasers Med Sci. 2014;29(2):453-479.',
    url: pubmed(24122065),
    use: 'Absorption of light by blood.',
  },
  {
    id: 'jacques-char',
    short: 'Jacques, char',
    topic: 'light',
    title: 'Optical absorption of carbonized tissue',
    citation: 'Jacques SL. Oregon Medical Laser Center.',
    url: 'https://omlc.org/spectra/carbonizedtissue/index.html',
    use: 'How strongly char absorbs a laser.',
  },
  {
    id: 'tong-2017',
    short: 'Tong',
    topic: 'light',
    title: 'Comparison of the efficacy of four endobronchial ablation techniques in dogs',
    citation: 'Tong L, Zhang K, Huang H, et al. Exp Ther Med. 2017;13(1):169-177.',
    url: pubmed(28123486),
    use: 'Depth of injury in living trachea after 1, 2 and 3 seconds, and healing.',
  },
  {
    id: 'kirschbaum-2016',
    short: 'Kirschbaum',
    topic: 'light',
    title:
      'Investigations of initial airtightness after non-anatomic resection of lung parenchyma using a thulium-doped laser with different optical fibres',
    citation:
      'Kirschbaum A, Höchsmann N, Steinfeldt T, et al. Lasers Med Sci. 2016;31(6):1097-1103.',
    url: pubmed(27184155),
    use: 'Depth of coagulation of a thulium laser in lung.',
  },
  {
    id: 'gesierich-2014',
    short: 'Gesierich',
    topic: 'light',
    title: 'Endobronchial therapy with a thulium fiber laser (1940 nm)',
    citation:
      'Gesierich W, Reichenberger F, Fertl A, et al. J Thorac Cardiovasc Surg. 2014;147(6):1827-1832.',
    url: pubmed(24521960),
    use: 'Power of a thulium laser in 187 bronchoscopies, and how well it stopped bleeding.',
  },
  {
    id: 'shih-1997',
    short: 'Shih',
    topic: 'light',
    title: 'Sonographic imaging of the trachea',
    citation: 'Shih JY, Lee LN, Wu HD, et al. J Ultrasound Med. 1997;16(12):783-790.',
    url: pubmed(9401991),
    use: 'Thickness of the front wall of the trachea.',
  },

  {
    id: 'vio3-manual',
    short: 'Erbe VIO 3 manual',
    topic: 'current',
    title: 'VIO 3 user manual',
    citation:
      'Erbe Elektromedizin. Art. 80114-604 (2018, Spanish edition), checked against art. 80115-501 (2025, English).',
    url: 'https://www.manualslib.com/manual/4599056/Erbe-Vio-3.html',
    use: 'Waveform, voltage and effect range of every mode, pad monitoring, activation limit.',
  },
  {
    id: 'marin-gabriel-2019',
    short: 'Marín-Gabriel',
    topic: 'current',
    title: 'Use of electrosurgical units in the endoscopic resection of gastrointestinal tumors',
    citation:
      'Marín-Gabriel JC, Romito R, Guarner-Argente C, et al. Gastroenterol Hepatol. 2019;42(8):512-523.',
    url: pubmed(31326105),
    use: 'Current density, the 200 V threshold and the crest factor.',
  },
  {
    id: 'alkatout-2012',
    short: 'Alkatout',
    topic: 'current',
    title: 'Principles and safety measures of electrosurgery in laparoscopy',
    citation: 'Alkatout I, Schollmeyer T, Hawaldar NA, et al. JSLS. 2012;16(1):130-139.',
    url: pubmed(22906341),
    use: 'Pad burns, stray current and how to prevent both.',
  },
  {
    id: 'van-boxem-2000',
    short: 'van Boxem',
    topic: 'current',
    title:
      'Tissue effects of bronchoscopic electrocautery: bronchoscopic appearance and histologic changes of bronchial wall after electrocautery',
    citation: 'van Boxem TJ, Westerga J, Venmans BJ, et al. Chest. 2000;117(3):887-891.',
    url: pubmed(10713021),
    use: 'Depth of necrosis against time with a contact probe.',
  },
  {
    id: 'oyama-2021',
    short: 'Oyama',
    topic: 'current',
    title:
      'A new method using a vessel-sealing system provides coagulation effects to various types of bleeding with less thermal damage',
    citation: 'Oyama S, Nonaka T, Matsumoto K, et al. Surg Endosc. 2021;35(3):1453-1464.',
    url: pubmed(33063194),
    use: 'Depth of low-voltage coagulation in pig liver after 1 and 5 seconds.',
  },

  {
    id: 'zenker-2008',
    short: 'Zenker',
    topic: 'argon',
    title: 'Argon plasma coagulation',
    citation: 'Zenker M. GMS Krankenhhyg Interdiszip. 2008;3(1):Doc15.',
    url: pubmed(20204117),
    use: 'Temperatures, heat from current, and why the beam moves to wet tissue. The author worked for Erbe.',
  },
  {
    id: 'apc3-manual',
    short: 'Erbe APC 3 manual',
    topic: 'argon',
    title: 'APC 3 user manual, United States',
    citation: 'Erbe Elektromedizin. Art. 80114-770, 2021.',
    url: 'https://www.manualslib.com/manual/3151575/Erbe-Apc-3.html',
    use: 'Warnings about gas embolism, open vessels and oxygen.',
  },
  {
    id: 'oberg-2021',
    short: 'Oberg',
    topic: 'argon',
    title: 'Argon plasma coagulation: elucidation of the mechanism of gas embolism',
    citation: 'Oberg CL, Ronaghi R, Folch EE, et al. Respiration. 2021;100(3):510-514.',
    url: pubmed(33540412),
    use: 'Gas entered the wall whenever the probe touched it.',
  },
  {
    id: 'feller-kopman-2008',
    short: 'Feller-Kopman',
    topic: 'argon',
    title:
      'Gas flow during bronchoscopic ablation therapy causes gas emboli to the heart: a comparative animal study',
    citation: 'Feller-Kopman D, Lukanich JM, Shapira G, et al. Chest. 2008;133(4):892-896.',
    url: pubmed(18198247),
    use: 'More gas flow, more bubbles in the heart, with argon and with a laser fiber.',
  },
  {
    id: 'zhang-2014',
    short: 'Zhang',
    topic: 'argon',
    title:
      'Acute injury of the trachea by argon plasma coagulation and cryoablation in a canine model',
    citation:
      'Zhang Y, Zhang J, Wang J, et al. Zhonghua Jie He He Hu Xi Za Zhi. 2014;37(8):583-587. In Chinese.',
    url: pubmed(25351264),
    use: 'Argon at 30 W injured cartilage in healthy trachea.',
  },
  {
    id: 'reddy-2008',
    short: 'Reddy',
    topic: 'argon',
    title: 'Gas embolism following bronchoscopic argon plasma coagulation: a case series',
    citation: 'Reddy C, Majid A, Michaud G, et al. Chest. 2008;134(5):1066-1069.',
    url: pubmed(18988782),
    use: 'How gas embolism shows itself during argon plasma treatment.',
  },
  {
    id: 'kanchustambham-2017',
    short: 'Kanchustambham',
    topic: 'argon',
    title:
      'Cerebral air embolism as possible cause of stroke during therapeutic endobronchial application of argon plasma coagulation',
    citation: 'Kanchustambham V, Reddy M, Saladi S, et al. Cureus. 2017;9(5):e1255.',
    url: pubmed(28649478),
    use: 'A stroke at 30 W and 0.8 to 1 L/min, with a normal first CT.',
  },
  {
    id: 'tsushima-2024',
    short: 'Tsushima',
    topic: 'argon',
    title:
      'Secondary deterioration in a patient with cerebral and coronary arterial gas embolism after brief symptom resolution: a case report',
    citation: 'Tsushima R, Mori K, Imaki S. Diving Hyperb Med. 2024;54(1):61-64.',
    url: pubmed(38507911),
    use: 'Symptoms after a bronchoscopic biopsy cleared, then came back.',
  },
  {
    id: 'jingami-2025',
    short: 'Jingami',
    topic: 'argon',
    title: 'Position change during hyperbaric oxygen therapy for arterial gas embolism',
    citation: 'Jingami N, Nitta T, Ishiguro Y, et al. Undersea Hyperb Med. 2025;52(2):157-161.',
    url: pubmed(40819357),
    use: 'Patients with gas in the arteries usually lie on their back.',
  },

  {
    id: 'crossley-2011',
    short: 'HRS/ASA statement',
    topic: 'cardiac',
    title:
      'HRS/ASA expert consensus statement on the perioperative management of patients with implantable defibrillators, pacemakers and arrhythmia monitors',
    citation: 'Crossley GH, Poole JE, Rozner MA, et al. Heart Rhythm. 2011;8(7):1114-1154.',
    url: pubmed(21722856),
    use: 'What a magnet does, length of bursts, place of the pad, checks afterwards.',
  },
  {
    id: 'stuhlinger-2022',
    short: 'EHRA/HRS statement',
    topic: 'cardiac',
    title:
      'EHRA consensus on prevention and management of interference due to medical procedures in patients with cardiac implantable electronic devices',
    citation: 'Stühlinger M, Burri H, Vernooy K, et al. Europace. 2022;24(9):1512-1537.',
    url: 'https://doi.org/10.1093/europace/euac040',
    use: 'When to reprogram, and the distance of 15 cm.',
  },
  {
    id: 'fernando-2026',
    short: 'Fernando',
    topic: 'cardiac',
    title:
      'Perioperative management of cardiac implantable electronic devices: a state of the art narrative review',
    citation: 'Fernando RJ, Crimi E, Puttur Rajkumar K, et al. J Thorac Dis. 2026;18(5):536.',
    url: pubmed(42306726),
    use: 'Where five guidance documents agree and differ.',
  },
  {
    id: 'gifford-2017',
    short: 'ICD-ON registry',
    topic: 'cardiac',
    title: 'ICD-ON registry for perioperative management of CIEDs: most require no change',
    citation:
      'Gifford J, Larimer K, Thomas C, et al. Pacing Clin Electrophysiol. 2017;40(2):128-134.',
    url: 'https://doi.org/10.1111/pace.12990',
    use: 'How often current disturbed the device, by site of surgery.',
  },
  {
    id: 'schulman-2019',
    short: 'Schulman',
    topic: 'cardiac',
    title:
      'Electromagnetic interference with protocolized electrosurgery dispersive electrode positioning in patients with implantable cardioverter defibrillators',
    citation: 'Schulman PM, Treggiari MM, Yanez ND, et al. Anesthesiology. 2019;130(4):530-540.',
    url: pubmed(30601218),
    use: 'Interference above the umbilicus in spite of a planned pad position.',
  },

  {
    id: 'asa-fire-2013',
    short: 'ASA fire advisory',
    topic: 'room',
    title: 'Practice advisory for the prevention and management of operating room fires',
    citation: 'Apfelbaum JL, Caplan RA, Barker SJ, et al. Anesthesiology. 2013;118(2):271-290.',
    url: pubmed(23287706),
    use: 'Lower the oxygen and wait, and let alcohol prep dry.',
  },
  {
    id: 'remz-2013',
    short: 'Remz',
    topic: 'room',
    title: 'Prevention of airway fires: do not overlook the expired oxygen concentration',
    citation: 'Remz M, Luria I, Gravenstein M, et al. Anesth Analg. 2013;117(5):1172-1176.',
    url: pubmed(23835452),
    use: 'How long oxygen takes to wash out of the circuit.',
  },
  {
    id: 'huang-2022',
    short: 'Huang',
    topic: 'room',
    title:
      'Risk of airway fire with the use of KTP laser and high flow humidified oxygen delivery in a laryngeal surgery model',
    citation: 'Huang L, Badenoch A, Vermeulen M, et al. Sci Rep. 2022;12(1):543.',
    url: pubmed(35017619),
    use: 'Charred tissue caught fire far more easily.',
  },
  {
    id: 'osha-laser',
    short: 'OSHA, lasers',
    topic: 'room',
    title: 'OSHA Technical Manual, section III, chapter 6: laser hazards',
    citation: 'Occupational Safety and Health Administration.',
    url: 'https://www.osha.gov/otm/section-3-health-hazards/chapter-6',
    use: 'Which part of the eye each wavelength injures, and what goggles must state.',
  },
  {
    id: 'wamsley-2021',
    short: 'Wamsley',
    topic: 'room',
    title: 'The effects of aesthetic lasers on three study materials used for ocular protection',
    citation: 'Wamsley CE, Hoopman JE, Kenkel JM. Aesthet Surg J. 2021;41(12):NP1965-NP1971.',
    url: pubmed(33245324),
    use: 'Dry gauze over the eyes smoked or burned under a laser. Wet gauze did not.',
  },
  {
    id: 'dalupang-2001',
    short: 'Dalupang',
    topic: 'room',
    title:
      'Nd-YAG laser damage to metal and silicone endobronchial stents: delineation of margins of safety using an in vitro experimental model',
    citation: 'Dalupang JJ, Shanks TG, Colt HG. Chest. 2001;120(3):934-940.',
    url: pubmed(11555532),
    use: 'Covered metal stents were damaged at every power density tested.',
  },
  {
    id: 'colt-2006',
    short: 'Colt, argon and stents',
    topic: 'room',
    title:
      'In vitro study of the safety limits of bronchoscopic argon plasma coagulation in the presence of airway stents',
    citation: 'Colt HG, Crawford SW. Respirology. 2006;11(5):643-647.',
    url: pubmed(16916340),
    use: 'Which stents argon plasma damaged at 21, 40 and 100% oxygen.',
  },
  {
    id: 'zhang-j-2010',
    short: 'Zhang J',
    topic: 'room',
    title:
      'Effect of three interventional bronchoscopic methods on tracheal stenosis and the formation of granulation tissues in dogs',
    citation: 'Zhang J, Wang T, Wang J, et al. Chin Med J (Engl). 2010;123(5):621-627.',
    url: pubmed(20367992),
    use: 'Granulation around tracheal stents after argon plasma, mechanical injury and cryotherapy.',
  },
]

export const sources: CourseSources = { topics, references }
