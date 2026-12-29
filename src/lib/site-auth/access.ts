import { unlocalizedPathname } from '@/i18n/path'
import courseAvailability from '../../../config/course-availability.json'

export type SiteEntitlement =
  | 'ip_registry'
  | 'pccm_intro_course'
  | 'pccm_intro_course_admin_loma_linda'
  | 'pccm_intro_course_admin_ucsd'
  | 'preference_cards_builder'
  | 'site_admin'
  | 'socrates_editor'
  | 'socrates_participant'
  | 'socal_ebus_course'

const PUBLIC_EXACT_PATHS = new Set([
  '/forgot-password',
  '/health',
  '/api/scope-calibration',
  '/login',
  '/pocus',
  '/privacy',
  '/signup',
  '/terms',
  '/verify-email',
  '/auth/update-password',
])

/**
 * Released modules anyone may read without an account, and search engines may index. Owner decision,
 * 2026-12-22 (relaunch plan v2, section 3.1).
 *
 * Adding a path here publishes it. Only a released module belongs: a module in development goes in
 * the unlisted sets below, which keep it out of search. The signed-in proxy rules (session refresh,
 * unfinished registration) still run for someone who has a session.
 *
 * `/rigid-bronchoscopy/techniques` is left out on purpose: no technique video is approved yet and
 * nothing links to the page.
 */
const PUBLIC_LISTED_EXACT_PATHS = new Set([
  '/',
  '/airway-stent-mechanics',
  '/board-prep',
  '/bronch-navigation-trainer',
  '/community/code-of-conduct',
  '/ebus-training',
  '/fluoroview',
  '/journal-club-podcasts',
  '/learn/anatomy',
  '/medical-thoracoscopy',
  '/medical-thoracoscopy/assessment',
  '/medical-thoracoscopy/practice',
  '/medical-thoracoscopy/references',
  '/medical-thoracoscopy/simulator',
  '/peripheral-ablation',
  '/resources',
  '/rigid-bronchoscopy',
  '/rigid-bronchoscopy/assessment',
  '/rigid-bronchoscopy/learn',
  '/rigid-bronchoscopy/practice',
  '/rigid-bronchoscopy/references',
  '/search',
  '/therapeutic-bronchoscopy',
  '/thermal-ablation',
  '/tnm-9-staging',
  '/tracheostomy',
  '/xr',
])

const PUBLIC_LISTED_PATH_PREFIXES = [
  '/board-prep',
  '/ebus-training',
  // Not all of `/medical-thoracoscopy`: the manufacturer preview below it keeps its own rules.
  '/medical-thoracoscopy/learn',
  '/peripheral-ablation',
  '/rigid-bronchoscopy/learn',
  '/resources',
  '/therapeutic-bronchoscopy',
  '/thermal-ablation',
  '/tracheostomy',
  '/xr',
] as const

// The documents the listed simulator pages frame. They open with their page, but are not pages.
const PUBLIC_EMBED_DOCUMENT_PATHS = new Set([
  '/bronch-navigation-trainer/app',
  '/bronch-navigation-trainer/app/',
  '/bronch-navigation-trainer/app/index.html',
])

