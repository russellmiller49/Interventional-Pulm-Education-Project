export const MAX_AUDIO_SECONDS = 6 * 60 * 60
export type AudioRange = [number, number]

export function addAudioRange(ranges: AudioRange[], start: number, end: number): AudioRange[] {
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) return ranges
  const merged: AudioRange[] = []
  for (const [a, b] of [...ranges, [start, end] as AudioRange].sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1)
    if (last && a <= last[1]) last[1] = Math.max(last[1], b)
    else merged.push([a, b])
  }
  return merged
}

export function audioPlaybackDelta(
  from: number, to: number, wallSeconds: number, rate: number,
): number {
  const mediaSeconds = to - from
  if (
    ![from, to, wallSeconds, rate].every(Number.isFinite) || from < 0 ||
    rate < 0.25 || rate > 4 || mediaSeconds <= 0 || wallSeconds <= 0 ||
    mediaSeconds > rate * (wallSeconds + 0.15) + 0.12
  ) return 0
  return Math.min(wallSeconds, mediaSeconds / rate)
}

export function resolveBoardAudioSnapshot(value: unknown, validChapter: (slug: string) => boolean) {
  if (!value || typeof value !== 'object') return null
  const { chapterSlug, sessionId, listenedSeconds, coveredSeconds, durationSeconds } =
    value as Record<string, unknown>
  const count = (v: unknown): v is number =>
    typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= MAX_AUDIO_SECONDS
  if (
    typeof chapterSlug !== 'string' || chapterSlug.length > 128 || !validChapter(chapterSlug) ||
    typeof sessionId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId) ||
    !count(listenedSeconds) || !count(durationSeconds) ||
    !count(coveredSeconds) || coveredSeconds > durationSeconds
  ) return null
  return { chapterSlug, sessionId, listenedSeconds, coveredSeconds, durationSeconds }
}
