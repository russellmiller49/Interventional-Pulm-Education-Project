import { createStore } from './store'

const KEY = 'pleural-ultrasound-simulator:finished'

/** Finished lessons and patients, remembered on this device. */
export const progress = createStore<{ finished: readonly string[] }>({ finished: [] })

export function recallProgress(): void {
  try {
    const kept: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? '[]')
    if (Array.isArray(kept)) {
      progress.set({ finished: kept.filter((id): id is string => typeof id === 'string') })
    }
  } catch {
    // Storage can be blocked or hold something else; start with nothing finished.
  }
}

export function finish(id: string): void {
  const { finished } = progress.get()
  if (finished.includes(id)) return
  progress.set({ finished: [...finished, id] })
  try {
    window.localStorage.setItem(KEY, JSON.stringify(progress.get().finished))
  } catch {
    // Kept for this visit only.
  }
}
