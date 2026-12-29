/** Where the browser keeps the visit until the tab closes. */
export const GUEST_VISIT_STORAGE_KEY = 'ip-guest-visit-v2'
/** The first version kept campaign text as it was typed in the link. Removed when found. */
export const OLD_GUEST_VISIT_STORAGE_KEY = 'ip-guest-visit'
export const GUEST_VISIT_ENDPOINT = '/api/guest-visits'
export const MAX_GUEST_ACTIVE_SECONDS = 14_400
/** Page views and events one tab can report. Past this a tab is not somebody reading. */
export const MAX_GUEST_VIEWS = 200
export const MAX_GUEST_EVENTS_PER_REPORT = 10
