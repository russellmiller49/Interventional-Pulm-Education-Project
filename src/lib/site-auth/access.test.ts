import {
  isAdminOnlyAirwayStentMechanicsAssetPath,
  isAdminOnlyEbusTrainingAssetPath,
  isAuthenticatedAirwayStentMechanicsAssetPath,
  isAdminEbusPreviewEmbed,
  getRequiredEntitlement,
  isCtAlignmentSandboxPath,
  isLegacyEbusGatewayPath,
  isPccmIntroCourseAdminDashboardPath,
  isPccmIntroCourseSharedModulePath,
  isPublicEmbedDocumentPath,
  isPublicListedPath,
  isPublicPath,
  isPublicUnlistedPath,
  resolveLoginRedirectPath,
  resolveSiteModuleId,
} from './access'

function params(query = '') {
  return new URLSearchParams(query)
}

describe('main site auth access helpers', () => {
  it('opens released pages to guests and leaves them indexable', () => {
    for (const path of [
      '/',
      '/airway-stent-mechanics',
      '/board-prep',
      '/board-prep/rigid-bronchoscopy',
      '/bronch-navigation-trainer',
      '/community/code-of-conduct',
      '/ebus-training',
      '/ebus-training/simulator',
      '/fluoroview',
      '/journal-club-podcasts',
      '/learn/anatomy',
      '/peripheral-ablation',
      '/peripheral-ablation/learn',
      '/peripheral-ablation/learn/margin',
      '/resources/creative-commons',
      '/rigid-bronchoscopy',
      '/rigid-bronchoscopy/practice',
      '/search',
      '/therapeutic-bronchoscopy',
      '/therapeutic-bronchoscopy/learn',
      '/therapeutic-bronchoscopy/learn/heat',
      '/therapeutic-bronchoscopy/simulator',
      '/therapeutic-bronchoscopy/practice',
      '/thermal-ablation',
      '/thermal-ablation/laser-lab',
      '/thermal-ablation/learn',
      '/thermal-ablation/learn/argon',
      '/tnm-9-staging',
      '/tracheostomy/practice',
      '/medical-thoracoscopy',
      '/medical-thoracoscopy/learn/survey',
      '/medical-thoracoscopy/simulator',
      '/xr',
    ]) {
      for (const localized of [path, `/en${path === '/' ? '' : path}`, `/zh-CN${path}`]) {
        expect({ localized, open: isPublicPath(localized) }).toEqual({ localized, open: true })
        expect(isPublicListedPath(localized)).toBe(true)
        expect(isPublicUnlistedPath(localized)).toBe(false)
        expect(getRequiredEntitlement(localized, params())).toBeNull()
      }
    }
  })

  it('does not open private areas, paused courses or unpublished pages along with them', () => {
    for (const path of [
      '/admin',
      '/airway-stent-mechanics/force-lab/index.html',
      '/board-prep-drafts',
      '/dashboard',
      '/development-beta',
      '/hardware',
      '/icu-simulation',
      '/intro-bronchoscopy',
      '/ip-registry',
      '/learn/anatomy/ct-alignment',
      '/literature',
      '/pccm-intro-course',
      '/pleural-procedures',
      '/qa-admin',
      '/rapid-onsite-cytology',
      '/rigid-bronchoscopy/techniques',
      '/rigid-bronchoscopy/techniques/mainstem-direction',
      '/socal-ebus-course',
    ]) {
      expect({ path, open: isPublicPath(path) }).toEqual({ path, open: false })
      expect({ path, listed: isPublicListedPath(path) }).toEqual({ path, listed: false })
    }
  })

  it('never lists a module that is still in development', () => {
    for (const path of [
      '/cardiohelp-ecmo',
      '/devices',
      '/dolphin-bronchoscopy',
      '/ebus-guided',
      '/intro-bronchoscopy/airway-anatomy',
      '/learn/anatomy/airway',
      '/literature-atlas',
      '/mechanical-ventilation',
      '/medical-thoracoscopy/wolf-preview',
    ]) {
      expect({ path, listed: isPublicListedPath(path) }).toEqual({ path, listed: false })
      expect(isPublicUnlistedPath(path)).toBe(true)
    }
  })

  it('opens the documents that the listed simulator pages frame', () => {
    for (const path of [
      '/bronch-navigation-trainer/app',
      '/bronch-navigation-trainer/app/index.html',
    ]) {
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicEmbedDocumentPath(path)).toBe(true)
      expect(isPublicListedPath(path)).toBe(false)
    }
  })

  it('keeps auth and reset pages public', () => {
    expect(isPublicPath('/login')).toBe(true)
    expect(isPublicPath('/signup')).toBe(true)
    expect(isPublicPath('/forgot-password')).toBe(true)
    expect(isPublicPath('/auth/update-password')).toBe(true)
    expect(isPublicPath('/verify-email')).toBe(true)
    expect(isPublicPath('/api/scope-calibration')).toBe(true)
  })

  it('keeps the critical care dashboard and pathways public, unlisted, and on one localized analytics id', () => {
    for (const path of [
      '/critical-care',
      '/es/critical-care',
      '/zh-CN/critical-care',
      '/critical-care/pathways',
      '/es/critical-care/pathways/shock-and-perfusion',
      '/zh-CN/critical-care/pathways/acute-respiratory-failure',
    ]) {
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicUnlistedPath(path)).toBe(true)
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(resolveSiteModuleId(path)).toBe('critical-care')
    }
  })

  it('keeps every localized ICU Simulator route private with one stable analytics id', () => {
    for (const path of [
      '/icu-simulation',
      '/es/icu-simulation',
      '/zh-CN/icu-simulation/learn',
      '/icu-simulation/practice',
      '/es/icu-simulation/assess',
      '/zh-CN/icu-simulation/sandbox',
    ]) {
      expect(isPublicPath(path)).toBe(false)
      expect(isPublicUnlistedPath(path)).toBe(false)
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(resolveSiteModuleId(path)).toBe('icu-simulation')
    }
  })

  it('does not treat POCUS as a protected website module', () => {
    expect(isPublicPath('/pocus/auth/callback')).toBe(true)
    expect(resolveSiteModuleId('/pocus/cases')).toBeNull()
  })

  it('keeps the experimental pleural ultrasound simulator publicly smoke-testable', () => {
    expect(isPublicPath('/pleural-procedures/pleural-ultrasound-simulator')).toBe(true)
    expect(isPublicPath('/pleural-procedures/pleural-ultrasound')).toBe(false)
  })

  it('preserves module tracking for the journal club podcast library', () => {
    expect(getRequiredEntitlement('/journal-club-podcasts', params())).toBeNull()
    expect(getRequiredEntitlement('/es/journal-club-podcasts', params())).toBeNull()
    expect(resolveSiteModuleId('/journal-club-podcasts')).toBe('journal-club-podcasts')
    expect(resolveSiteModuleId('/zh-CN/journal-club-podcasts')).toBe('journal-club-podcasts')
  })

  it('keeps the CARDIOHELP ECMO module and its subroutes public but unlisted with one analytics id', () => {
    expect(isPublicPath('/cardiohelp-ecmo')).toBe(true)
    expect(isPublicPath('/es/cardiohelp-ecmo')).toBe(true)
    expect(isPublicPath('/zh-CN/cardiohelp-ecmo')).toBe(true)
    expect(isPublicPath('/cardiohelp-ecmo/learn')).toBe(true)
    expect(isPublicPath('/es/cardiohelp-ecmo/practice')).toBe(true)
    expect(isPublicUnlistedPath('/cardiohelp-ecmo')).toBe(true)
    expect(isPublicUnlistedPath('/es/cardiohelp-ecmo')).toBe(true)
    // Subroutes intentionally inherit the parent's public-unlisted treatment.
    expect(isPublicUnlistedPath('/cardiohelp-ecmo/learn')).toBe(true)
    expect(isPublicUnlistedPath('/cardiohelp-ecmo/assess')).toBe(true)
    expect(isPublicUnlistedPath('/zh-CN/cardiohelp-ecmo/practice')).toBe(true)
    expect(getRequiredEntitlement('/cardiohelp-ecmo', params())).toBeNull()
    expect(getRequiredEntitlement('/cardiohelp-ecmo/learn', params())).toBeNull()
    expect(resolveSiteModuleId('/cardiohelp-ecmo')).toBe('cardiohelp-ecmo')
    expect(resolveSiteModuleId('/zh-CN/cardiohelp-ecmo')).toBe('cardiohelp-ecmo')
    expect(resolveSiteModuleId('/cardiohelp-ecmo/learn')).toBe('cardiohelp-ecmo')
    expect(resolveSiteModuleId('/es/cardiohelp-ecmo/practice')).toBe('cardiohelp-ecmo')
  })

  it('keeps the mechanical ventilation tester route public but unlisted and resolves both URLs to one module', () => {
    for (const path of [
      '/mechanical-ventilation',
      '/es/mechanical-ventilation',
      '/mechanical-ventilation/learn',
      '/zh-CN/mechanical-ventilation/practice',
      '/mechanical-ventilation/assess',
      // The open lab, routed under Practice on 2026-11-15, shares the module's treatment.
      '/mechanical-ventilation/practice/lab',
      '/es/mechanical-ventilation/practice/lab',
    ]) {
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicUnlistedPath(path)).toBe(true)
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(resolveSiteModuleId(path)).toBe('mechanical-ventilation')
    }
    expect(isPublicPath('/hamilton-c6-ventilation')).toBe(true)
    expect(isPublicPath('/es/hamilton-c6-ventilation')).toBe(true)
    expect(isPublicUnlistedPath('/hamilton-c6-ventilation')).toBe(true)
    expect(isPublicUnlistedPath('/es/hamilton-c6-ventilation')).toBe(true)
    expect(getRequiredEntitlement('/hamilton-c6-ventilation', params())).toBeNull()
    expect(resolveSiteModuleId('/hamilton-c6-ventilation')).toBe('mechanical-ventilation')
    expect(resolveSiteModuleId('/zh-CN/hamilton-c6-ventilation')).toBe('mechanical-ventilation')
  })

  it('keeps the ICU hemodynamics preview public-unlisted with one localized analytics id', () => {
    for (const path of [
      '/icu-hemodynamics',
      '/es/icu-hemodynamics',
      '/icu-hemodynamics/learn',
      '/zh-CN/icu-hemodynamics/practice',
      '/icu-hemodynamics/assess',
    ]) {
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicUnlistedPath(path)).toBe(true)
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(resolveSiteModuleId(path)).toBe('icu-hemodynamics')
    }
  })

  it('keeps the MCS lab and its subroutes public-unlisted with one analytics id', () => {
    for (const path of [
      '/mechanical-circulatory-support',
      '/es/mechanical-circulatory-support',
      '/mechanical-circulatory-support/learn',
      '/zh-CN/mechanical-circulatory-support/practice',
      '/mechanical-circulatory-support/assess',
    ]) {
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicUnlistedPath(path)).toBe(true)
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(resolveSiteModuleId(path)).toBe('mechanical-circulatory-support')
    }
  })

  it('keeps the localized SOCRATES demo public, unlisted, and exact-match only', () => {
    for (const path of ['/socrates-demo', '/es/socrates-demo', '/zh-CN/socrates-demo']) {
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicUnlistedPath(path)).toBe(true)
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(resolveSiteModuleId(path)).toBe('socrates-demo')
    }

    expect(isPublicPath('/socrates-demo/extra')).toBe(false)
    expect(isPublicUnlistedPath('/socrates-demo/extra')).toBe(false)
  })

  it('keeps Baxter CRRT and its learner routes public-unlisted with one analytics ID', () => {
    for (const path of [
      '/baxter-crrt',
      '/es/baxter-crrt',
      '/zh-CN/baxter-crrt',
      '/baxter-crrt/learn',
      '/es/baxter-crrt/practice',
      '/zh-CN/baxter-crrt/assess',
    ]) {
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicUnlistedPath(path)).toBe(true)
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(resolveSiteModuleId(path)).toBe('baxter-crrt')
    }
    expect(resolveSiteModuleId('/en/baxter-crrt/orientation')).toBe('baxter-crrt')
  })

  it('requires entitlements only for restricted website areas', () => {
    expect(getRequiredEntitlement('/admin', params())).toBe('site_admin')
    expect(getRequiredEntitlement('/admin/analytics', params())).toBe('site_admin')
    expect(getRequiredEntitlement('/es/admin', params())).toBe('site_admin')
    expect(getRequiredEntitlement('/zh-CN/admin/analytics', params())).toBe('site_admin')
    expect(getRequiredEntitlement('/ip-registry', params())).toBe('ip_registry')
    expect(getRequiredEntitlement('/pccm-intro-course', params())).toBe('pccm_intro_course')
    expect(getRequiredEntitlement('/es/pccm-intro-course', params())).toBe('pccm_intro_course')
    expect(getRequiredEntitlement('/socrates-library', params())).toBe('socrates_editor')
    expect(getRequiredEntitlement('/es/socrates-library', params())).toBe('socrates_editor')
    expect(getRequiredEntitlement('/socrates-library/legacy', params())).toBe('socrates_editor')
    expect(getRequiredEntitlement('/socrates-builder', params())).toBe('socrates_editor')
    expect(getRequiredEntitlement('/es/socrates-builder', params())).toBe('socrates_editor')
    expect(getRequiredEntitlement('/socrates-builder/slides/new', params())).toBe('socrates_editor')
    expect(
      getRequiredEntitlement('/pccm-intro-course/assessments/bronchoscopy_pre', params()),
    ).toBe('pccm_intro_course')
    expect(getRequiredEntitlement('/socal-ebus-course', params())).toBe('socal_ebus_course')
    expect(getRequiredEntitlement('/ebus-training', params())).toBeNull()
    expect(getRequiredEntitlement('/es/ebus-training', params())).toBeNull()
    expect(getRequiredEntitlement('/tnm-9-staging', params())).toBeNull()
  })

  it('keeps every localized literature route site-admin-only with one analytics id', () => {
    for (const path of [
      '/literature',
      '/es/literature',
      '/zh-CN/literature/methods',
      '/literature/article/12345678',
      '/admin/literature/curated',
      '/es/admin/literature/curated',
    ]) {
      expect(isPublicPath(path)).toBe(false)
      expect(getRequiredEntitlement(path, params())).toBe('site_admin')
      if (!path.includes('/admin/')) {
        expect(resolveSiteModuleId(path)).toBe('literature')
      }
    }
  })

  it('does not let asset-like suffixes bypass Literature authorization', () => {
    for (const path of [
      '/literature/reviewed.json',
      '/es/literature/reviewed.xml',
      '/zh-CN/literature/reviewed.txt',
      '/admin/literature/curated/export.json',
    ]) {
      expect(isPublicPath(path)).toBe(false)
      expect(getRequiredEntitlement(path, params())).toBe('site_admin')
    }
  })

  it('keeps the Literature Atlas tester preview public-unlisted and apart from the Explorer', () => {
    for (const path of [
      '/literature-atlas',
      '/es/literature-atlas',
      '/zh-CN/literature-atlas',
      '/literature-atlas/anything',
    ]) {
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicUnlistedPath(path)).toBe(true)
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(resolveSiteModuleId(path)).toBe('literature-atlas')
    }
    // The shared `/literature` stem must not open the site-admin Explorer, nor the other way round.
    for (const path of ['/literature', '/en/literature/methods', '/literature-atlasx']) {
      expect(isPublicUnlistedPath(path)).toBe(false)
    }
    expect(getRequiredEntitlement('/literature/methods', params())).toBe('site_admin')
    // The relay is an API route, not a module page: the proxy passes every `/api/` path and the
    // route sets its own noindex header.
    expect(resolveSiteModuleId('/api/literature-atlas/map')).toBeNull()
  })

  it('keeps the live anatomy lesson on one analytics id at its beta review address', () => {
    expect(resolveSiteModuleId('/en/development-beta/live-anatomy/lesson')).toBe(
      resolveSiteModuleId('/en/intro-bronchoscopy/airway-anatomy'),
    )
    expect(resolveSiteModuleId('/en/development-beta/live-anatomy')).toBeNull()
  })

  it('tracks the protected SOCRATES builder separately from the public demo', () => {
    expect(isPublicPath('/socrates-builder')).toBe(false)
    expect(isPublicUnlistedPath('/socrates-builder')).toBe(false)
    expect(resolveSiteModuleId('/socrates-builder')).toBe('socrates-builder')
    expect(resolveSiteModuleId('/zh-CN/socrates-builder')).toBe('socrates-builder')
  })

  it('recognizes the shared PCCM intro course module paths', () => {
    expect(isPccmIntroCourseSharedModulePath('/intro-bronchoscopy')).toBe(true)
    expect(isPccmIntroCourseSharedModulePath('/intro-bronchoscopy/airway-anatomy')).toBe(true)
    expect(isPccmIntroCourseSharedModulePath('/pleural-procedures')).toBe(true)
    expect(isPccmIntroCourseSharedModulePath('/es/pleural-procedures/clinical-review')).toBe(true)
    expect(isPccmIntroCourseSharedModulePath('/pccm-intro-course')).toBe(false)
  })

  it('recognizes the scoped PCCM intro course admin dashboard path', () => {
    expect(isPccmIntroCourseAdminDashboardPath('/admin/pccm-intro-course')).toBe(true)
    expect(isPccmIntroCourseAdminDashboardPath('/es/admin/pccm-intro-course')).toBe(true)
    expect(isPccmIntroCourseAdminDashboardPath('/admin/pccm-intro-course/ucsd')).toBe(true)
    expect(isPccmIntroCourseAdminDashboardPath('/admin/pccm-intro-course/loma-linda')).toBe(true)
    expect(isPccmIntroCourseAdminDashboardPath('/admin/pccm-intro-course/users')).toBe(true)
    expect(isPccmIntroCourseAdminDashboardPath('/admin')).toBe(false)
  })

  it('keeps public EBUS embeds open while gating the full generated app shell', () => {
    expect(
      getRequiredEntitlement(
        '/socal-ebus-course/app/index.html',
        params('publicTraining=1&publicScope=ebus'),
      ),
    ).toBeNull()
    expect(getRequiredEntitlement('/socal-ebus-course/app/index.html', params())).toBeNull()
    expect(getRequiredEntitlement('/socal-ebus-course/app/private-route', params())).toBe(
      'socal_ebus_course',
    )
  })

  it('keeps the EUS-B simulator preview public-unlisted and opens its embed only as a training embed', () => {
    for (const path of ['/eus-b-simulator', '/es/eus-b-simulator', '/zh-CN/eus-b-simulator']) {
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicUnlistedPath(path)).toBe(true)
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(resolveSiteModuleId(path)).toBe('eus-b-simulator')
    }
    // The standalone entry is generated html: public only with the training-embed query, like
    // the guided workbench, and never as a bare URL.
    expect(isPublicPath('/socal-ebus-course/app/eus-b.html')).toBe(false)
    expect(
      getRequiredEntitlement(
        '/socal-ebus-course/app/eus-b.html',
        params('publicTraining=1&publicScope=ebus'),
      ),
    ).toBeNull()
    expect(getRequiredEntitlement('/socal-ebus-course/app/eus-b.html', params())).toBe(
      'socal_ebus_course',
    )
    expect(isPublicPath('/socal-ebus-course/app/simulator/eus-b-case-001/case_manifest.json')).toBe(
      true,
    )
  })

  it('keeps the EUS-B guided course public-unlisted and opens its lab only as a training embed', () => {
    for (const path of [
      '/eus-b-guided',
      '/es/eus-b-guided',
      '/eus-b-guided/learn',
      '/zh-CN/eus-b-guided/learn',
    ]) {
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicUnlistedPath(path)).toBe(true)
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(resolveSiteModuleId(path)).toBe('eus-b-guided')
    }
    expect(isPublicPath('/socal-ebus-course/app/eus-b-guided.html')).toBe(false)
    expect(
      getRequiredEntitlement(
        '/socal-ebus-course/app/eus-b-guided.html',
        params('publicTraining=1&publicScope=ebus'),
      ),
    ).toBeNull()
    expect(getRequiredEntitlement('/socal-ebus-course/app/eus-b-guided.html', params())).toBe(
      'socal_ebus_course',
    )
  })

  it('requires site admin for the virtual bronchoscopy EBUS preview embed', () => {
    expect(
      isAdminEbusPreviewEmbed('/socal-ebus-course/app/index.html', params('adminPreview=1')),
    ).toBe(true)
    expect(
      getRequiredEntitlement('/socal-ebus-course/app/index.html', params('adminPreview=1')),
    ).toBe('site_admin')
    expect(
      getRequiredEntitlement(
        '/socal-ebus-course/app/index.html',
        params('adminPreview=1&publicTraining=1&publicScope=ebus'),
      ),
    ).toBe('site_admin')
    expect(
      isAdminEbusPreviewEmbed(
        '/socal-ebus-course/app/index.html',
        params('publicTraining=1&publicScope=ebus'),
      ),
    ).toBe(false)
  })

  it('keeps the legacy EBUS course gateway directly accessible', () => {
    expect(isLegacyEbusGatewayPath('/socal-ebus-course/app')).toBe(true)
    expect(isLegacyEbusGatewayPath('/socal-ebus-course/app/')).toBe(true)
    expect(isLegacyEbusGatewayPath('/socal-ebus-course/app/index.html')).toBe(true)
    expect(isLegacyEbusGatewayPath('/es/socal-ebus-course/app/index.html')).toBe(true)
    expect(isPublicPath('/socal-ebus-course/app/index.html')).toBe(true)
    expect(isPublicPath('/socal-ebus-course')).toBe(false)
  })

  it('recognizes the dev-only CT alignment sandbox path', () => {
    expect(isCtAlignmentSandboxPath('/learn/anatomy/ct-alignment')).toBe(true)
    expect(isCtAlignmentSandboxPath('/learn/anatomy/ct-alignment/tools')).toBe(true)
    expect(isCtAlignmentSandboxPath('/learn/anatomy')).toBe(false)
  })

  it('opens the requested development modules while preserving other admin gates', () => {
    for (const path of [
      '/learn/anatomy/airway',
      '/zh-CN/learn/anatomy/airway',
      '/airway-anatomy/case-001/case_manifest.json',
      '/intro-bronchoscopy/airway-anatomy',
    ]) {
      expect(getRequiredEntitlement(path, params())).toBeNull()
      expect(isPublicPath(path)).toBe(true)
      expect(isPublicUnlistedPath(path)).toBe(true)
    }
    expect(isPublicPath('/admin/therapeutic-bronchoscopy')).toBe(false)
    expect(getRequiredEntitlement('/admin/therapeutic-bronchoscopy', params())).toBe('site_admin')
    expect(isPublicPath('/admin/therapeutic-bronchoscopy/settings')).toBe(false)
    expect(getRequiredEntitlement('/admin/therapeutic-bronchoscopy/settings', params())).toBe(
      'site_admin',
    )
    for (const path of [
      '/development-beta',
      '/development-beta/devices',
      '/development-beta/export.json',
      '/admin/module-feedback',
      '/admin/module-feedback/export.json',
    ]) {
      expect(isPublicPath(path)).toBe(false)
    }
    expect(getRequiredEntitlement('/development-beta', params())).toBeNull()
    expect(getRequiredEntitlement('/admin/module-feedback', params())).toBe('site_admin')
  })

  it('tracks the released thermal and peripheral ablation modules without an entitlement', () => {
    expect(getRequiredEntitlement('/thermal-ablation', params())).toBeNull()
    expect(getRequiredEntitlement('/zh-CN/thermal-ablation', params())).toBeNull()
    expect(getRequiredEntitlement('/es/thermal-ablation/laser-lab', params())).toBeNull()
    expect(getRequiredEntitlement('/peripheral-ablation', params())).toBeNull()
    expect(getRequiredEntitlement('/es/peripheral-ablation/compare', params())).toBeNull()
    expect(isPublicPath('/thermal-ablation/body/v1/body.glb')).toBe(true)
    expect(isPublicPath('/peripheral-ablation/block/v1/block.glb')).toBe(true)
    expect(resolveSiteModuleId('/thermal-ablation')).toBe('thermal-ablation')
    expect(resolveSiteModuleId('/peripheral-ablation')).toBe('peripheral-ablation')
  })

  it('keeps virtual EBUS simulator artifacts out of public static access', () => {
    expect(
      isAdminOnlyEbusTrainingAssetPath('/socal-ebus-course/app/assets/Case001Page-abc.js'),
    ).toBe(true)
    expect(
      isAdminOnlyEbusTrainingAssetPath('/socal-ebus-course/app/assets/case_001_ct-abc.nrrd'),
    ).toBe(true)
    expect(isAdminOnlyEbusTrainingAssetPath('/socal-ebus-course/app/assets/index-abc.js')).toBe(
      false,
    )
    expect(
      getRequiredEntitlement('/socal-ebus-course/app/assets/Case001Page-abc.js', params()),
    ).toBe('site_admin')
    expect(isPublicPath('/socal-ebus-course/app/assets/Case001Page-abc.js')).toBe(false)
    expect(isPublicPath('/socal-ebus-course/app/assets/index-abc.js')).toBe(true)
  })

  it('allows generated static assets without making generated html public', () => {
    expect(isPublicPath('/socal-ebus-course/app/assets/module.js')).toBe(true)
    expect(isPublicPath('/socal-ebus-course/app/other.html')).toBe(false)
  })

  it('tracks PCCM course routes as site modules', () => {
    expect(resolveSiteModuleId('/pccm-intro-course')).toBe('pccm-intro-course')
    expect(resolveSiteModuleId('/pccm-intro-course/assessments/pleural_post')).toBe(
      'pccm-intro-course:assessments',
    )
  })

  it('tracks the medical thoracoscopy sections and keeps the manufacturer preview apart', () => {
    expect(resolveSiteModuleId('/medical-thoracoscopy/simulator')).toBe(
      'medical-thoracoscopy:simulator',
    )
    expect(isPublicListedPath('/medical-thoracoscopy/wolf-preview')).toBe(false)
  })

  it('tracks tracheostomy section routes as one site module family', () => {
    expect(resolveSiteModuleId('/tracheostomy')).toBe('tracheostomy')
    expect(resolveSiteModuleId('/es/tracheostomy/practice')).toBe('tracheostomy:practice')
  })

  it('tracks localized rigid bronchoscopy section routes as one site module family', () => {
    expect(resolveSiteModuleId('/rigid-bronchoscopy')).toBe('rigid-bronchoscopy')
    expect(resolveSiteModuleId('/en/rigid-bronchoscopy/learn')).toBe('rigid-bronchoscopy:learn')
    expect(resolveSiteModuleId('/es/rigid-bronchoscopy/practice')).toBe(
      'rigid-bronchoscopy:practice',
    )
    expect(resolveSiteModuleId('/zh-CN/rigid-bronchoscopy/assessment')).toBe(
      'rigid-bronchoscopy:assessment',
    )
  })

  it('tracks the therapeutic bronchoscopy hub without replacing child module identities', () => {
    expect(resolveSiteModuleId('/therapeutic-bronchoscopy')).toBe('therapeutic-bronchoscopy')
    expect(resolveSiteModuleId('/es/therapeutic-bronchoscopy')).toBe('therapeutic-bronchoscopy')
    expect(resolveSiteModuleId('/rigid-bronchoscopy')).toBe('rigid-bronchoscopy')
    expect(resolveSiteModuleId('/thermal-ablation')).toBe('thermal-ablation')
  })

  it('excludes the explorer from generic session progress without adding a course entitlement', () => {
    expect(resolveSiteModuleId('/airway-stent-mechanics')).toBeNull()
    expect(resolveSiteModuleId('/es/airway-stent-mechanics')).toBeNull()
    expect(getRequiredEntitlement('/airway-stent-mechanics', params())).toBeNull()
  })

  it('keeps legacy and unreviewed airway stent model derivatives behind the site-admin gate', () => {
    const modelPath = '/airway-stent-mechanics/models/v1/aero-laser-cut-covered.glb'

    expect(isAdminOnlyAirwayStentMechanicsAssetPath(modelPath)).toBe(true)
    expect(isAdminOnlyAirwayStentMechanicsAssetPath(`/es${modelPath}`)).toBe(true)
    expect(
      isAdminOnlyAirwayStentMechanicsAssetPath('/airway-stent-mechanics/models/v3/unreviewed.glb'),
    ).toBe(true)
    expect(isAdminOnlyAirwayStentMechanicsAssetPath('/airway-stent-mechanics')).toBe(false)
    expect(getRequiredEntitlement(modelPath, params())).toBe('site_admin')
    expect(isPublicPath(modelPath)).toBe(false)
  })

  it('allows signed-in learners to request rights-cleared v2 airway stent assets', () => {
    const modelPath = '/airway-stent-mechanics/models/v2/generic-silicone-tube.abc123.glb'
    const manifestPath = '/airway-stent-mechanics/models/v2/model-manifest.json'

    expect(isAuthenticatedAirwayStentMechanicsAssetPath(modelPath)).toBe(true)
    expect(isAuthenticatedAirwayStentMechanicsAssetPath(`/zh-CN${modelPath}`)).toBe(true)
    expect(isAuthenticatedAirwayStentMechanicsAssetPath(manifestPath)).toBe(true)
    expect(isAdminOnlyAirwayStentMechanicsAssetPath(modelPath)).toBe(false)
    expect(getRequiredEntitlement(modelPath, params())).toBeNull()
    expect(getRequiredEntitlement(manifestPath, params())).toBeNull()
    expect(isPublicPath(modelPath)).toBe(false)
    expect(isPublicPath(manifestPath)).toBe(false)
  })

  it('normalizes unsafe login redirects', () => {
    expect(resolveLoginRedirectPath('/resources', '?topic=rose')).toBe('/resources?topic=rose')
    expect(resolveLoginRedirectPath('//evil.example', '')).toBe('/')
  })
})