const PUBLIC_UNLISTED_EXACT_PATHS = new Set([
  '/learn/anatomy/airway',
  '/intro-bronchoscopy/airway-anatomy',
  '/learn/anatomy/branch-tracing',
  // The dolphin synchronized bronchoscopy case, beside the human one, and the whole-dolphin 3D
  // anatomy model: in development, reachable by direct link.
  '/learn/anatomy/dolphin-airway',
  '/learn/anatomy/dolphin',
  // The Dolphin Bronchoscopy module for veterinarians, built on the two dolphin pages above: in
  // development, reachable by direct link, noindex.
  '/dolphin-bronchoscopy',
  '/baxter-crrt',
  '/cardiohelp-ecmo',
  // Phase D1 device-intelligence routes (decision D-03 as modified, 2026-08-08): every new
  // route stays public-unlisted and noindex throughout D1. Public indexing is a separate
  // owner launch decision and would need a new tier class, not membership here.
  '/clinical-roles',
  '/critical-care',
  '/devices',
  '/icu-hemodynamics',
  '/mechanical-circulatory-support',
  '/mechanical-ventilation',
  '/hamilton-c6-ventilation',
  // Reachable without an account, like the fully-public paths above, but it is a module in
  // development rather than a sign-in page — so it belongs here, where it also gets
  // noindex/noarchive instead of being search-indexable.
  '/peripheral-imaging',
  // The bronchoscopy foundations course is in development alongside the earlier intro course,
  // which keeps `/intro-bronchoscopy` and its enrollment gate until the owner decides on a cutover.
  '/bronchoscopy-foundations',
  // The IP Board Navigator: a personalized objective-level learning layer over the board-prep
  // library, in development. Reachable by direct link without an account, noindex.
  '/board-navigator',
  '/ebus-guided',
  // The EUS-B guided course: reachable by direct link, noindex. Its lab is a public training
  // embed of the EBUS course build, like the simulator's.
  '/eus-b-guided',
  // The EUS-B simulator is a development preview: reachable by direct link, noindex. Its page
  // embeds a standalone entry of the EBUS course build, which is already a public training embed.
  '/eus-b-simulator',
  // The Literature Atlas tester preview: a read-only evidence map framed from the Atlas service
  // through `/api/literature-atlas/`. Reachable by direct link without an account, noindex.
  '/literature-atlas',
  '/pleural-procedures/pleural-ultrasound-simulator',
  '/preference-cards',
  '/procedures',
  '/socrates-demo',
  '/socrates',
  // The private manufacturer review of Medical Thoracoscopy: its hub and the three pages the hub
  // opens, never the rest of `/medical-thoracoscopy`. Every one of these pages, the sign-in
  // endpoints and the model and file endpoints check their own server-side review session on
  // every request, and all of them are not found unless the host enables the preview.
  '/medical-thoracoscopy/wolf-preview',
  '/medical-thoracoscopy/wolf-preview/device-explorer',
  '/medical-thoracoscopy/wolf-preview/pleural-model-progress',
  '/medical-thoracoscopy/wolf-preview/portable-trainer-concept',
])

// Public-unlisted modules whose subroutes (e.g. /cardiohelp-ecmo/learn) share
// the parent's access and noindex treatment.
const PUBLIC_UNLISTED_PATH_PREFIXES = [
  '/learn/anatomy/airway',
  '/airway-anatomy',
  '/intro-bronchoscopy/airway-anatomy',
  '/branch-tracing',
  '/learn/anatomy/branch-tracing',
  '/baxter-crrt',
  '/cardiohelp-ecmo',
  // Phase D1 device-intelligence subroutes share the parents' unlisted/noindex treatment.
  '/clinical-roles',
  '/critical-care',
  '/devices',
  '/icu-hemodynamics',
  '/mechanical-circulatory-support',
  '/mechanical-ventilation',
  // The peripheral bronchoscopy imaging course is in development: its hub, Learn, Practice and
  // Assess routes are reachable by direct link and stay noindex. The original FluoroView
  // simulator at `/fluoroview` is a separate module and keeps its own treatment.
  '/peripheral-imaging',
  // The bronchoscopy foundations course (hub, Learn, Practice, Assess, Reference) is in development
  // and reachable by direct link, noindex. `/intro-bronchoscopy` is a separate module.
  '/bronchoscopy-foundations',
  // The Dolphin Bronchoscopy module (hub, Learn, Practice, Integrated cases, Reference).
  '/dolphin-bronchoscopy',
  // The IP Board Navigator (Today, knowledge map, repair lab, progress, curriculum).
  '/board-navigator',
  '/ebus-guided',
  // The EUS-B guided course (overview, lessons).
  '/eus-b-guided',
  '/literature-atlas',
  // Beta testers reach the card builder and catalog by direct link without an account.
  // Saving a card still needs one — cards are per-user rows under row-level security.
  '/preference-cards',
  '/procedures',
] as const

