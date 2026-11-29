/*
 * Small, defensive localStorage helpers shared by the LMS stores. A browser that refuses storage
 * (private mode, blocked site data) gets the empty value and nothing is claimed to be saved.
 */

export function readJson(key: string): unknown {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function writeJson(key: string, value: unknown): boolean {
  if (typeof window === 'undefined') return false
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Subscribe to one of the LMS change events, and to the same key changing in another tab. */
export function subscribeToStore(eventName: string, storageKey: string, onChange: () => void) {
  if (typeof window === 'undefined') return () => undefined
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === storageKey) onChange()
  }
  window.addEventListener(eventName, onChange)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(eventName, onChange)
    window.removeEventListener('storage', onStorage)
  }
}

export function announce(eventName: string) {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(eventName))
}
