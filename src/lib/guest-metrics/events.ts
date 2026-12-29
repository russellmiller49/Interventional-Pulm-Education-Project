/*
 * What a visitor without an account can be counted as having done, beyond opening pages. A closed
 * list: an event is one of these names about one subject the site already knows (a module, a
 * challenge, a placement). Never what was typed, searched for or answered.
 */
export const GUEST_EVENTS = [
  /** Opened a module from a card or a list. Subject: the module. */
  'card_select',
  /** Chose a module or page from the search box. The words searched for are not kept. */
  'search_select',
  /** Opened a quick challenge. Subject: the challenge. */
  'challenge_open',
  /** Reached the end of a quick challenge, worked through or shown. */
  'challenge_finish',
  /** Went on to another case or another challenge. */
  'challenge_another',
  /** Followed a suggestion at the end of a challenge. Subject: the module it led to. */
  'challenge_followup',
  /** Reached the end of a lesson or section. Subject: the module, never the lesson's answers. */
  'lesson_finish',
  /** Pressed a "create a free account" link. Subject: where it was. */
  'signup_select',
] as const

export type GuestEventName = (typeof GUEST_EVENTS)[number]

/** Where a "create a free account" link can be. */
export const SIGNUP_PLACEMENTS = [
  'header',
  'menu',
  'home',
  'plan',
  'progress',
  'module',
  'path',
  'challenge',
  'challenges',
] as const

export type SignupPlacement = (typeof SIGNUP_PLACEMENTS)[number]

export interface GuestEventDetail {
  readonly event: GuestEventName
  readonly subject: string
}

export const GUEST_EVENT = 'ip-guest:event'

/**
 * Say that something happened. The guest visit tracker, if this browser is being counted at all,
 * picks it up; with no tracker on the page, or for someone signed in, nothing is sent.
 */
export function recordGuestEvent(event: GuestEventName, subject: string) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent<GuestEventDetail>(GUEST_EVENT, { detail: { event, subject } }),
  )
}