function isPublicUnlistedMatch(normalizedPathname: string) {
  return (
    PUBLIC_UNLISTED_EXACT_PATHS.has(normalizedPathname) ||
    PUBLIC_UNLISTED_PATH_PREFIXES.some((prefix) => normalizedPathname.startsWith(`${prefix}/`))
  )
}

function isPublicListedMatch(normalizedPathname: string) {
  return (
    PUBLIC_LISTED_EXACT_PATHS.has(normalizedPathname) ||
    (PUBLIC_LISTED_PATH_PREFIXES.some((prefix) => normalizedPathname.startsWith(`${prefix}/`)) &&
      !isStaticAssetPath(normalizedPathname))
  )
}

/*
 * Pages of the rebuilt interface (`src/features/site-interface`) that open without an account. Each
 * of them answers "not found" to anyone the new interface is not switched on for, so listing them
 * here publishes nothing before launch. `/account` and a program's own page need an account.
 */
const INTERFACE_EXACT_PATHS = new Set([
  '/catalog',
  '/challenges',
  '/paths',
  '/plan',
  '/programs',
  '/progress',
])
const INTERFACE_PATH_PREFIXES = ['/catalog', '/challenges', '/paths'] as const
/** About the reader rather than about a subject, so never a search result. */
const INTERFACE_PERSONAL_PATHS = new Set(['/plan', '/programs', '/progress'])

function isInterfaceMatch(normalizedPathname: string) {
  return (
    INTERFACE_EXACT_PATHS.has(normalizedPathname) ||
    (INTERFACE_PATH_PREFIXES.some((prefix) => normalizedPathname.startsWith(`${prefix}/`)) &&
      !isStaticAssetPath(normalizedPathname))
  )
}

const PUBLIC_PREFIXES = [
  '/_next/',
  '/api/auth/callback',
  '/api/image-proxy',
  '/api/public/',
  '/auth/callback',
  '/pocus/auth/callback',
]

const STATIC_FILE_PATTERN =
  /\.(?:avif|bin|br|css|gif|glb|gltf|gz|ico|jpeg|jpg|js|json|map|mp4|mjs|nrrd|png|raw|stl|svg|txt|usdz|wasm|webmanifest|webp|woff|woff2|xml|zst)$/i

export function isStaticAssetPath(pathname: string) {
  return STATIC_FILE_PATTERN.test(unlocalizedPathname(pathname))
}

export function isLegacyEbusGatewayPath(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)

  return (
    normalizedPathname === '/socal-ebus-course/app' ||
    normalizedPathname === '/socal-ebus-course/app/' ||
    normalizedPathname === '/socal-ebus-course/app/index.html'
  )
}

/** Course shells are paused; assets remain shared with standalone EBUS/TNM training. */
export function isPausedCoursePath(pathname: string, searchParams: URLSearchParams) {
  const path = unlocalizedPathname(pathname)
  if (
    !courseAvailability.pccmIntroCourseOpen &&
    (path === '/pccm-intro-course' || path.startsWith('/pccm-intro-course/'))
  )
    return true
  if (
    courseAvailability.socalEbusCourseOpen ||
    !(path === '/socal-ebus-course' || path.startsWith('/socal-ebus-course/'))
  )
    return false
  if (isAdminEbusPreviewEmbed(path, searchParams)) return false
  if (isPublicTrainingEmbed(path, searchParams)) return false
  // Existing emailed password-reset links still need the embedded auth handler.
  if (isLegacyEbusGatewayPath(path) && searchParams.get('authCallback') === '1') return false
  return !isStaticAssetPath(path)
}

export function isCtAlignmentSandboxPath(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)

  return (
    normalizedPathname === '/learn/anatomy/ct-alignment' ||
    normalizedPathname.startsWith('/learn/anatomy/ct-alignment/')
  )
}