describe('paused seasonal courses', () => {
  const { isPausedCoursePath } = jest.requireActual('./access') as typeof import('./access')
  it.each([
    '/socal-ebus-course',
    '/es/socal-ebus-course',
    '/socal-ebus-course/app',
    '/socal-ebus-course/app/index.html',
    '/pccm-intro-course',
    '/zh-CN/pccm-intro-course/assessments/bronchoscopy_pre',
  ])('pauses course pages and old embedded bookmarks: %s', (path) => {
    expect(isPausedCoursePath(path, params())).toBe(true)
  })
  it('preserves standalone teaching assets, admin preview, and password callbacks', () => {
    expect(
      isPausedCoursePath(
        '/socal-ebus-course/app/index.html',
        params('publicTraining=1&publicScope=ebus'),
      ),
    ).toBe(false)
    expect(isPausedCoursePath('/socal-ebus-course/app/index.html', params('adminPreview=1'))).toBe(
      false,
    )
    expect(isPausedCoursePath('/socal-ebus-course/app', params('authCallback=1'))).toBe(false)
    expect(isPausedCoursePath('/socal-ebus-course/app/assets/module.js', params())).toBe(false)
    expect(isPausedCoursePath('/ebus-guided', params())).toBe(false)
    expect(isPausedCoursePath('/ebus-training', params())).toBe(false)
    expect(isPausedCoursePath('/admin/pccm-intro-course', params())).toBe(false)
  })
})

it('hides paused courses from navigation and search, including for administrators', () => {
  const { isVisibleModulePath } = jest.requireActual('@/lib/draft-modules')
  for (const path of ['/socal-ebus-course', '/pccm-intro-course', '/es/socal-ebus-course']) {
    expect(isVisibleModulePath(path)).toBe(false)
    expect(isVisibleModulePath(path, { isAdmin: true })).toBe(false)
  }
})
