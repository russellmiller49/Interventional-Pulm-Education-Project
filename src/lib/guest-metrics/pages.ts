import { stripLocalePrefix } from '@/i18n/path'

/*
 * The pages a guest's visit is counted on: a closed list. A page that is not here is not counted,
 * so nothing with a private link, a research study or a manufacturer review in its address can be
 * sent, whatever is added to the site later. The browser sends the name below, never the address.
 */

export interface GuestPage {
  /** The page or module, for example `home`, `fluoroview` or `rigid-bronchoscopy:learn`. */
  readonly page: string
  /** The lesson, where a module has a page for each. */
  readonly lesson: string | null
}

export interface GuestPageKind {
  /** `learning`: a module, simulator, chapter or challenge. `browse`: a page that leads to one. */
  readonly kind: 'learning' | 'browse'
  /** `preview`: open by direct link while in development, so counted apart from the public site. */
  readonly group: 'public' | 'preview'
}

interface Section extends GuestPageKind {
  /** Named pages below the front page of the section. */
  readonly pages?: readonly string[]
  /** Any page below it, by its own short name. The server knows which names are real. */
  readonly each?: GuestPageKind['kind']
}

const browse: Section = { kind: 'browse', group: 'public' }
const learning: Section = { kind: 'learning', group: 'public' }
const preview: Section = { kind: 'learning', group: 'preview' }
const procedure = (...own: readonly string[]): Section => ({
  ...learning,
  pages: ['learn', 'practice', 'assessment', 'references', ...own],
})

const sections: Readonly<Record<string, Section>> = {
  search: browse,
  catalog: { ...browse, each: 'browse' },
  paths: { ...browse, each: 'browse' },
  challenges: { ...browse, each: 'learning' },
  plan: browse,
  progress: browse,
  programs: browse,
  resources: { ...browse, pages: ['creative-commons', 'vibe-coding-for-clinicians'] },
  'board-prep': { ...browse, each: 'learning' },
  'ebus-training': { ...browse, each: 'learning' },
  xr: learning,
  'airway-stent-mechanics': learning,
  'bronch-navigation-trainer': learning,
  fluoroview: learning,
  'journal-club-podcasts': learning,
  'tnm-9-staging': learning,
  'rigid-bronchoscopy': procedure(),
  'therapeutic-bronchoscopy': procedure('simulator'),
  'thermal-ablation': procedure('laser-lab', 'electrosurgery-lab'),
  'peripheral-ablation': procedure('compare'),
  tracheostomy: procedure(),
  'medical-thoracoscopy': procedure('simulator'),
  'mechanical-ventilation': preview,
  'icu-hemodynamics': preview,
  'mechanical-circulatory-support': preview,
  'cardiohelp-ecmo': preview,
  'peripheral-imaging': preview,
  'bronchoscopy-foundations': preview,
  'ebus-guided': preview,
  'eus-b-guided': preview,
  'eus-b-simulator': preview,
  'dolphin-bronchoscopy': preview,
  'board-navigator': preview,
  'literature-atlas': preview,
}

/** Pages whose name is not the start of their address. */
const named: Readonly<Record<string, readonly [string, GuestPageKind]>> = {
  '/': ['home', browse],
  '/learn/anatomy': ['anatomy', learning],
  '/learn/anatomy/airway': ['anatomy:airway', preview],
  '/intro-bronchoscopy/airway-anatomy': ['intro-bronchoscopy:airway-anatomy', preview],
  '/learn/anatomy/dolphin': ['anatomy:dolphin', preview],
  '/learn/anatomy/dolphin-airway': ['anatomy:dolphin-airway', preview],
  '/pleural-procedures/pleural-ultrasound-simulator': [
    'pleural-procedures:pleural-ultrasound-simulator',
    preview,
  ],
}

/** Modules that are counted as one page, however many addresses they have below them. */
const wholeModules: Readonly<Record<string, readonly [string, GuestPageKind]>> = {
  '/learn/anatomy/branch-tracing': ['anatomy:branch-tracing', preview],
}

const SHORT_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const isShortName = (value: string) => value.length <= 100 && SHORT_NAME.test(value)

/** What a guest's page is counted as, or null when it is not counted. */
export function guestPage(pathname: string): GuestPage | null {
  const path = stripLocalePrefix(pathname).pathname.replace(/\/+$/, '') || '/'
  if (named[path]) return { page: named[path][0], lesson: null }
  for (const [base, [page]] of Object.entries(wholeModules)) {
    if (path === base || path.startsWith(`${base}/`)) return { page, lesson: null }
  }

  const [root, sub, lesson, ...rest] = path.split('/').filter(Boolean)
  const section = Object.hasOwn(sections, root ?? '') ? sections[root] : undefined
  if (!section) return null
  if (!sub || root === 'xr') return { page: root, lesson: null }

  // A module in development, or one of its lessons: the module is what is counted.
  if (section.group === 'preview') return { page: root, lesson: null }
  if (section.pages?.includes(sub)) {
    if (!lesson) return { page: `${root}:${sub}`, lesson: null }
    if (sub === 'learn' && rest.length === 0 && isShortName(lesson)) {
      return { page: `${root}:learn`, lesson }
    }
    return root === 'resources' ? { page: `${root}:${sub}`, lesson: null } : null
  }
  if (section.each && !lesson && isShortName(sub)) return { page: `${root}:${sub}`, lesson: null }
  return null
}

/** The module a page name belongs to, for example `rigid-bronchoscopy`. */
export const guestPageRoot = (page: string) => page.split(':')[0]

/** Whether the page teaches or leads somewhere, or null when the name is not on the list. */
export function guestPageKind(page: string): GuestPageKind | null {
  for (const [name, kind] of [...Object.values(named), ...Object.values(wholeModules)]) {
    if (name === page) return { kind: kind.kind, group: kind.group }
  }
  const [root, sub, ...rest] = page.split(':')
  const section = Object.hasOwn(sections, root) ? sections[root] : undefined
  if (!section || rest.length > 0) return null
  if (sub === undefined) return { kind: section.kind, group: section.group }
  if (section.pages?.includes(sub)) return { kind: section.kind, group: section.group }
  if (section.each && isShortName(sub)) return { kind: section.each, group: section.group }
  return null
}
