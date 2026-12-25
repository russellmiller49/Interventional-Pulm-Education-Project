import type { CourseReference, CourseSources } from '@/features/procedure-course/course'

const topics = {
  standards: 'Reviews, books and standards',
  room: 'Lung collapse under anesthesia',
  heat: 'Bronchoscopic heat',
  cold: 'Bronchoscopic cryotherapy',
  field: 'Pulsed electric field',
  other: 'Other energies',
  compare: 'Radiation and the percutaneous route',
  imaging: 'Margin and follow-up scans',
  physics: 'Physiology of the zone',
}

const pubmed = (pmid: number) => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`

const references: CourseReference[] = [
  {
    id: 'revelo-2026',
    short: 'Revelo review',
    topic: 'standards',
    title: 'Bronchoscopic, image-guided ablation of peripheral lung tumors: a narrative review',
    citation:
      'Revelo AE, Keshishyan S, Chang ATC, et al. Ann Transl Med. 2026;14(6):94. doi:10.21037/atm-2026-0143.',
    url: 'https://doi.org/10.21037/atm-2026-0143',
    use: 'Selection, size and vessel rules, device settings, margin, follow-up and the place of ablation in trials.',
  },
  {
    id: 'ppip-2026',
    short: 'Principles and Practice of IP',
    topic: 'standards',
    title: 'Principles and Practice of Interventional Pulmonology, chapters 9, 11, 44, 60 and 61',
    citation: 'Springer, 2026. doi:10.1007/978-3-031-80466-3.',
    url: 'https://doi.org/10.1007/978-3-031-80466-3',
    use: 'Mechanisms, lethal temperatures, cone-beam CT technique, divergence and brachytherapy.',
  },
  {
    id: 'ahmed-2014',
    short: 'Working Group terminology',
    topic: 'standards',
    title:
      'Image-guided tumor ablation: standardization of terminology and reporting criteria, a 10-year update',
    citation:
      'Ahmed M, Solbiati L, Brace CL, et al. J Vasc Interv Radiol. 2014;25(11):1691-1705. doi:10.1016/j.jvir.2014.08.027.',
    url: pubmed(25442132),
    use: 'The six terms and the 5 to 10 mm margin.',
  },
  {
    id: 'paez-carpio-2021',
    short: 'Páez-Carpio review',
    topic: 'standards',
    title:
      'Image-guided percutaneous ablation for the treatment of lung malignancies: current state of the art',
    citation:
      'Páez-Carpio A, Gómez FM, Isus Olivé G, et al. Insights Imaging. 2021;12(1):57. doi:10.1186/s13244-021-00997-5.',
    url: pubmed(33914187),
    use: 'Percutaneous indications, implanted cardiac devices and follow-up schedule.',
  },
  {
    id: 'rangamuwa-2025',
    short: 'Rangamuwa review',
    topic: 'standards',
    title: 'Bronchoscopic ablation for non-small cell lung cancer',
    citation:
      'Rangamuwa K, Steinfort D. J Thorac Dis. 2025;17(12):11478-11487. doi:10.21037/jtd-2025-1849.',
    url: pubmed(41522099),
    use: 'Why paralysis is used during saline radiofrequency; limits of carbon dioxide cryotherapy.',
  },
  {
    id: 'sagar-ilocate-2020',
    short: 'I-LOCATE',
    topic: 'room',
    title:
      'Incidence and location of atelectasis developed during bronchoscopy under general anesthesia: the I-LOCATE trial',
    citation:
      'Sagar AS, Sabath BF, Eapen GA, et al. Chest. 2020;158(6):2658-2666. doi:10.1016/j.chest.2020.05.565.',
    url: pubmed(32561439),
    use: 'How often and how soon dependent lung collapses.',
  },
  {
    id: 'salahuddin-vespa-2022',
    short: 'VESPA',
    topic: 'room',
    title:
      'Ventilatory strategy to prevent atelectasis during bronchoscopy under general anesthesia: a multicenter randomized controlled trial',
    citation:
      'Salahuddin M, Sarkiss M, Sagar AS, et al. Chest. 2022;162(6):1393-1401. doi:10.1016/j.chest.2022.06.045.',
    url: pubmed(35803302),
    use: 'Recruitment, PEEP and lower FiO₂ against collapse.',
  },
  {
    id: 'bhadra-2024',
    short: 'Lung navigation ventilation protocol',
    topic: 'room',
    title:
      'High tidal volume, high positive end expiratory pressure and apneic breath hold strategies (lung navigation ventilation protocol) with cone beam computed tomography bronchoscopic biopsy of peripheral lung lesions: results in 100 patients',
    citation:
      'Bhadra K, Baleeiro C, Patel S, et al. J Bronchology Interv Pulmonol. 2024;31(2):105-116. doi:10.1097/LBR.0000000000000938.',
    url: pubmed(37459049),
    use: 'Higher PEEP for lower-lobe targets, tube size and breath-holds.',
  },
  {
    id: 'lau-navablate-2024',
    short: 'NAVABLATE',
    topic: 'heat',
    title: 'Transbronchial microwave ablation of peripheral lung tumors: the NAVABLATE study',
    citation:
      'Lau KKW, Lau RWH, Baranowski R, et al. J Bronchology Interv Pulmonol. 2024;31(2):165-174. doi:10.1097/LBR.0000000000000950.',
    url: pubmed(37747275),
    use: 'Microwave settings, margins, spins, procedure time and all events.',
  },
  {
    id: 'chan-30-2021',
    short: 'Chan, first 30 cases',
    topic: 'heat',
    title:
      'Transbronchial microwave ablation of lung nodules with electromagnetic navigation bronchoscopy guidance: a novel technique and initial experience with 30 cases',
    citation:
      'Chan JWY, Lau RWH, Ngai JCL, et al. Transl Lung Cancer Res. 2021;10(4):1608-1622. doi:10.21037/tlcr-20-1231.',
    url: pubmed(34012778),
    use: 'Predicted against measured zones, tissue contraction, the 10-minute scan and volume over a year.',
  },
  {
    id: 'chan-many-2023',
    short: 'Chan, several nodules',
    topic: 'heat',
    title:
      'Concomitant electromagnetic navigation transbronchial microwave ablation of multiple lung nodules is safe, time-saving, and cost-effective',
    citation:
      'Chan JWY, Lau RWH, Chang ATC, et al. JTCVS Tech. 2023;22:265-272. doi:10.1016/j.xjtc.2023.07.027.',
    url: pubmed(38152171),
    use: 'Several nodules in one session.',
  },
  {
    id: 'pritchett-2023',
    short: 'Pritchett',
    topic: 'heat',
    title:
      'Novel image-guided flexible-probe transbronchial microwave ablation for stage 1 lung cancer',
    citation:
      'Pritchett MA, Reisenauer JS, Kern R, et al. Respiration. 2023;102(3):182-193. doi:10.1159/000528820.',
    url: pubmed(36652940),
    use: 'The late death on day 15, and advice to stop when bleeding hides the view.',
  },
  {
    id: 'wang-2025',
    short: 'Wang, two routes',
    topic: 'heat',
    title:
      'Comparative study of bronchoscopic and CT-guided percutaneous microwave ablation for inoperable non-small cell lung cancer',
    citation:
      'Wang F, Yang B, Zhang X, et al. Transl Lung Cancer Res. 2025;14(9):3529-3541. doi:10.21037/tlcr-2025-277.',
    url: pubmed(41133001),
    use: 'Control and complications by route.',
  },
  {
    id: 'chang-bpf-2026',
    short: 'Chang, fistula',
    topic: 'heat',
    title:
      'Post-transbronchial microwave ablation bronchopleural fistula: a case series and unique insight',
    citation:
      'Chang ATC, Cho CSY, Chan JWY, et al. Eur J Cardiothorac Surg. 2026;68(Suppl 1):i68-i75. doi:10.1093/ejcts/ezaf456.',
    url: pubmed(42102250),
    use: 'How often, how far from the pleura, and valves as treatment.',
  },
  {
    id: 'zhong-rfii-2025',
    short: 'BRONC-RFII',
    topic: 'heat',
    title:
      'Safety and efficacy of a novel transbronchial radiofrequency ablation system for lung tumours: one year follow-up from the first multi-centre large-scale clinical trial (BRONC-RFII)',
    citation:
      'Zhong C, Chen E, Su Z, et al. Respirology. 2025;30(1):51-61. doi:10.1111/resp.14822.',
    url: pubmed(39197870),
    use: 'Radiofrequency settings, complete ablation by size and time, vessels, and the fatal hemoptysis.',
  },
  {
    id: 'hong-2025',
    short: 'Hong',
    topic: 'heat',
    title:
      'Safety and efficacy of transbronchial radiofrequency ablation for stage IA peripheral lung cancer: a retrospective cohort study',
    citation:
      'Hong S, Ye L, Chen J, et al. Transl Lung Cancer Res. 2025;14(7):2736-2746. doi:10.21037/tlcr-2025-486.',
    url: pubmed(40799416),
    use: 'Control with cone-beam CT against fluoroscopy.',
  },
  {
    id: 'power-nct05299606',
    short: 'POWER protocol',
    topic: 'heat',
    title:
      'Study of bronchoscopic microwave ablation with the NEUWAVE FLEX system (POWER), protocol and results',
    citation: 'ClinicalTrials.gov NCT05299606. Protocol version 2.0, 2022.',
    url: 'https://clinicaltrials.gov/study/NCT05299606',
    use: 'Margin grades, stopping drugs that affect bleeding, stop rules and exclusions.',
  },
  {
    id: 'xu-mwa-2025',
    short: 'Xu, robotic microwave',
    topic: 'heat',
    title:
      'Shape-sensing robotic-assisted bronchoscopic microwave ablation for primary and metastatic pulmonary nodules: retrospective case series',
    citation:
      'Xu L, Miller R, Zhao M, et al. Diagnostics (Basel). 2025;15(24). doi:10.3390/diagnostics15243248.',
    url: pubmed(41464247),
    use: 'Robotic workflow, repeat applications and the first weeks on CT.',
  },
  {
    id: 'gu-2024',
    short: 'Gu, nitrogen probe',
    topic: 'cold',
    title:
      'Transbronchial cryoablation in peripheral lung parenchyma with a novel thin cryoprobe and initial clinical testing',
    citation:
      'Gu C, Yuan H, Yang C, et al. Thorax. 2024;79(7):633-643. doi:10.1136/thorax-2023-220227.',
    url: pubmed(38242710),
    use: 'Freeze cycles, temperatures, and the distance between visible ice and dead tissue.',
  },
  {
    id: 'xu-cryo-2026',
    short: 'Xu, robotic cryo',
    topic: 'cold',
    title:
      'Shape-sensing robotic-assisted bronchoscopic cryoablation for primary and metastatic pulmonary nodules: feasibility, safety, and early outcomes',
    citation: 'Xu L, Gu W, Zhao M, et al. Respiration. 2026. doi:10.1159/000551795.',
    url: pubmed(41911076),
    use: '14 patients treated with a carbon dioxide probe.',
  },
  {
    id: 'tsay-2025',
    short: 'Tsay',
    topic: 'cold',
    title:
      'A phase I dose-escalation clinical trial of bronchoscopic cryoimmunotherapy in advanced-stage NSCLC',
    citation:
      'Tsay JJ, Velez A, Collazo D, et al. JTO Clin Res Rep. 2025;6(8):100849. doi:10.1016/j.jtocrr.2025.100849.',
    url: pubmed(40678346),
    use: 'Blood cytokines and T cells after a short freeze.',
  },
  {
    id: 'jimenez-2025',
    short: 'Jimenez, treat and resect',
    topic: 'field',
    title:
      'Safety and feasibility of pulsed electric field ablation for early-stage non-small cell lung cancer prior to surgical resection',
    citation:
      'Jimenez M, Flandes J, van der Heijden EHFM, et al. J Surg Oncol. 2025;131(8):1529-1542. doi:10.1002/jso.28110.',
    url: pubmed(40152831),
    use: 'What one activation is, and what the resected tumor shows.',
  },
  {
    id: 'hunter-2025',
    short: 'Hunter, sensitive structures',
    topic: 'field',
    title:
      'Pulsed electric field ablation safety and characterization near sensitive structures in lung: a preclinical and clinical case series study',
    citation:
      'Hunter DW, Krimsky W, Meyerhoff RR, et al. J Thorac Dis. 2025;17(6):3689-3701. doi:10.21037/jtd-2024-1976.',
    url: pubmed(40688311),
    use: 'Zone size in pig lung, and treatment close to vessels and airways.',
  },
  {
    id: 'jimenez-tls-2026',
    short: 'Jimenez, lymphoid follicles',
    topic: 'field',
    title:
      'Pulsed electric field ablation reprograms tumor immunity and stimulates germinal center formation in tertiary lymphoid structures in patients with non-small cell lung cancer',
    citation:
      'Jimenez M, Hatton BA, Moreno-Gonzalez A, et al. Clin Cancer Res. 2026;32(17):3830-3848. doi:10.1158/1078-0432.CCR-25-3847.',
    url: pubmed(42307634),
    use: 'Follicles in ablated and biopsied tumors.',
  },
  {
    id: 'moreno-gonzalez-2025',
    short: 'Moreno-Gonzalez',
    topic: 'field',
    title:
      'Six-month local control rates and immune responses after pulsed electric field ablation in metastatic cancer',
    citation:
      'Moreno-Gonzalez A, Nafie EHO, Pastori C, et al. Cancers (Basel). 2025;17(21). doi:10.3390/cancers17213495.',
    url: pubmed(41228287),
    use: 'Response on CT at 6 months and antibodies in blood.',
  },
  {
    id: 'moore-2025',
    short: 'Moore',
    topic: 'field',
    title: 'Early experience with PEF in the setting of recalcitrant stage IV lung cancer',
    citation:
      'Moore WH, Silk M, Bhattacharji P, et al. Lung Cancer. 2025;204:108575. doi:10.1016/j.lungcan.2025.108575.',
    url: pubmed(40409026),
    use: 'Survival against matched patients.',
  },
  {
    id: 'mahmood-2026',
    short: 'Mahmood',
    topic: 'field',
    title:
      'Safety and efficacy of bronchoscopic pulsed electric field ablation for lung cancer and metastases',
    citation:
      'Mahmood K, Giovacchini CX, Mullikin TC, et al. JTO Clin Res Rep. 2026;7(8):100983. doi:10.1016/j.jtocrr.2026.100983.',
    url: pubmed(42433333),
    use: 'Growth after pulsed field.',
  },
  {
    id: 'reisenauer-vigor-2026',
    short: 'VIGOR',
    topic: 'field',
    title:
      'Safety and pathologic response of neoadjuvant pulsed electric field ablation and systemic therapy in early-stage resectable lung cancer: case series',
    citation:
      'Reisenauer JS, DiBardino DM, Criner GJ, et al. J Thorac Dis. 2026;18(6):669. doi:10.21037/jtd-2026-1-0299.',
    url: pubmed(42444954),
    use: 'Pulsed field with chemo-immunotherapy before surgery.',
  },
  {
    id: 'galvanize-inumi',
    short: 'INUMI Flex brochure',
    topic: 'field',
    title: 'Aliya system and INUMI Flex needle, product brochure MKG-00394 Rev C',
    citation: 'Galvanize Therapeutics.',
    url: 'https://galvanizetx.com/',
    use: 'Size of one standard activation.',
  },
  {
    id: 'fda-k253826',
    short: 'FDA clearance, Aliya EX',
    topic: 'field',
    title: '510(k) summary K253826',
    citation: 'US Food and Drug Administration, 2026.',
    url: 'https://www.accessdata.fda.gov/cdrh_docs/pdf25/K253826.pdf',
    use: 'What the clearance names: soft tissue.',
  },
  {
    id: 'fda-k163118',
    short: 'FDA clearance, NeuWave Flex',
    topic: 'heat',
    title: '510(k) summary K163118',
    citation: 'US Food and Drug Administration, 2017.',
    url: 'https://www.accessdata.fda.gov/cdrh_docs/pdf16/K163118.pdf',
    use: 'What the clearance names: soft tissue.',
  },
  {
    id: 'bansal-2023',
    short: 'Bansal',
    topic: 'other',
    title: 'Safety and feasibility of photodynamic therapy for ablation of peripheral lung tumors',
    citation:
      'Bansal S, Bechara RI, Patel JD, et al. J Bronchology Interv Pulmonol. 2023;30(2):135-143. doi:10.1097/LBR.0000000000000889.',
    url: pubmed(35968968),
    use: 'Photodynamic dose and response.',
  },
  {
    id: 'casal-2018',
    short: 'Casal',
    topic: 'other',
    title:
      'Bronchoscopic laser interstitial thermal therapy: an experimental study in normal porcine lung parenchyma',
    citation:
      'Casal RF, Walsh G, McArthur M, et al. J Bronchology Interv Pulmonol. 2018;25(4):322-329. doi:10.1097/LBR.0000000000000501.',
    url: pubmed(29771774),
    use: 'Laser zones in pigs.',
  },
  {
    id: 'steinfort-2021',
    short: 'Steinfort',
    topic: 'other',
    title:
      'Bronchoscopic thermal vapour ablation for localized cancer lesions of the lung: a clinical feasibility treat-and-resect study',
    citation:
      'Steinfort DP, Christie M, Antippa P, et al. Respiration. 2021;100(5):432-442. doi:10.1159/000514109.',
    url: pubmed(33730740),
    use: 'Vapor before resection.',
  },
  {
    id: 'rangamuwa-pdl1-2021',
    short: 'Rangamuwa, PD-L1',
    topic: 'other',
    title:
      'Increase in tumour PD-L1 expression in non-small cell lung cancer following bronchoscopic thermal vapour ablation',
    citation:
      'Rangamuwa K, Leong T, Bozinovski S, et al. Transl Lung Cancer Res. 2021;10(6):2858-2864. doi:10.21037/tlcr-21-76.',
    url: pubmed(34295683),
    use: 'PD-L1 in tumor injured by vapor.',
  },
  {
    id: 'yoon-2021',
    short: 'Yoon',
    topic: 'other',
    title:
      'Outcomes with multi-disciplinary management of central lung tumors with CT-guided percutaneous high dose rate brachyablation',
    citation:
      'Yoon SM, Suh R, Abtin F, et al. Radiat Oncol. 2021;16(1):99. doi:10.1186/s13014-021-01826-1.',
    url: pubmed(34098977),
    use: 'High-dose-rate brachytherapy through the chest wall.',
  },
  {
    id: 'timmerman-2010',
    short: 'RTOG 0236',
    topic: 'compare',
    title: 'Stereotactic body radiation therapy for inoperable early stage lung cancer',
    citation:
      'Timmerman R, Paulus R, Galvin J, et al. JAMA. 2010;303(11):1070-1076. doi:10.1001/jama.2010.261.',
    url: pubmed(20233825),
    use: 'The comparison every ablation series has to meet.',
  },
  {
    id: 'palma-2024',
    short: 'ASPIRE-ILD',
    topic: 'compare',
    title:
      'Stereotactic radiation therapy in early non-small cell lung cancer and interstitial lung disease: a nonrandomized clinical trial',
    citation:
      'Palma DA, Bahig H, Hope A, et al. JAMA Oncol. 2024;10(5):575-582. doi:10.1001/jamaoncol.2023.7269.',
    url: pubmed(38451491),
    use: 'Control and deaths after radiation in fibrotic lung.',
  },
  {
    id: 'dupuy-2015',
    short: 'ACOSOG Z4033',
    topic: 'compare',
    title:
      'Radiofrequency ablation of stage IA non-small cell lung cancer in medically inoperable patients: results from the American College of Surgeons Oncology Group Z4033 (Alliance) trial',
    citation:
      'Dupuy DE, Fernando HC, Hillman S, et al. Cancer. 2015;121(19):3491-3498. doi:10.1002/cncr.29507.',
    url: pubmed(26096694),
    use: 'Percutaneous radiofrequency at 1 and 2 years.',
  },
  {
    id: 'yuan-2019',
    short: 'Yuan meta-analysis',
    topic: 'compare',
    title:
      'A meta-analysis of clinical outcomes after radiofrequency ablation and microwave ablation for lung cancer and pulmonary metastases',
    citation:
      'Yuan Z, Wang Y, Zhang J, et al. J Am Coll Radiol. 2019;16(3):302-314. doi:10.1016/j.jacr.2018.10.012.',
    url: pubmed(30642784),
    use: 'Pneumothorax after the percutaneous route.',
  },
  {
    id: 'kashima-2011',
    short: 'Kashima',
    topic: 'compare',
    title:
      'Complications after 1000 lung radiofrequency ablation sessions in 420 patients: a single center’s experiences',
    citation:
      'Kashima M, Yamakado K, Takaki H, et al. AJR Am J Roentgenol. 2011;197(4):W576-W580. doi:10.2214/AJR.11.6408.',
    url: pubmed(21940529),
    use: 'Deaths and rare injuries after the percutaneous route.',
  },
  {
    id: 'gao-2018',
    short: 'Gao',
    topic: 'imaging',
    title:
      'Micropapillary and/or solid histologic subtype based on pre-treatment biopsy predicts local recurrence after thermal ablation of lung adenocarcinoma',
    citation:
      'Gao S, Stein S, Petre EN, et al. Cardiovasc Intervent Radiol. 2018;41(2):253-259. doi:10.1007/s00270-017-1760-8.',
    url: pubmed(28770314),
    use: 'Histologic pattern and recurrence.',
  },
  {
    id: 'wang-margin-2026',
    short: 'Wang, margin',
    topic: 'imaging',
    title:
      'CT-based radiomics and ablation margin quantification for predicting local tumor progression in stage I NSCLC after radiofrequency ablation',
    citation:
      'Wang S, Lyu T, Zhang Z, et al. iScience. 2026;29(9):117406. doi:10.1016/j.isci.2026.117406.',
    url: pubmed(42741385),
    use: 'How much a 5 mm margin is worth, and how often it is missed.',
  },
  {
    id: 'hasegawa-2023',
    short: 'Hasegawa',
    topic: 'imaging',
    title:
      'Impact of the ablative margin on local tumor progression after radiofrequency ablation for lung metastases from colorectal carcinoma: supplementary analysis of a phase II trial (MLCSG-0802)',
    citation:
      'Hasegawa T, Takaki H, Kodama H, et al. J Vasc Interv Radiol. 2023;34(1):31-37. doi:10.1016/j.jvir.2022.08.032.',
    url: pubmed(36209996),
    use: 'Margins of 2 mm and more in colorectal metastases.',
  },
  {
    id: 'chheang-2013',
    short: 'Chheang',
    topic: 'imaging',
    title: 'Imaging features following thermal ablation of lung malignancies',
    citation:
      'Chheang S, Abtin F, Guteirrez A, et al. Semin Intervent Radiol. 2013;30(2):157-168. doi:10.1055/s-0033-1342957.',
    url: pubmed(24436532),
    use: 'Normal and abnormal scans after heat and cryo.',
  },
  {
    id: 'yamamoto-2005',
    short: 'Yamamoto',
    topic: 'imaging',
    title:
      'Radiofrequency ablation in a porcine lung model: correlation between CT and histopathologic findings',
    citation:
      'Yamamoto A, Nakamura K, Matsuoka T, et al. AJR Am J Roentgenol. 2005;185(5):1299-1306. doi:10.2214/AJR.04.0968.',
    url: pubmed(16247153),
    use: 'Ground glass looks larger than the dead tissue inside it.',
  },
  {
    id: 'cheng-2025',
    short: 'Cheng',
    topic: 'imaging',
    title:
      'Circulating tumor DNA detection for recurrence monitoring of stage I non-small cell lung cancer treated with microwave ablation',
    citation:
      'Cheng L, Xu S, Wang YF, et al. Thorac Cancer. 2025;16(2):e15534. doi:10.1111/1759-7714.15534.',
    url: pubmed(39825733),
    use: 'Tumor DNA in the blood ahead of the scan.',
  },
  {
    id: 'zhang-delayed-2026',
    short: 'Zhang, delayed margin',
    topic: 'imaging',
    title:
      'Case report: delayed appearance of the ablation margin after CT-guided microwave ablation of a solid pulmonary nodule',
    citation:
      'Zhang H, Zhu YH, Hong YE, et al. Front Med (Lausanne). 2026;13:1972087. doi:10.3389/fmed.2026.1972087.',
    url: pubmed(42774449),
    use: 'A halo that appeared at 30 hours.',
  },
  {
    id: 'vogl-2018',
    short: 'Vogl',
    topic: 'imaging',
    title:
      'A comparison between 915 MHz and 2450 MHz microwave ablation systems for the treatment of small diameter lung metastases',
    citation:
      'Vogl TJ, Roman A, Nour-Eldin NA, et al. Diagn Interv Radiol. 2018;24(1):31-37. doi:10.5152/dir.2018.17017.',
    url: pubmed(29317376),
    use: 'Tumor beside a vessel progresses more often.',
  },
  {
    id: 'anai-2006',
    short: 'Anai',
    topic: 'physics',
    title:
      'Effects of blood flow and/or ventilation restriction on radiofrequency coagulation size in the lung: an experimental study in swine',
    citation:
      'Anai H, Uchida BT, Pavcnik D, et al. Cardiovasc Intervent Radiol. 2006;29(5):838-845. doi:10.1007/s00270-005-0217-7.',
    url: pubmed(16779691),
    use: 'Zones with the bronchus and artery blocked.',
  },
  {
    id: 'carberry-2017',
    short: 'Carberry',
    topic: 'physics',
    title:
      'Microwave ablation of the lung in a porcine model: vessel diameter predicts pulmonary artery occlusion',
    citation:
      'Carberry GA, Nocerino E, Cristescu MM, et al. Cardiovasc Intervent Radiol. 2017;40(10):1609-1616. doi:10.1007/s00270-017-1689-y.',
    url: pubmed(28497186),
    use: 'Which arteries stay open during microwave.',
  },
  {
    id: 'kodama-2019',
    short: 'Kodama',
    topic: 'physics',
    title:
      'Temporal evaluation of the microwave ablation zone and comparison of CT and gross sizes during the first month post-ablation in swine lung',
    citation:
      'Kodama H, Ueshima E, Howk K, et al. Diagn Interv Imaging. 2019;100(5):279-285. doi:10.1016/j.diii.2018.10.008.',
    url: pubmed(30581098),
    use: 'Growth of the zone in the first week, in pigs.',
  },
]

export const sources: CourseSources = { topics, references }
