import { Headphones } from 'lucide-react'

import { boardReviewChapters } from '@/data/board-review'
import { supabaseAdmin } from '@/lib/supabase/admin'

type Usage = {
  chapter_slug: string | null
  listeners: number
  sessions: number
  listened_seconds: number
  completed_sessions: number
}

export async function BoardReviewAudioUsage() {
  const result = await supabaseAdmin?.rpc('board_review_audio_summary')
  const rows = result?.error ? null : (result?.data as Usage[] | null | undefined)
  const total = rows?.find((row) => row.chapter_slug === null)
  const titles = new Map(boardReviewChapters.map((chapter) => [chapter.slug, chapter.title]))
  const chapters = (rows ?? []).filter((row) => row.chapter_slug !== null)
    .sort((a, b) => b.listened_seconds - a.listened_seconds || (a.chapter_slug ?? '').localeCompare(b.chapter_slug ?? ''))
  return (
    <section id="board-review-audio" className="space-y-4 rounded-lg border bg-card p-4">
      <header>
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Headphones className="h-5 w-5" aria-hidden /> Board Review Audio Companion
        </h2>
        <p className="text-sm text-muted-foreground">
          Audio playback since tracking began. Admin accounts are excluded; page views and file requests are not counted.
        </p>
      </header>
      {!rows ? (
        <p className="text-sm text-muted-foreground">Audio tracking data is unavailable.</p>
      ) : !total?.sessions ? (
        <p className="text-sm text-muted-foreground">No non-admin listening sessions recorded yet.</p>
      ) : (
        <>
          <p className="text-sm">
            {total.listeners} unique listeners · {total.sessions} sessions · {minutes(total.listened_seconds)} listened · {total.completed_sessions} completed
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <caption className="sr-only">Board Review listening by chapter</caption>
              <thead className="border-b text-muted-foreground">
                <tr>
                  {['Chapter', 'Unique listeners', 'Sessions', 'Minutes listened', 'Completed sessions'].map((heading) => (
                    <th key={heading} scope="col" className="px-3 py-2 font-medium">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chapters.map((row) => (
                  <tr key={row.chapter_slug} className="border-b last:border-b-0">
                    <td className="px-3 py-2 font-medium">{titles.get(row.chapter_slug ?? '') ?? row.chapter_slug}</td>
                    <td className="px-3 py-2">{row.listeners}</td>
                    <td className="px-3 py-2">{row.sessions}</td>
                    <td className="px-3 py-2">{(row.listened_seconds / 60).toFixed(1)}</td>
                    <td className="px-3 py-2">{row.completed_sessions} ({Math.round(row.completed_sessions / row.sessions * 100)}%)</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Completion means at least 95% of the chapter actually played in one session. Seeking ahead doesn’t count.
          </p>
        </>
      )}
    </section>
  )
}

function minutes(seconds: number) {
  return `${(seconds / 60).toFixed(1)} min`
}
