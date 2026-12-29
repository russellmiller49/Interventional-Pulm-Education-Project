import {
  boardReviewCategoryLabels,
  boardReviewChapters,
  type BoardReviewCategory,
} from '@/data/board-review'
import { allEbusTrainingModules } from '@/data/ebus-training'
import { cardiohelpEcmoPublicationStatus } from '@/features/cardiohelp-ecmo/content/deviceProfile'
import { baxterCrrtIsPublic, baxterCrrtReleaseStage } from '@/features/baxter-crrt/content'
import { mechanicalVentilationPublicationStatus } from '@/features/mechanical-ventilation/content/deviceProfiles'
import { localizeSearchText } from '@/i18n/handoff-search'
import type { ActiveLocale } from '@/i18n/locale'
import { isVisibleModulePath } from '@/lib/draft-modules'
import { listCreativeCommonsCategories } from '@/lib/creative-commons'

export interface SiteSearchResult {
  title: string
  description: string
  href: string
  section: string
  type: 'page' | 'board-review' | 'resource' | 'image-category'
  keywords?: readonly string[]
}

interface SiteSearchOptions {
  canViewDrafts?: boolean
  locale?: ActiveLocale
}

const localizedSearchOverrides: Partial<
  Record<
    ActiveLocale,
    Record<
      string,
      Partial<Pick<SiteSearchResult, 'description' | 'keywords' | 'section' | 'title'>>
    >
  >
