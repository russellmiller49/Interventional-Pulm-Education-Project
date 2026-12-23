export type TracheostomyTopic =
  | 'guidance'
  | 'timing'
  | 'technique'
  | 'anatomy'
  | 'complications'
  | 'care'

export interface TracheostomyReference {
  id: string
  /** Short form for a numbers table: "ANZICS consensus". */
  short: string
  topic: TracheostomyTopic
  title: string
  citation: string
  url: string
  /** What this module takes from it. */
  use: string
}

export const tracheostomyTopics: Record<TracheostomyTopic, string> = {
  guidance: 'Guidelines and consensus',
  timing: 'Who and when',
  technique: 'Technique and guidance',
  anatomy: 'Anatomy and tube fit',
  complications: 'Complications',
  care: 'Care, speech and decannulation',
}

const pubmed = (pmid: number) => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`

export const tracheostomyReferences: TracheostomyReference[] = [
  {
    id: 'trouillet-french-2018',
    short: 'French expert guideline',
    topic: 'guidance',
    title: 'Tracheotomy in the intensive care unit: guidelines from a French expert panel',
    citation:
      'Trouillet JL, Collange O, Belafia F, et al. Ann Intensive Care. 2018. doi:10.1186/s13613-018-0381-y.',
    url: pubmed(29546588),
    use: 'Timing, physiologic and coagulation limits, bronchoscopic and ultrasound guidance, cuff checks.',
  },
  {
    id: 'doshi-anzics-2026',
    short: 'ANZICS consensus',
    topic: 'guidance',
    title:
      'Percutaneous dilatational tracheostomy in adult intensive care: an ANZICS consensus statement',
    citation:
      'Doshi HP, Sundararajan K, Subramaniam A, et al. Anaesth Intensive Care. 2026. doi:10.1177/0310057X261500117.',
    url: pubmed(42989800),
    use: 'Puncture level, contraindications, stopping anticoagulants, confirmation and early dislodgement.',
  },
  {
    id: 'ics-standards-2014',
    short: 'UK Intensive Care Society',
    topic: 'guidance',
    title: 'Standards for the care of adult patients with a temporary tracheostomy',
    citation: 'Intensive Care Society. London, 2014.',
    url: 'https://ics.ac.uk/asset/E0B8C2B2-2B70-4A18-839EB859969DBB74',
    use: 'Endotracheal tube position for the puncture, first tube change, cuff ceiling, capnography.',
  },
  {
    id: 'mcgrath-ntsp-2012',
    short: 'National Tracheostomy Safety Project',
    topic: 'guidance',
    title:
      'Multidisciplinary guidelines for the management of tracheostomy and laryngectomy airway emergencies',
    citation:
      'McGrath BA, Bates L, Atkinson D, Moore JA. Anaesthesia. 2012;67(9):1025-1041. doi:10.1111/j.1365-2044.2012.07217.x.',
    url: pubmed(22731935),
    use: 'The order of actions for a blocked or displaced tube, and the separate laryngectomy pathway.',
  },
  {
    id: 'medrinal-consensus-2026',
    short: 'French care and weaning consensus',
    topic: 'guidance',
    title:
      'Expert consensus-based clinical practice guidelines for care and weaning procedures in tracheostomized ICU patients',
    citation:
      'Medrinal C, Delemazure J, Billard M, et al. Ann Intensive Care. 2026;16:100045. doi:10.1016/j.aicoj.2026.100045.',
    url: pubmed(41859564),
    use: 'Cuff pressure range, cuff deflation and speaking valves, steps toward decannulation.',
  },
  {
    id: 'mitchell-consensus-2013',
    short: 'AAO-HNS consensus',
    topic: 'guidance',
    title: 'Clinical consensus statement: tracheostomy care',
    citation:
      'Mitchell RB, Hussey HM, Setzen G, et al. Otolaryngol Head Neck Surg. 2013;148(1):6-20. doi:10.1177/0194599812460376.',
    url: pubmed(22990518),
    use: 'Bedside equipment, tube changes and decannulation prerequisites.',
  },
  {
    id: 'young-tracman-2013',
    short: 'TracMan',
    topic: 'timing',
    title:
      'Effect of early vs late tracheostomy placement on survival in patients receiving mechanical ventilation',
    citation:
      'Young D, Harrison DA, Cuthbertson BH, Rowan K; TracMan Collaborators. JAMA. 2013. doi:10.1001/jama.2013.5154.',
    url: pubmed(23695482),
    use: 'Mortality with early and late tracheostomy, and how often the late group needed one.',
  },
  {
    id: 'bosel-setpoint2-2022',
    short: 'SETPOINT2',
    topic: 'timing',
    title:
      'Effect of early vs standard approach to tracheostomy on functional outcome at 6 months in severe stroke',
    citation: 'Bösel J, Niesen WD, Salih F, et al. JAMA. 2022. doi:10.1001/jama.2022.4798.',
    url: pubmed(35506515),
    use: 'Functional outcome after early tracheostomy in severe stroke.',
  },
  {
    id: 'chorath-timing-2021',
    short: 'Chorath meta-analysis',
    topic: 'timing',
    title:
      'Association of early vs late tracheostomy placement with pneumonia and ventilator days in critically ill patients',
    citation:
      'Chorath K, Hoang A, Rajasekaran K, Moreira A. JAMA Otolaryngol Head Neck Surg. 2021. doi:10.1001/jamaoto.2021.0025.',
    url: pubmed(33704354),
    use: 'Pooled effect of early placement on pneumonia, ICU days and mortality.',
  },
  {
    id: 'brass-cochrane-2016',
    short: 'Cochrane review',
    topic: 'timing',
    title: 'Percutaneous techniques versus surgical techniques for tracheostomy',
    citation:
      'Brass P, Hellmich M, Ladra A, Ladra J, Wrzosek A. Cochrane Database Syst Rev. 2016. doi:10.1002/14651858.CD008045.pub2.',
    url: pubmed(27437615),
    use: 'Wound infection, scarring and bleeding with percutaneous and surgical tracheostomy.',
  },
  {
    id: 'ghattas-pdt-2021',
    short: 'Ghattas review',
    topic: 'technique',
    title: 'State of the art: percutaneous tracheostomy in the intensive care unit',
    citation:
      'Ghattas C, Alsunaid S, Pickering EM, Holden VK. J Thorac Dis. 2021;13(8):5261-5276. doi:10.21037/jtd-19-4121.',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8411160/',
    use: 'Order of steps, incision and the accepted clock-face window for the needle.',
  },
  {
    id: 'rashid-pdt-2017',
    short: 'Rashid review',
    topic: 'technique',
    title: 'Percutaneous tracheostomy: a comprehensive review',
    citation: 'Rashid AO, Islam S. J Thorac Dis. 2017. doi:10.21037/jtd.2017.09.33.',
    url: pubmed(29214070),
    use: 'Vertical midline incision and single-dilator technique.',
  },
  {
    id: 'cook-blue-rhino',
    short: 'Cook procedural guide',
    topic: 'technique',
    title: 'Blue Rhino G2-Multi percutaneous tracheostomy introducer: procedural guide',
    citation: 'Cook Medical. 2026.',
    url: 'https://www.cookmedical.com/critical-care/?p=3361',
    use: 'Dilator sizes and marks, wire and guiding catheter positions, and the check that the tube has not been pierced.',
  },
  {
    id: 'anon-fibertrach-2026',
    short: 'FIBERTRACH',
    topic: 'technique',
    title: 'Fiberoptic bronchoscopy monitoring during percutaneous dilatational tracheostomy',
    citation:
      'Añón JM, Figueira JC, Civantos B, et al. Crit Care Med. 2026. doi:10.1097/CCM.0000000000007078.',
    url: pubmed(41757863),
    use: 'Randomized comparison of placement with and without bronchoscopy.',
  },
  {
    id: 'dong-bronchoscopy-2026',
    short: 'Dong meta-analysis',
    topic: 'technique',
    title:
      'Percutaneous dilatational tracheostomy with versus without bronchoscopic guidance: a systematic review and meta-analysis',
    citation: 'Dong X, Guan X, Zhu Y. BMC Anesthesiol. 2026. doi:10.1186/s12871-026-03759-2.',
    url: pubmed(41845239),
    use: 'Pooled effect of bronchoscopy on bleeding, misplacement and back-wall injury.',
  },
  {
    id: 'gobatto-trachus-2016',
    short: 'TRACHUS',
    topic: 'technique',
    title:
      'Ultrasound-guided versus bronchoscopy-guided percutaneous dilational tracheostomy in critically ill patients',
    citation:
      'Gobatto ALN, Besen BAMP, Tierno PFGMM, et al. Intensive Care Med. 2016. doi:10.1007/s00134-016-4218-6.',
    url: pubmed(26831676),
    use: 'Ultrasound guidance was not inferior to bronchoscopic guidance.',
  },
  {
    id: 'turbpaiboon-airway-2024',
    short: 'Turbpaiboon cadaver study',
    topic: 'anatomy',
    title:
      'Characteristics of lower airway parameters in an adult Asian population related to endotracheal tube design',
    citation:
      'Turbpaiboon C, Kasemassawachanont A, Wankijcharoen J, et al. Sci Rep. 2024. doi:10.1038/s41598-024-56504-5.',
    url: pubmed(38480779),
    use: 'Distance from the vocal cords to the lower edge of the cricoid.',
  },
  {
    id: 'kamel-trachea-2009',
    short: 'Kamel morphometry',
    topic: 'anatomy',
    title: 'In vivo and in vitro morphometry of the human trachea',
    citation: 'Kamel KS, Lau G, Stringer MD. Clin Anat. 2009. doi:10.1002/ca.20815.',
    url: pubmed(19544298),
    use: 'Length of the trachea and number of rings used for the 3D neck.',
  },
  {
    id: 'dover-cricothyroid-1996',
    short: 'Dover anatomy',
    topic: 'anatomy',
    title:
      'The dimensions and vascular anatomy of the cricothyroid membrane: relevance to emergent surgical airway access',
    citation:
      'Dover K, Howdieshell TR, Colborn GL. Clin Anat. 1996. doi:10.1002/(SICI)1098-2353(1996)9:5<291::AID-CA1>3.0.CO;2-G.',
    url: pubmed(8842535),
    use: 'Height of the cricothyroid membrane used for the 3D neck.',
  },
  {
    id: 'zhao-innominate-2023',
    short: 'Zhao cadaver study',
    topic: 'anatomy',
    title:
      'Anatomical relationship between the brachiocephalic trunk and the trachea and the clinical implications',
    citation:
      'Zhao J, Wang R, Nie Z, et al. J South Med Univ. 2023. doi:10.12122/j.issn.1673-4254.2023.06.12.',
    url: pubmed(37439169),
    use: 'How many tracheal rings lie above the innominate artery.',
  },
  {
    id: 'sagiv-innominate-2019',
    short: 'Sagiv CT study',
    topic: 'anatomy',
    title:
      'Imaging of the age-related anatomical relationship between the innominate artery and the trachea',
    citation:
      'Sagiv D, Hadad L, Eyal A, et al. Eur Arch Otorhinolaryngol. 2019. doi:10.1007/s00405-019-05474-w.',
    url: pubmed(31111253),
    use: 'Distance from the cricoid to the innominate artery on CT.',
  },
  {
    id: 'walker-depth-2012',
    short: 'Walker CT study',
    topic: 'anatomy',
    title:
      'Anthropometric measurements: effect of CT depth of pretracheal soft tissue on tracheotomy tube selection',
    citation:
      'Walker RN, Alexander IJ, Sartorius JA, Morris RE. AJNR Am J Neuroradiol. 2012. doi:10.3174/ajnr.A2823.',
    url: pubmed(22173752),
    use: 'Skin-to-trachea distance at which a longer tube becomes likely.',
  },
  {
    id: 'beiderlinden-bleeding-2007',
    short: 'Beiderlinden',
    topic: 'complications',
    title:
      'Risk factors associated with bleeding during and after percutaneous dilational tracheostomy',
    citation:
      'Beiderlinden M, Eikermann M, Lehmann N, et al. Anaesthesia. 2007. doi:10.1111/j.1365-2044.2007.04979.x.',
    url: pubmed(17381569),
    use: 'Bleeding with a low platelet count or a long aPTT.',
  },
  {
    id: 'dollner-stenosis-2002',
    short: 'Dollner follow-up',
    topic: 'complications',
    title: 'Long-term outcome after Griggs tracheostomy',
    citation:
      'Dollner R, Verch M, Schweiger P, et al. J Otolaryngol. 2002. doi:10.2310/7070.2002.34489.',
    url: pubmed(12593553),
    use: 'Of 38 patients scoped later, 34 had some narrowing, nearly all mild and silent. It was least common with a puncture between rings 1 and 2 and no fractured ring.',
  },
  {
    id: 'higgins-ring-2009',
    short: 'Higgins follow-up',
    topic: 'complications',
    title:
      'Follow-up of patients with tracheal ring fractures secondary to antegrade percutaneous dilational tracheostomy',
    citation:
      'Higgins D, Bunker N, Kinnear J. Eur J Anaesthesiol. 2009. doi:10.1097/EJA.0b013e328318c741.',
    url: pubmed(19142089),
    use: 'The opposing finding: 16 ring fractures in 207 patients, none with stenosis at follow-up.',
  },
  {
    id: 'simon-death-2013',
    short: 'Simon systematic review',
    topic: 'complications',
    title:
      'Death after percutaneous dilatational tracheostomy: a systematic review and analysis of risk factors',
    citation: 'Simon M, Metschke M, Braune SA, et al. Crit Care. 2013. doi:10.1186/cc13085.',
    url: pubmed(24168826),
    use: 'How often patients die from the procedure, and of what.',
  },
  {
    id: 'das-events-2012',
    short: 'Das national survey',
    topic: 'complications',
    title: 'Tracheotomy-related catastrophic events: results of a national survey',
    citation: 'Das P, Zhu H, Shah RK, et al. Laryngoscope. 2012. doi:10.1002/lary.22453.',
    url: pubmed(22183626),
    use: 'Most catastrophic events happen after the first week.',
  },
  {
    id: 'grant-tif-2006',
    short: 'Grant review',
    topic: 'complications',
    title:
      'Tracheo-innominate artery fistula after percutaneous tracheostomy: three case reports and a clinical review',
    citation:
      'Grant CA, Dempsey G, Harrison J, Jones T. Br J Anaesth. 2006. doi:10.1093/bja/aei282.',
    url: pubmed(16299043),
    use: 'When the fistula appears and how bleeding is controlled by hand.',
  },
  {
    id: 'joshi-tif-2025',
    short: 'Joshi systematic review',
    topic: 'complications',
    title:
      'Tracheo-innominate artery fistula: a systematic review of diagnostic and management strategies',
    citation:
      'Joshi KD, Singh A, Singh DK, et al. Otolaryngol Head Neck Surg. 2025. doi:10.1002/ohn.1333.',
    url: pubmed(40504067),
    use: 'Sentinel bleeding, cuff overinflation and yield of bronchoscopy in 148 cases.',
  },
  {
    id: 'blakeman-aarc-2022',
    short: 'AARC suctioning guideline',
    topic: 'care',
    title: 'AARC clinical practice guidelines: artificial airway suctioning',
    citation:
      'Blakeman TC, Scott JB, Yoder MA, Capellari E, Strickland SL. Respir Care. 2022;67(2):258-271. doi:10.4187/respcare.09548.',
    url: pubmed(35078900),
    use: 'When and how to suction.',
  },
  {
    id: 'mussa-aarc-2021',
    short: 'AARC tracheostomy guideline',
    topic: 'care',
    title:
      'AARC clinical practice guideline: management of adult patients with tracheostomy in the acute care setting',
    citation:
      'Mussa CC, Gomaa D, Rowley DD, et al. Respir Care. 2021;66(1):156-169. doi:10.4187/respcare.08206.',
    url: pubmed(32962998),
    use: 'Tracheostomy teams, care bundles and a protocol for weaning and decannulation.',
  },
  {
    id: 'ntsp-speaking-valve',
    short: 'NTSP valve guidance',
    topic: 'care',
    title: 'One-way valves and ventilators',
    citation: 'National Tracheostomy Safety Project.',
    url: 'https://tracheostomy.org.uk/healthcare-staff/vocalisation/one-way-valves-and-ventilators',
    use: 'Cuff fully down before a one-way valve; valve off at the first sign of distress.',
  },
  {
    id: 'hernandez-decannulation-2020',
    short: 'Hernández trial',
    topic: 'care',
    title: 'High-flow oxygen with capping or suctioning for tracheostomy decannulation',
    citation:
      'Hernández Martínez G, Rodriguez ML, Vaquero MC, et al. N Engl J Med. 2020;383(11):1009-1017. doi:10.1056/NEJMoa2010834.',
    url: pubmed(32905673),
    use: 'Suction frequency compared with a 24-hour capping trial.',
  },
]

const byId = new Map(tracheostomyReferences.map((reference) => [reference.id, reference]))
export const getTracheostomyReference = (id: string) => byId.get(id)