export function isAdminOnlyAirwayStentMechanicsAssetPath(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)

  return (
    normalizedPathname.startsWith('/airway-stent-mechanics/models/') &&
    !isAuthenticatedAirwayStentMechanicsAssetPath(normalizedPathname)
  )
}

export function isAuthenticatedAirwayStentMechanicsAssetPath(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)

  return (
    normalizedPathname === '/airway-stent-mechanics/models/v2' ||
    normalizedPathname.startsWith('/airway-stent-mechanics/models/v2/')
  )
}

export function isPccmIntroCourseSharedModulePath(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)

  return (
    normalizedPathname === '/intro-bronchoscopy' ||
    normalizedPathname.startsWith('/intro-bronchoscopy/') ||
    normalizedPathname === '/pleural-procedures' ||
    normalizedPathname.startsWith('/pleural-procedures/')
  )
}

export function isPccmIntroCourseAdminDashboardPath(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)

  return (
    normalizedPathname === '/admin/pccm-intro-course' ||
    normalizedPathname.startsWith('/admin/pccm-intro-course/')
  )
}

export function isAdminOnlyEbusTrainingAssetPath(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)

  if (!normalizedPathname.startsWith('/socal-ebus-course/app/')) {
    return false
  }

  return (
    normalizedPathname.startsWith('/socal-ebus-course/app/pipelines/') ||
    /\/assets\/(?:Case001Page-|CT_segmentation_[12]-|case_001_(?:ct|segmentation)-|itk-wasm-pipeline\.worker-)/.test(
      normalizedPathname,
    )
  )
}

export function isPublicPath(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)

  // Literature is site-admin-only even when a path happens to end in an asset-like suffix. The
  // generic static-file rule below must never turn a future reviewed JSON/TXT export into a public
  // URL before the entitlement check runs.
  if (
    normalizedPathname.startsWith('/socrates/') ||
    normalizedPathname === '/admin/socrates' ||
    normalizedPathname.startsWith('/admin/socrates/') ||
    normalizedPathname === '/development-beta' ||
    normalizedPathname.startsWith('/development-beta/') ||
    normalizedPathname === '/admin/module-feedback' ||
    normalizedPathname.startsWith('/admin/module-feedback/') ||
    normalizedPathname === '/literature' ||
    normalizedPathname.startsWith('/literature/') ||
    normalizedPathname === '/admin/literature' ||
    normalizedPathname.startsWith('/admin/literature/')
  ) {
    return false
  }

  if (
    isAdminOnlyAirwayStentMechanicsAssetPath(normalizedPathname) ||
    isAuthenticatedAirwayStentMechanicsAssetPath(normalizedPathname) ||
    isAdminOnlyEbusTrainingAssetPath(normalizedPathname)
  ) {
    return false
  }

  if (
    PUBLIC_EXACT_PATHS.has(normalizedPathname) ||
    isPublicListedMatch(normalizedPathname) ||
    isInterfaceMatch(normalizedPathname) ||
    PUBLIC_EMBED_DOCUMENT_PATHS.has(normalizedPathname) ||
    isPublicUnlistedMatch(normalizedPathname)
  ) {
    return true
  }

  if (PUBLIC_PREFIXES.some((prefix) => normalizedPathname.startsWith(prefix))) {
    return true
  }

  if (isLegacyEbusGatewayPath(normalizedPathname)) {
    return true
  }

  if (
    normalizedPathname.startsWith('/socal-ebus-course/app/') &&
    isStaticAssetPath(normalizedPathname)
  ) {
    return true
  }

  if (
    normalizedPathname.startsWith('/bronch-navigation-trainer/app/') &&
    isStaticAssetPath(normalizedPathname)
  ) {
    return true
  }

  return isStaticAssetPath(normalizedPathname)
}

export function isPublicUnlistedPath(pathname: string) {
  return isPublicUnlistedMatch(unlocalizedPathname(pathname))
}

/** A released page that opens without an account and may be indexed. */
export function isPublicListedPath(pathname: string) {
  return isPublicListedMatch(unlocalizedPathname(pathname))
}