> = {
  es: {
    '/resources': {
      title: 'Biblioteca de recursos',
      description:
        'Colección con pestañas de imágenes médicas Creative Commons y guías para clínicos constructores.',
      section: 'Recursos',
      keywords: ['recursos', 'guías', 'imágenes médicas', 'clinicos', 'docencia'],
    },
    '/resources/creative-commons': {
      title: 'Imágenes médicas Creative Commons',
      description:
        'Figuras médicas de licencia abierta de publicaciones revisadas por pares para uso educativo.',
      section: 'Recursos',
      keywords: ['imágenes', 'figuras', 'creative commons', 'presentaciones'],
    },
    '/board-prep': {
      title: 'Preparación IP Board',
      description:
        'Capítulos interactivos de repaso para preparación del examen de neumología intervencionista.',
      section: 'Aprendizaje',
      keywords: ['repaso', 'examen', 'capítulos', 'estudio', 'preguntas'],
    },
    '/journal-club-podcasts': {
      title: 'Podcasts de journal club',
      description:
        'Discusiones de audio sobre artículos de neumología intervencionista en inglés, español, mandarín, árabe y coreano.',
      section: 'Aprendizaje',
      keywords: ['podcast', 'journal club', 'artículos', 'español', 'mandarín'],
    },
    '/ebus-training': {
      title: 'Formación EBUS',
      description: 'Módulos abiertos de knobology, estaciones mediastínicas y simulador EBUS.',
      section: 'Formación EBUS',
      keywords: ['ebus', 'ultrasonido', 'mediastino', 'estaciones', 'simulador'],
    },
    '/tnm-9-staging': {
      title: 'Estadificación TNM-9',
      description:
        'Módulo independiente de estadificación de cáncer de pulmón con descriptores, grupos de estadio, mapa N y casos.',
      section: 'Estadificación',
      keywords: ['tnm', 'cáncer de pulmón', 'estadificación', 'mapa n'],
    },
    '/bronch-navigation-trainer': {
      title: 'Entrenador de navegación bronquial',
      description:
        'Simulador de navegación de TC a broncoscopio con decisiones de ramas, rutas objetivo y vistas virtuales.',
      section: 'Simulación',
      keywords: ['broncoscopía', 'navegación', 'tc', 'vía aérea', 'simulación'],
    },
    '/therapeutic-bronchoscopy': {
      title: 'Broncoscopia terapéutica',
      description:
        'Abrir una vía aérea central obstruida: resección mecánica, calor, frío, balones, stents, fuego en la vía aérea, sangrado, ocho casos y un simulador.',
      section: 'Broncoscopia',
      keywords: [
        'broncoscopia terapéutica',
        'obstrucción de la vía aérea central',
        'electrocauterio',
        'crioterapia',
        'dilatación con balón',
        'stents',
        'hemoptisis',
      ],
    },
    '/thermal-ablation': {
      title: 'Ablación térmica de la vía aérea',
      description:
        'Láser, electrocirugía y plasma de argón en 3D: qué hace el calor al tejido, laboratorio de láser, laboratorio de electrocirugía con las formas de onda de una consola VIO 3, seguridad contra incendios y para los ojos, marcapasos y desfibriladores, embolia gaseosa y ocho casos.',
      section: 'Simulación',
      keywords: ['ablación térmica', 'láser', 'electrocauterio', 'apc', 'vio 3', 'incendio'],
    },
    '/peripheral-ablation': {
      title: 'Ablación de tumores pulmonares periféricos',
      description:
        'Ablación broncoscópica en 3D: selección del paciente, cómo actúan la radiofrecuencia, las microondas, el frío y el campo eléctrico pulsado (PEF), laboratorio de la zona con efecto sumidero de calor, margen de 5 mm en la TC de haz cónico, complicaciones, seguimiento y ocho casos.',
      section: 'Simulación',
      keywords: [
        'ablación periférica',
        'rfa',
        'radiofrecuencia',
        'microondas',
        'crioablación',
        'campo eléctrico pulsado',
        'pef',
        'electroporación',
        'bola de hielo',
        'sumidero de calor',
        'margen de ablación',
      ],
    },
    '/pleural-procedures': {
      title: 'Procedimientos pleurales',
      description:
        'Enfermedad pleural, reconocimiento ecográfico, análisis de líquido pleural, neumotórax y drenajes.',
      section: 'Procedimientos pleurales',
      keywords: ['pleura', 'pleural', 'derrame', 'toracocentesis', 'ecografía', 'neumotórax'],
    },
    '/medical-thoracoscopy': {
      title: 'Toracoscopia médica',
      description:
        'Conduce un toracoscopio por un espacio pleural en 3D: puerto guiado por ecografía, exploración completa, biopsia pleural, talco, drenaje y complicaciones.',
      section: 'Procedimientos pleurales',
      keywords: ['toracoscopia', 'pleuroscopia', 'biopsia pleural', 'talco', 'pleurodesis'],
    },
    '/tracheostomy': {
      title: 'Traqueostomía',
      description:
        'Anatomía 3D del cuello, traqueostomía percutánea paso a paso, ecografía, cuidados del tubo, emergencias y decanulación.',
      section: 'Vía aérea',
      keywords: [
        'traqueostomía',
        'manguito',
        'válvula fonatoria',
        'decanulación',
        'succión',
        'percutánea',
      ],
    },
    '/airway-stent-mechanics': {
      title: 'Explorador de mecánica y fallos de stents de la vía aérea',
      description:
        'Estaciones interactivas de libre exploración sobre arquitectura, lumen, movimiento, ajuste anatómico y patrones de fallo clínicamente relevantes.',
      section: 'Vía aérea',
      keywords: [
        'stent de vía aérea',
        'indicación',
        'ajuste anatómico',
        'granulación',
        'vigilancia',
        'fuerza radial',
        'nitinol',
        'silicona',
        'migración',
        'fatiga',
      ],
    },
    '/learn/anatomy': {
      title: 'Visor anatómico interactivo 3D',
      description:
        'Explora estructuras de vía aérea, vasculatura y relaciones lobares con herramientas interactivas.',
      section: 'Aprendizaje',
      keywords: ['anatomía', 'vía aérea', 'modelos', 'segmentos'],
    },
  },
  'zh-CN': {
    '/resources': {
      title: '资源库',
      description: 'Creative Commons 医学图像和临床构建者学习指南的标签式集合。',
      section: '资源',
      keywords: ['资源', '指南', '医学图像', '教学'],
    },
    '/resources/creative-commons': {
      title: 'Creative Commons 医学图像',
      description: '来自同行评议出版物的开放许可医学图像，用于教育场景。',
      section: '资源',
      keywords: ['图像', '医学图像', 'figures', 'creative commons'],
    },
    '/board-prep': {
      title: 'IP Board 备考',
      description: '用于介入肺病学考试准备的交互式复习章节。',
      section: '学习',
      keywords: ['复习', '考试', '章节', '学习', '题库'],
    },
    '/journal-club-podcasts': {
      title: 'Journal Club 播客',
      description: '英语、西班牙语、普通话、阿拉伯语和韩语的介入肺病学文章音频讨论。',
      section: '学习',
      keywords: ['播客', 'journal club', '文章', '普通话'],
    },
    '/ebus-training': {
      title: 'EBUS 培训',
      description: '开放 EBUS 旋钮操作、纵隔分站和模拟器模块。',
      section: 'EBUS 培训',
      keywords: ['ebus', '超声', '纵隔', '分站', '模拟器'],
    },
    '/tnm-9-staging': {
      title: 'TNM-9 分期',
      description: '独立肺癌分期模块，包含描述符参考、分期分组、N 图谱和病例。',
      section: '分期',
      keywords: ['tnm', '肺癌', '分期', 'n 图谱'],
    },
    '/bronch-navigation-trainer': {
      title: '支气管导航训练器',
      description: '从 CT 到支气管镜的导航模拟器，包含分支决策、目标路径和虚拟镜视图。',
      section: '模拟',
      keywords: ['支气管镜', '导航', 'ct', '气道', '模拟'],
    },
    '/therapeutic-bronchoscopy': {
      title: '治疗性支气管镜',
      description:
        '开通阻塞的中央气道：机械清除、热疗、冷冻、球囊与支架，预防气道着火，处理出血，含八个病例和模拟器。',
      section: '支气管镜',
      keywords: ['治疗性支气管镜', '中央气道阻塞', '电凝', '冷冻', '球囊扩张', '气道支架', '咯血'],
    },
    '/thermal-ablation': {
      title: '气道热消融',
      description:
        '三维激光、电外科与氩等离子体课程：热对组织的作用；激光实验室；含 VIO 3 主机波形的电外科实验室；防火与护眼；起搏器与除颤器；气体栓塞；八个病例。',
      section: '模拟',
      keywords: ['热消融', '激光', '电灼', 'apc', 'vio 3', '气道火灾'],
    },
    '/peripheral-ablation': {
      title: '外周肺肿瘤消融',
      description:
        '三维经支气管镜消融课程：患者选择；射频、微波、冷冻与脉冲电场(PEF)如何杀伤肿瘤；含热沉效应的消融区实验；在锥形束 CT 上证实 5 毫米边缘；并发症、随访影像与八个病例。',
      section: '模拟',
      keywords: [
        '外周消融',
        '射频消融',
        '微波消融',
        '冷冻消融',
        '脉冲电场',
        'pef',
        '电穿孔',
        '冰球',
        '热沉',
        '消融边缘',
        '经支气管消融',
        '免疫治疗',
      ],
    },
    '/pleural-procedures': {
      title: '胸膜操作',
      description: '胸膜疾病、超声模式识别、胸水分析、气胸路径和引流系统。',
      section: '胸膜操作',
      keywords: ['胸膜', '胸水', '胸腔穿刺', '超声', '气胸', '引流'],
    },
    '/medical-thoracoscopy': {
      title: '内科胸腔镜',
      description:
        '在三维胸膜腔中操作胸腔镜：超声引导入路、完整探查、胸膜活检、滑石粉、引流管与并发症。',
      section: '胸膜操作',
      keywords: ['内科胸腔镜', '胸膜腔镜', '胸膜活检', '滑石粉', '胸膜固定术'],
    },
    '/tracheostomy': {
      title: '气管切开',
      description: '颈部三维解剖、经皮气管切开步骤、超声、套管护理、急救与拔管。',
      section: '气道',
      keywords: ['气管切开', '经皮气管切开', '套囊', '发声阀', '拔管', '吸痰'],
    },
    '/airway-stent-mechanics': {
      title: '气道支架力学与失效探索器',
      description: '自由探索支架结构、管腔、运动、解剖匹配及具有临床意义的失效模式的互动学习站。',
      section: '气道',
      keywords: ['气道支架', '适应证', '解剖匹配', '肉芽组织', '随访', '径向力', '迁移'],
    },
    '/learn/anatomy': {
      title: '交互式 3D 解剖查看器',
      description: '使用交互工具探索气道结构、血管和肺叶关系。',
      section: '学习',
      keywords: ['解剖', '气道', '模型', '肺段'],
    },
  },
}

