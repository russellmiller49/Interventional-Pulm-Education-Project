/*
 * Where a visit came from, in words chosen here. A link's `utm_` values are matched against these
 * lists in the browser, before anything is stored or sent, and again on the server. Anything else
 * becomes `other`, so a link that carries somebody's name or address leaves no trace of it.
 *
 * To count a new channel or campaign, add it here. `docs/guest-metrics.md` has ready-made links.
 */
export const GUEST_SOURCES = [
  'linkedin',
  'newsletter',
  'email',
  'qr',
  'conference',
  'course',
  'youtube',
  'partner',
  'other',
] as const

export const GUEST_MEDIUMS = [
  'social',
  'email',
  'print',
  'talk',
  'video',
  'referral',
  'other',
] as const

export const GUEST_CAMPAIGNS = [
  'january-2027',
  'quick-challenges',
  'board-review',
  'other',
] as const

/** The kind of site a visitor followed a link from. `none` is also what a stripped referrer is. */
export const GUEST_REFERRERS = [
  'none',
  'search',
  'linkedin',
  'social',
  'assistant',
  'mail',
  'other-site',
] as const

export interface GuestOrigin {
  readonly source: (typeof GUEST_SOURCES)[number] | null
  readonly medium: (typeof GUEST_MEDIUMS)[number] | null
  readonly campaign: (typeof GUEST_CAMPAIGNS)[number] | null
  readonly referrer: (typeof GUEST_REFERRERS)[number]
}

const referrerDomains: readonly (readonly [GuestOrigin['referrer'], readonly string[]])[] = [
  // Before the search engines, whose domains these mail and assistant pages are on.
  [
    'mail',
    [
      'mail.google.com',
      'outlook.com',
      'outlook.live.com',
      'outlook.office.com',
      'outlook.office365.com',
      'mail.yahoo.com',
    ],
  ],
  [
    'assistant',
    [
      'chatgpt.com',
      'claude.ai',
      'perplexity.ai',
      'gemini.google.com',
      'copilot.microsoft.com',
      'openevidence.com',
    ],
  ],
  ['linkedin', ['linkedin.com', 'lnkd.in', 'com.linkedin.android']],
  [
    'social',
    [
      'x.com',
      'twitter.com',
      't.co',
      'facebook.com',
      'instagram.com',
      'threads.net',
      'reddit.com',
      'youtube.com',
      'bsky.app',
    ],
  ],
  ['search', ['bing.com', 'duckduckgo.com', 'search.yahoo.com', 'ecosia.org', 'baidu.com']],
]

const onDomain = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`)

/** The kind of site a referring host is. The host itself is not kept. */
export function referrerClass(host: string | null | undefined): GuestOrigin['referrer'] {
  if (!host) return 'none'
  const name = host.toLowerCase()
  for (const [kind, domains] of referrerDomains) {
    if (domains.some((domain) => onDomain(name, domain))) return kind
  }
  // google.com, www.google.co.uk and the rest, but not another service on a Google domain.
  if (/^(?:www\.)?google\.[a-z]{2,3}(?:\.[a-z]{2})?$/.test(name)) return 'search'
  return 'other-site'
}

function listed<T extends string>(list: readonly T[], value: string | null | undefined): T | null {
  const text = value?.trim().toLowerCase()
  if (!text) return null
  return list.find((item) => item === text) ?? list[list.length - 1]
}

export function guestOrigin(input: {
  source?: string | null
  medium?: string | null
  campaign?: string | null
  referrerHost?: string | null
}): GuestOrigin {
  return {
    source: listed(GUEST_SOURCES, input.source),
    medium: listed(GUEST_MEDIUMS, input.medium),
    campaign: listed(GUEST_CAMPAIGNS, input.campaign),
    referrer: referrerClass(input.referrerHost),
  }
}
