import enMessages from '../../messages/en.json'
import esMessages from '../../messages/es.json'
import zhCnMessages from '../../messages/zh-CN.json'
import { searchSite } from '@/lib/site-search'

function flattenKeys(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return prefix ? [prefix] : []
  }

  return Object.entries(value).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  )
}

describe('static translation bundles', () => {
  it('keeps active locale message files complete against English', () => {
    const englishKeys = flattenKeys(enMessages)

    for (const [locale, messages] of [
      ['es', esMessages],
      ['zh-CN', zhCnMessages],
    ] as const) {
      const localeKeys = new Set(flattenKeys(messages))
      const missingKeys = englishKeys.filter((key) => !localeKeys.has(key))

      expect({ locale, missingKeys }).toEqual({ locale, missingKeys: [] })
    }
  })

  it('searches localized Spanish and Simplified Chinese learner-facing entries', () => {
    expect(searchSite('pleura', 10, { locale: 'es' }).map((item) => item.href)).toContain(
      '/pleural-procedures',
    )
    expect(searchSite('胸膜', 10, { locale: 'zh-CN' }).map((item) => item.href)).toContain(
      '/pleural-procedures',
    )
    expect(searchSite('broncoscopia terapéutica', 10, { locale: 'es' })[0]?.href).toBe(
      '/therapeutic-bronchoscopy',
    )
    expect(searchSite('治疗性支气管镜', 10, { locale: 'zh-CN' })[0]?.href).toBe(
      '/therapeutic-bronchoscopy',
    )
  })

  it('keeps curated homepage and chrome copy localized for Spanish and Mandarin', () => {
    expect(esMessages.home.heroTitle).toBe(
      'El repaso para el examen de IP, reescrito a la profundidad del examen',
    )
    expect(esMessages.home.launchCatalog).toBe('Catálogo de lanzamiento')
    expect(esMessages.home.participantCourse).toBe('CURSO PARA PARTICIPANTES')
    expect(esMessages.home.betaCta).toBe('Explorar módulos beta')
    expect(esMessages.home.cards.therapeuticBronchoscopy.title).toBe('Broncoscopia terapéutica')
    expect(esMessages.footer.learning).toBe('Aprendizaje')
    expect(esMessages.common.darkMode).toBe('Modo oscuro')
    expect(esMessages.navigation.items.airwayStentMechanics.title).toBe(
      'Explorador de mecánica y fallos de stents de la vía aérea',
    )

    expect(zhCnMessages.home.heroTitle).toBe('介入肺脏病考试复习：按考试深度全面重写')
    expect(zhCnMessages.home.launchCatalog).toBe('启动目录')
    expect(zhCnMessages.home.participantCourse).toBe('学员课程')
    expect(zhCnMessages.home.betaCta).toBe('探索测试版模块')
    expect(zhCnMessages.home.cards.therapeuticBronchoscopy.title).toBe('治疗性支气管镜')
    expect(zhCnMessages.footer.learning).toBe('学习')
    expect(zhCnMessages.common.darkMode).toBe('深色模式')
    expect(zhCnMessages.navigation.items.airwayStentMechanics.title).toBe(
      '气道支架力学与失效探索器',
    )
    expect(esMessages.navigation.items.therapeuticBronchoscopy.title).toBe(
      'Broncoscopia terapéutica',
    )
    expect(zhCnMessages.navigation.items.therapeuticBronchoscopy.title).toBe('治疗性支气管镜')
  })

  it('keeps Bronch Navigation wrapper copy localized for Spanish and Mandarin', () => {
    expect(esMessages.handoff.h_eac83dc024d3).toBe('Qué incluye')
    expect(esMessages.handoff.h_c4989ed26b59).toBe(
      'Conduzca un broncoscopio virtual desde puntos anatómicos centrales de la vía aérea hacia objetivos periféricos.',
    )

    expect(zhCnMessages.handoff.h_eac83dc024d3).toBe('包含内容')
    expect(zhCnMessages.handoff.h_c4989ed26b59).toBe('从中央气道标志点向外周目标推进虚拟支气管镜。')
  })

  it('localizes airway-stent explorer search copy without course language', () => {
    const spanishResult = searchSite('fallos de stents', 10, {
      canViewDrafts: true,
      locale: 'es',
    }).find((item) => item.href === '/airway-stent-mechanics')
    const chineseResult = searchSite('支架力学', 10, {
      canViewDrafts: true,
      locale: 'zh-CN',
    }).find((item) => item.href === '/airway-stent-mechanics')

    expect(spanishResult?.title).toBe('Explorador de mecánica y fallos de stents de la vía aérea')
    expect(chineseResult?.title).toBe('气道支架力学与失效探索器')
  })
})