const allStaticResults: SiteSearchResult[] = [
  ...(baxterCrrtIsPublic(baxterCrrtReleaseStage)
    ? [
        {
          title: 'Baxter CRRT Learn, Practice & Mastery',
          description:
            'Adult CRRT education with 18 cases, rapid drills, concept labs, PrisMax, Prismaflex, and a masked capstone.',
          href: '/baxter-crrt',
          section: 'Critical Care Education',
          type: 'page' as const,
          keywords: ['crrt', 'prismax', 'prismaflex', 'dialysis', 'critical care'],
        },
      ]
    : []),
  {
    title: 'Multi-Device Mechanical Ventilation Learn & Practice Simulator',
    description:
      mechanicalVentilationPublicationStatus === 'published'
        ? 'Reviewed case-based practice across HAMILTON-C6, Dräger Evita, Puritan Bennett 980, and CareFusion AVEA training facsimiles with real-time physiology and waveforms.'
        : 'Draft-gated case-based practice across HAMILTON-C6, Dräger Evita, Puritan Bennett 980, and CareFusion AVEA training facsimiles with real-time physiology and waveforms.',
    href: '/mechanical-ventilation',
    section: 'Simulation',
    type: 'page',
    keywords: [
      'hamilton c6',
      'drager evita',
      'dräger evita v800',
      'evita v600',
      'puritan bennett 980',
      'pb980',
      'carefusion avea',
      'avea ventilator',
      'mechanical ventilation',
      'ventilator simulator',
      'ventilator waveforms',
      'patient ventilator dyssynchrony',
      'intrinsic peep',
      'auto peep',
      'ards',
      'asthma',
      'copd',
      'pressure support',
      'scmv',
      'pcv plus',
      'vc ac',
      'pc ac',
      'volume a c',
      'pressure a c',
      'cpap psv',
      'spont',
      'trigger',
      'ets',
      'p ramp',
    ],
  },
  {
    title: 'CARDIOHELP-i Adult VV & VA ECMO Learn & Practice Lab',
    description:
      cardiohelpEcmoPublicationStatus === 'published'
        ? 'Reviewed step-by-step learning and independent console, circuit, pressure, sweep, alarm, transport, VV, and peripheral VA troubleshooting practice.'
        : 'Draft-gated step-by-step learning and independent console, circuit, pressure, sweep, alarm, transport, VV, and peripheral VA troubleshooting practice.',
    href: '/cardiohelp-ecmo',
    section: 'Simulation',
    type: 'page',
    keywords: [
      'cardiohelp',
      'ecmo',
      'learn',
      'practice',
      'guided walkthrough',
      'vv ecmo',
      'va ecmo',
      'peripheral va ecmo',
      'differential hypoxemia',
      'lv loading',
      'extracorporeal membrane oxygenation',
      'sweep gas',
      'blood flow',
      'pven',
      'pint',
      'part',
      'recirculation',
      'bubble alarm',
      'transport',
    ],
  },
  {
    title: 'Resource Library',
    description:
      'Tabbed collection for Creative Commons medical images and clinician-builder learning guides.',
    href: '/resources',
    section: 'Resources',
    type: 'page',
    keywords: ['resources', 'guides', 'medical images', 'vibe coding', 'clinician builders'],
  },
  {
    title: 'Creative Commons Medical Images',
    description:
      'Curated open-license medical figures from peer-reviewed publications for educational use.',
    href: '/resources/creative-commons',
    section: 'Resources',
    type: 'resource',
    keywords: ['images', 'figures', 'creative commons', 'medical images', 'presentations'],
  },
  {
    title: 'Vibe Coding for Clinicians',
    description:
      'Beginner-friendly guide for clinicians learning AI-assisted coding, IDEs, Git, and agentic workflows.',
    href: '/resources/vibe-coding-for-clinicians',
    section: 'Resources',
    type: 'resource',
    keywords: ['ai coding', 'codex', 'prompting', 'github', 'ide', 'clinicians'],
  },
  {
    title: 'IP Board Prep',
    description:
      'Interactive board review chapters for interventional pulmonology exam preparation.',
    href: '/board-prep',
    section: 'Learning',
    type: 'page',
    keywords: ['board review', 'exam', 'chapters', 'study', 'questions'],
  },
  {
    title: 'Journal Club Podcasts',
    description:
      'Article-focused interventional pulmonology journal club audio discussions in English, Spanish, Mandarin, Arabic, and Korean.',
    href: '/journal-club-podcasts',
    section: 'Learning',
    type: 'page',
    keywords: [
      'journal club',
      'podcasts',
      'audio',
      'articles',
      'papers',
      'lung nodules',
      'robotic bronchoscopy',
      'pleural disease',
      'airway obstruction',
      'blvr',
      'english',
      'spanish',
      'mandarin',
      'arabic',
      'korean',
    ],
  },
  {
    title: 'EBUS Training',
    description:
      'Open EBUS knobology, mediastinal station, and simulator modules without course participant lockout.',
    href: '/ebus-training',
    section: 'EBUS Training',
    type: 'page',
    keywords: ['ebus', 'knobology', 'stations', 'mediastinal', 'simulator', 'ultrasound'],
  },
  {
    title: 'TNM-9 Staging',
    description:
      'Standalone lung cancer staging module with descriptor reference, stage grouping, N map, and cases.',
    href: '/tnm-9-staging',
    section: 'Staging',
    type: 'page',
    keywords: ['tnm', 'tnm 9', 'tnm-9', 'lung cancer staging', 'stage grouping', 'n map'],
  },
  {
    title: 'Southern California EBUS Course Participant Portal',
    description:
      'Participant portal for the Southern California EBUS Course with lectures, surveys, tests, progress tracking, and course-specific materials.',
    href: '/socal-ebus-course',
    section: 'Training',
    type: 'page',
    keywords: ['socal ebus', 'southern california', 'course', 'participants', 'lectures'],
  },
  {
    title: 'Bronch Navigation Trainer',
    description:
      'CT-to-bronchoscope navigation simulator with branch decisions, target paths, and virtual scope views.',
    href: '/bronch-navigation-trainer',
    section: 'Simulation',
    type: 'page',
    keywords: ['bronchoscopy', 'navigation', 'ct', 'airway', 'nodule', 'simulation'],
  },
  {
    title: 'Therapeutic Bronchoscopy',
    description:
      'Open a blocked central airway in 3D: read the obstruction, core, freeze, coagulate, dilate and stent, prevent an airway fire, control bleeding, eight patients, an assessment and a debulking simulator.',
    href: '/therapeutic-bronchoscopy',
    section: 'Bronchoscopy',
    type: 'page',
    keywords: [
      'therapeutic bronchoscopy',
      'central airway obstruction',
      'debulking',
      'argon plasma coagulation',
      'electrocautery',
      'laser',
      'cryotherapy',
      'balloon dilation',
      'tracheal stenosis',
      'airway stents',
      'brachytherapy',
      'photodynamic therapy',
      'hemoptysis',
      'airway fire',
      'fistula',
    ],
  },
  {
    title: 'Thermal Ablation in the Airway',
    description:
      'Laser, electrosurgery and argon plasma in 3D: what heat does to tissue, a laser lab, an electrosurgery lab with VIO 3 modes and waveforms, fire and eye safety, pacemakers and defibrillators, gas embolism, eight cases and an assessment.',
    href: '/thermal-ablation',
    section: 'Therapeutic Bronchoscopy',
    type: 'page',
    keywords: [
      'thermal ablation',
      'laser',
      'nd:yag',
      'electrocautery',
      'electrosurgery',
      'vio 3',
      'apc',
      'argon plasma',
      'airway fire',
      'snare',
      'gas embolism',
      'pacemaker',
      'defibrillator',
    ],
  },
  {
    title: 'Rigid Bronchoscopy',
    description:
      'Drive a rigid bronchoscope through a 3D airway: patient selection, intubation, ventilation through the barrel, main bronchi, tumor coring, dilation, foreign bodies, bleeding, airway fire and waking the patient, with ten patients and an assessment.',
    href: '/rigid-bronchoscopy',
    section: 'Bronchoscopy',
    type: 'page',
    keywords: [
      'rigid bronchoscopy',
      'central airway obstruction',
      'tumor coring',
      'debulking',
      'dilation',
      'foreign body',
      'hemoptysis',
      'tamponade',
      'airway fire',
      'jet ventilation',
      'laryngospasm',
      'shared airway',
    ],
  },
  {
    title: 'Airway Stent Mechanics & Failure Explorer',
    description:
      'Freely explore interactive stations on architecture, lumen geometry, motion, anatomic fit, failure modes, inspection, and conceptual rescue pathways.',
    href: '/airway-stent-mechanics',
    section: 'Airway',
    type: 'page',
    keywords: [
      'airway stent',
      'indication',
      'anatomic fit',
      'surveillance',
      'exit strategy',
      'radial force',
      'chronic outward force',
      'compression resistance',
      'axial force',
      'nitinol',
      'silicone stent',
      'migration',
      'granulation',
      'fatigue',
    ],
  },
  {
    title: 'Tracheostomy',
    description:
      '3D neck anatomy, animated percutaneous tracheostomy with the bronchoscope view, neck ultrasound, needle practice, tube airflow and cuff, emergencies, and decannulation.',
    href: '/tracheostomy',
    section: 'Airway',
    type: 'page',
    keywords: [
      'tracheostomy',
      'percutaneous tracheostomy',
      'percutaneous dilatational tracheostomy',
      'neck anatomy',
      'neck ultrasound',
      'trach tube',
      'cuff pressure',
      'speaking valve',
      'suctioning',
      'blocked tracheostomy',
      'decannulation',
      'tracheoinnominate fistula',
    ],
  },
  {
    title: 'Medical Thoracoscopy (Pleuroscopy)',
    description:
      'Drive a thoracoscope through a 3D pleural space: ultrasound-guided port, rigid and semi-rigid scopes, complete survey, pleural biopsy, talc, chest tube and complications, with seven patients to take from port to chest tube.',
    href: '/medical-thoracoscopy',
    section: 'Pleural Procedures',
    type: 'page',
    keywords: [
      'pleuroscopy',
      'medical thoracoscopy',
      'thoracoscopy',
      'pleural biopsy',
      'talc poudrage',
      'pleurodesis',
      'malignant pleural effusion',
      'semi-rigid thoracoscope',
    ],
  },
  {
    title: 'Peripheral Ablation of Lung Tumors',
    description:
      'Bronchoscopic ablation in 3D: who to treat, how radiofrequency, microwave, cryoablation and pulsed electric field kill, a zone lab with blood flow, the 5 mm margin on cone-beam CT, complications, follow-up scans, eight cases and an assessment.',
    href: '/peripheral-ablation',
    section: 'Therapeutic Bronchoscopy',
    type: 'page',
    keywords: [
      'peripheral ablation',
      'lung tumor ablation',
      'rfa',
      'radiofrequency ablation',
      'microwave ablation',
      'cryoablation',
      'pulsed electric field',
      'pef',
      'electroporation',
      'ice ball',
      'heat sink',
      'ablation margin',
      'transbronchial ablation',
      'immunotherapy',
    ],
  },
  {
    title: 'Pleural Procedures',
    description:
      'Pleural disease, ultrasound pattern recognition, fluid analysis, pneumothorax pathways, and drainage systems.',
    href: '/pleural-procedures',
    section: 'Pleural Procedures',
    type: 'page',
    keywords: ['pleural', 'effusion', 'thoracentesis', 'ultrasound', 'pneumothorax', 'drainage'],
  },
  {
    title: 'Pleural Fluid Analysis',
    description:
      'Advanced module for interpreting pleural fluid results with ranked differentials, quiz mode, clinical context, Light criteria, pseudoexudates, rare diseases, and targeted testing.',
    href: '/pleural-procedures/pleural-fluid-analysis',
    section: 'Pleural Procedures',
    type: 'page',
    keywords: [
      'pleural fluid',
      'pleural effusion',
      'lights criteria',
      'pseudoexudate',
      'thoracentesis',
      'pfa',
      'chylothorax',
      'empyema',
      'yellow nail syndrome',
      'urinothorax',
      'bilothorax',
    ],
  },
  {
    title: 'Intro Bronchoscopy',
    description:
      'Foundational bronchoscopy tools for scope sizing, airway reach concepts, and instrument compatibility.',
    href: '/intro-bronchoscopy',
    section: 'Bronchoscopy',
    type: 'page',
    keywords: ['intro bronchoscopy', 'scope sizing', 'working channel', 'airway reach'],
  },
  {
    title: 'Interactive 3D Anatomy Viewer',
    description:
      'Explore airway structures, vasculature, and lobar relationships with interactive anatomy tools.',
    href: '/learn/anatomy',
    section: 'Learning',
    type: 'page',
    keywords: ['3d anatomy', 'airway', 'models', 'viewer', 'segments'],
  },
  {
    title: 'FluoroView',
    description:
      'Browser-based fluoroscopy simulator for airway orientation, C-arm sweeps, and segmental anatomy.',
    href: '/fluoroview',
    section: 'Simulation',
    type: 'page',
    keywords: ['fluoroscopy', 'simulation', 'c-arm', 'airway', 'navigation'],
  },
  {
    title: 'Peripheral Bronchoscopy Imaging',
    description:
      'Guided course on one imaging suite: 2D fluoroscopy, digital tomosynthesis, fixed and mobile cone-beam CT, radial EBUS, tool confirmation, and radiation protection.',
    href: '/peripheral-imaging',
    section: 'Simulation',
    type: 'page',
    keywords: [
      'peripheral bronchoscopy',
      'tomosynthesis',
      'cone beam',
      'cbct',
      'radial ebus',
      'radiation safety',
      'tool in lesion',
      'imaging chain',
    ],
  },
  {
    title: 'Dolphin Bronchoscopy',
    description:
      'Self-paced module for veterinarians on bottlenose dolphin bronchoscopy: airway map, numbered branches, sedation and topical lidocaine, passing the laryngeal spout, survey, lavage and complications.',
    href: '/dolphin-bronchoscopy',
    section: 'Simulation',
    type: 'page',
    keywords: [
      'dolphin',
      'cetacean',
      'marine mammal',
      'veterinary bronchoscopy',
      'blowhole',
      'tracheal bronchus',
      'NMMP',
    ],
  },
  {
    title: 'IP Registry',
    description:
      'Procedure-suite registry concept for interventional pulmonology workflow and quality tracking.',
    href: '/ip-registry',
    section: 'Tools',
    type: 'page',
    keywords: ['registry', 'procedure', 'quality', 'documentation', 'analytics'],
  },
]