/** A page of the rebuilt interface that a guest can read once the interface is on. */
export function isInterfacePath(pathname: string) {
  return isInterfaceMatch(unlocalizedPathname(pathname))
}

/** Whether search engines may index an interface page once the interface is live. */
export function isIndexableInterfacePath(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)
  return isInterfaceMatch(normalizedPathname) && !INTERFACE_PERSONAL_PATHS.has(normalizedPathname)
}

/** An embedded simulator document, which opens with its page but should not be a search result. */
export function isPublicEmbedDocumentPath(pathname: string) {
  return PUBLIC_EMBED_DOCUMENT_PATHS.has(unlocalizedPathname(pathname))
}

export function isAuthPath(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)

  return (
    normalizedPathname === '/login' ||
    normalizedPathname === '/signup' ||
    normalizedPathname === '/forgot-password' ||
    normalizedPathname === '/verify-email' ||
    normalizedPathname === '/auth/update-password' ||
    normalizedPathname.startsWith('/auth/callback')
  )
}

export function isPublicTrainingEmbed(pathname: string, searchParams: URLSearchParams) {
  const normalizedPathname = unlocalizedPathname(pathname)

  if (!normalizedPathname.startsWith('/socal-ebus-course/app')) {
    return false
  }

  if (searchParams.get('adminPreview') === '1') {
    return false
  }

  const publicScope = searchParams.get('publicScope')
  return (
    searchParams.get('publicTraining') === '1' && (publicScope === 'ebus' || publicScope === 'tnm')
  )
}

export function isAdminEbusPreviewEmbed(pathname: string, searchParams: URLSearchParams) {
  return (
    isLegacyEbusGatewayPath(unlocalizedPathname(pathname)) &&
    searchParams.get('adminPreview') === '1'
  )
}

export function getRequiredEntitlement(
  pathname: string,
  searchParams: URLSearchParams,
): SiteEntitlement | null {
  const normalizedPathname = unlocalizedPathname(pathname)

  if (
    isAdminOnlyAirwayStentMechanicsAssetPath(normalizedPathname) ||
    isAdminOnlyEbusTrainingAssetPath(normalizedPathname)
  ) {
    return 'site_admin'
  }

  if (normalizedPathname.startsWith('/socrates/')) return 'socrates_participant'

  if (normalizedPathname === '/admin' || normalizedPathname.startsWith('/admin/')) {
    return 'site_admin'
  }

  if (normalizedPathname === '/literature' || normalizedPathname.startsWith('/literature/')) {
    return 'site_admin'
  }

  if (normalizedPathname.startsWith('/ip-registry')) {
    return 'ip_registry'
  }

  if (normalizedPathname.startsWith('/pccm-intro-course')) {
    return 'pccm_intro_course'
  }

  if (
    normalizedPathname === '/socrates-library' ||
    normalizedPathname.startsWith('/socrates-library/') ||
    normalizedPathname === '/socrates-builder' ||
    normalizedPathname.startsWith('/socrates-builder/')
  ) {
    return 'socrates_editor'
  }

  if (isAdminEbusPreviewEmbed(normalizedPathname, searchParams)) {
    return 'site_admin'
  }

  if (normalizedPathname.startsWith('/socal-ebus-course/app')) {
    return isLegacyEbusGatewayPath(normalizedPathname) ||
      isPublicTrainingEmbed(normalizedPathname, searchParams)
      ? null
      : 'socal_ebus_course'
  }

  if (normalizedPathname.startsWith('/socal-ebus-course')) {
    return 'socal_ebus_course'
  }

  return null
}

export function resolveLoginRedirectPath(pathname: string, search: string) {
  const target = `${pathname}${search}`
  if (!target.startsWith('/') || target.startsWith('//')) {
    return '/'
  }
  return target
}

