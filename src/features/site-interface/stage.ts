import siteInterface from '../../../config/site-interface.json'

/*
 * Release stage of the rebuilt interface (new shell, catalog, learner home, study plans and
 * program tools). A source-controlled setting, like `config/course-availability.json`: changing it
 * takes a rebuild and a deployment.
 *
 *   off      The rebuild is inert. Its pages answer 404 and the current site is untouched.
 *   preview  The current site is what everyone gets. A viewer who is allowed to preview (a
 *            `site_admin` in production; anyone on a development server) can switch the new
 *            interface on for their own browser, and off again.
 *   live     Everyone gets the new interface. Launch is this one value.
 *
 * `docs/site-rebuild.md` lists what else launch needs.
 */
export type SiteInterfaceStage = 'off' | 'preview' | 'live'

const stages: readonly SiteInterfaceStage[] = ['off', 'preview', 'live']

function readStage(value: unknown): SiteInterfaceStage {
  return stages.includes(value as SiteInterfaceStage) ? (value as SiteInterfaceStage) : 'off'
}

export const SITE_INTERFACE_STAGE: SiteInterfaceStage = readStage(siteInterface.stage)

/**
 * The languages the new interface is written in. A reader in any other language keeps the current,
 * translated site in every stage, so launching in English takes nothing away from them.
 */
const interfaceLocales: readonly string[] = siteInterface.locales

export function interfaceServesLocale(locale: string | null | undefined) {
  // No locale to go by (an API route) is not a reason to refuse.
  return !locale || interfaceLocales.includes(locale)
}

/** The stage as a reader in this language meets it. */
export function interfaceStageFor(locale: string | null | undefined): SiteInterfaceStage {
  return interfaceServesLocale(locale) ? SITE_INTERFACE_STAGE : 'off'
}

/**
 * Who may use the training-program tools (the director view, joining, assigning).
 *
 *   coming-soon  Nobody but a site admin, who can look at them. Everyone else sees what is planned.
 *                Enforced in the API, not only in the page.
 *   open         Directors who have been approved, and the trainees they invite.
 *
 * The tools are planned as a paid subscription. There is no price, checkout or purchase anywhere in
 * this code, and opening the tools is a separate decision from launching the interface.
 */
export type ProgramToolsStage = 'coming-soon' | 'open'

export const PROGRAM_TOOLS_STAGE: ProgramToolsStage =
  siteInterface.programTools === 'open' ? 'open' : 'coming-soon'

export function canUseProgramTools(
  viewer: { readonly isAdmin: boolean },
  stage: ProgramToolsStage = PROGRAM_TOOLS_STAGE,
) {
  return stage === 'open' || viewer.isAdmin
}

/** Robots metadata for an interface page that is worth finding by search once it is live. */
export const interfaceRobots =
  SITE_INTERFACE_STAGE === 'live' ? undefined : { index: false, follow: false }

/** Set for one browser by `POST /api/site-interface` while the stage is `preview`. */
export const SITE_INTERFACE_COOKIE = 'ip_interface'
export const SITE_INTERFACE_COOKIE_ON = 'next'
export const SITE_INTERFACE_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30

/** `<html data-interface="next">` marks a document that is showing the new interface. */
export const SITE_INTERFACE_ATTRIBUTE = 'data-interface'

export function isPreviewCookieOn(value: string | undefined | null) {
  return value === SITE_INTERFACE_COOKIE_ON
}

/**
 * Whether the new interface is what this viewer gets.
 *
 * `canPreview` is decided on the server from the account, never from the cookie: the cookie only
 * records that someone who may preview asked to.
 */
export function isNewInterfaceActive(input: {
  stage?: SiteInterfaceStage
  locale?: string | null
  previewCookie: string | undefined | null
  canPreview: boolean
}) {
  const stage = input.stage ?? SITE_INTERFACE_STAGE
  if (!interfaceServesLocale(input.locale)) return false
  if (stage === 'live') return true
  if (stage === 'off') return false
  return input.canPreview && isPreviewCookieOn(input.previewCookie)
}