const ebusTrainingResults: SiteSearchResult[] = allEbusTrainingModules.map((module) => ({
  title: module.title,
  description: module.description,
  href: module.href,
  section: 'EBUS Training',
  type: 'page',
  keywords: module.keywords,
}))

const vibeGuideSections: SiteSearchResult[] = [
  {
    title: 'What vibe coding means for physicians',
    description:
      'How clinicians can use AI coding assistants while keeping clinical judgment and review in the loop.',
    href: '/resources/vibe-coding-for-clinicians#start',
    section: 'Vibe Coding Guide',
    type: 'resource',
    keywords: ['vibe coding', 'ai assistant', 'physicians', 'clinical architect'],
  },
  {
    title: 'Tool stack chooser',
    description:
      'Pick between chat assistants, notebooks, Streamlit, React, IDEs, and coding agents by project goal.',
    href: '/resources/vibe-coding-for-clinicians#tool-stack',
    section: 'Vibe Coding Guide',
    type: 'resource',
    keywords: ['tools', 'streamlit', 'react', 'cursor', 'windsurf', 'codex'],
  },
  {
    title: 'GitHub basics for physicians',
    description:
      'Plain-English guide to repositories, commits, branches, pull requests, issues, and project checkpoints.',
    href: '/resources/vibe-coding-for-clinicians#github',
    section: 'Vibe Coding Guide',
    type: 'resource',
    keywords: ['git', 'github', 'commit', 'branch', 'repository'],
  },
  {
    title: 'Prompt library for clinicians',
    description:
      'Copy-ready planning, debugging, workbench, research dashboard, and teaching app prompts.',
    href: '/resources/vibe-coding-for-clinicians#prompts',
    section: 'Vibe Coding Guide',
    type: 'resource',
    keywords: ['prompt', 'debugging', 'planning', 'teaching app', 'research app'],
  },
  {
    title: 'Safety and governance checklist',
    description:
      'Privacy, security, validation, regulatory, and pre-share guardrails for healthcare software prototypes.',
    href: '/resources/vibe-coding-for-clinicians#safety',
    section: 'Vibe Coding Guide',
    type: 'resource',
    keywords: ['safety', 'privacy', 'phi', 'security', 'validation', 'governance'],
  },
]