export function resolveSiteModuleId(pathname: string) {
  const normalizedPathname = unlocalizedPathname(pathname)
  const segments = normalizedPathname.split('/').filter(Boolean)
  const first = segments[0]

  if (
    !first ||
    isAuthPath(normalizedPathname) ||
    normalizedPathname.startsWith('/api') ||
    normalizedPathname.startsWith('/pocus')
  ) {
    return null
  }

  // The beta review address of the live anatomy lesson counts as the lesson itself.
  if (normalizedPathname === '/development-beta/live-anatomy/lesson') {
    return 'intro-bronchoscopy:airway-anatomy'
  }

  if (first === 'board-prep') {
    return segments[1] ? `board-prep:${segments[1]}` : 'board-prep'
  }

  if (first === 'ebus-training') {
    return segments[1] ? `ebus-training:${segments[1]}` : 'ebus-training'
  }

  if (first === 'pleural-procedures') {
    return segments[1] ? `pleural-procedures:${segments[1]}` : 'pleural-procedures'
  }

  if (first === 'critical-care') {
    return 'critical-care'
  }

  if (first === 'icu-simulation') {
    return 'icu-simulation'
  }

  if (first === 'learn' && segments[1] === 'anatomy') {
    return 'anatomy'
  }

  if (first === 'education') {
    return segments.slice(0, 3).join(':')
  }

  if (first === 'mechanical-ventilation' || first === 'hamilton-c6-ventilation') {
    return 'mechanical-ventilation'
  }

  if (first === 'icu-hemodynamics') {
    return 'icu-hemodynamics'
  }

  if (first === 'mechanical-circulatory-support') {
    return 'mechanical-circulatory-support'
  }

  if (first === 'baxter-crrt') {
    return 'baxter-crrt'
  }

  if (first === 'socrates') return 'socrates'

  if (first === 'socrates-demo') {
    return 'socrates-demo'
  }

  if (first === 'socrates-builder') {
    return 'socrates-builder'
  }

  if (first === 'preference-cards') {
    return 'preference-cards'
  }

  // Phase D1 device-intelligence areas carry their own analytics identities so atlas,
  // role, and procedure traffic is separable from the preserved preference-card module.
  if (first === 'devices') {
    return 'device-intelligence:devices'
  }

  if (first === 'clinical-roles') {
    return 'device-intelligence:clinical-roles'
  }

  if (first === 'procedures') {
    return 'device-intelligence:procedures'
  }

  if (first === 'literature') {
    return 'literature'
  }

  // Collapse subroutes (hub/learn/practice/assess) into one module id so
  // page views and in-module analytics stay joined.
  if (first === 'cardiohelp-ecmo') {
    return 'cardiohelp-ecmo'
  }

  if (first === 'peripheral-imaging') {
    return 'peripheral-imaging'
  }

  if (first === 'dolphin-bronchoscopy') return 'dolphin-bronchoscopy'

  if (first === 'ebus-guided') return 'ebus-guided'

  if (first === 'eus-b-guided') return 'eus-b-guided'

  if (first === 'eus-b-simulator') return 'eus-b-simulator'

  if (first === 'challenges') return segments[1] ? `challenges:${segments[1]}` : 'challenges'

  if (first === 'literature-atlas') return 'literature-atlas'

  if (first === 'bronchoscopy-foundations') {
    return 'bronchoscopy-foundations'
  }

  if (first === 'board-navigator') return 'board-navigator'

  if (
    first === 'pccm-intro-course' ||
    first === 'bronch-navigation-trainer' ||
    first === 'fluoroview' ||
    first === 'intro-bronchoscopy' ||
    first === 'journal-club-podcasts' ||
    first === 'medical-thoracoscopy' ||
    first === 'peripheral-ablation' ||
    first === 'rapid-onsite-cytology' ||
    first === 'resources' ||
    first === 'rigid-bronchoscopy' ||
    first === 'therapeutic-bronchoscopy' ||
    first === 'thermal-ablation' ||
    first === 'tracheostomy' ||
    first === 'tnm-9-staging' ||
    first === 'xr'
  ) {
    return segments.slice(0, 2).join(':')
  }

  return null
}