const boardReviewResults: SiteSearchResult[] = boardReviewChapters.map((chapter) => ({
  title: chapter.title,
  description: chapter.summary || chapter.description,
  href: `/board-prep/${chapter.slug}`,
  section: boardReviewCategoryLabels[chapter.category as BoardReviewCategory],
  type: 'board-review',
  keywords: [...chapter.tags, ...chapter.focus, ...chapter.examDomains],
}))

const imageCategoryResults: SiteSearchResult[] = listCreativeCommonsCategories().map(
  (category) => ({
    title: `${category.name} images`,
    description: `${category.count} Creative Commons medical images in the ${category.name} collection.`,
    href: `/resources/creative-commons/${category.slug}`,
    section: 'Creative Commons Images',
    type: 'image-category',
    keywords: [category.name],
  }),
)

function localizeSearchResult(
  item: SiteSearchResult,
  locale: ActiveLocale = 'en',
): SiteSearchResult {
  const override = localizedSearchOverrides[locale]?.[item.href]
  const merged = override
    ? {
        ...item,
        ...override,
        keywords: override.keywords ?? item.keywords,
      }
    : item

  if (merged.href === '/mechanical-ventilation') {
    return merged
  }

  if (locale === 'en') {
    return merged
  }

  if (merged.type === 'image-category') {
    const categoryName = localizeSearchText(locale, merged.keywords?.[0] ?? merged.title)
    const count = merged.description.match(/^\d+/)?.[0] ?? ''

    return {
      ...merged,
      title: locale === 'es' ? `Imágenes de ${categoryName}` : `${categoryName}图像`,
      description:
        locale === 'es'
          ? `${count} imágenes médicas Creative Commons en la colección ${categoryName}.`
          : `${categoryName}集合中的 ${count} 张 Creative Commons 医学图像。`,
      section: locale === 'es' ? 'Imágenes Creative Commons' : 'Creative Commons 图像',
      keywords: [categoryName],
    }
  }

  return {
    ...merged,
    title: localizeSearchText(locale, merged.title),
    description: localizeSearchText(locale, merged.description),
    section: localizeSearchText(locale, merged.section),
    keywords: merged.keywords?.map((keyword) => localizeSearchText(locale, keyword)),
  }
}

function getStaticResults(options: SiteSearchOptions = {}) {
  return allStaticResults
    .filter((item) =>
      isVisibleModulePath(item.href, {
        isAdmin: options.canViewDrafts === true,
      }),
    )
    .map((item) => localizeSearchResult(item, options.locale))
}

function getEbusTrainingResults(options: SiteSearchOptions = {}) {
  return ebusTrainingResults.filter((item) =>
    isVisibleModulePath(item.href, { isAdmin: options.canViewDrafts === true }),
  )
}

function getSearchIndex(options: SiteSearchOptions = {}) {
  return [
    ...getStaticResults(options),
    ...getEbusTrainingResults(options),
    ...vibeGuideSections,
    ...boardReviewResults,
    ...imageCategoryResults,
  ].map((item) => localizeSearchResult(item, options.locale))
}

export function getFeaturedSearchResults(options: SiteSearchOptions = {}) {
  return getStaticResults(options).slice(0, 6)
}

export function searchSite(rawQuery: string, limit = 60, options: SiteSearchOptions = {}) {
  const query = normalize(rawQuery)
  const terms = query.split(/\s+/).filter(Boolean)

  if (!terms.length) {
    return getFeaturedSearchResults(options)
  }

  return getSearchIndex(options)
    .map((item) => ({ item, score: scoreItem(item, query, terms) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title))
    .slice(0, limit)
    .map(({ item }) => item)
}

function scoreItem(item: SiteSearchResult, query: string, terms: string[]) {
  const title = normalize(item.title)
  const description = normalize(item.description)
  const section = normalize(item.section)
  const keywords = normalize((item.keywords ?? []).join(' '))
  const haystack = `${title} ${description} ${section} ${keywords}`

  let score = 0

  if (title === query) score += 80
  if (title.includes(query)) score += 36
  if (section.includes(query)) score += 18
  if (description.includes(query)) score += 12
  if (keywords.includes(query)) score += 18

  for (const term of terms) {
    if (title.includes(term)) score += 10
    if (section.includes(term)) score += 5
    if (description.includes(term)) score += 3
    if (keywords.includes(term)) score += 4
    if (!haystack.includes(term)) score -= 2
  }

  return score
}

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}
