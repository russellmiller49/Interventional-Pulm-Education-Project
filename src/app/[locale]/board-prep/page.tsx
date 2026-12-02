import type { Metadata } from 'next'
import type { Route } from 'next'
import Link from 'next/link'
import { setRequestLocale } from 'next-intl/server'

import { BoardReviewCatalog } from '@/components/board-review/BoardReviewCatalog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { boardReviewCategoryLabels } from '@/data/board-review'
import { defaultLocale, isActiveLocale } from '@/i18n/locale'
import { localizePath } from '@/i18n/path'
import { listBoardReviewChapters } from '@/lib/board-review-loader'
import { HandoffContent } from '@/i18n/handoff'
import { localizeHandoffServerValue } from '@/i18n/handoff-server'

const handoffMetadata: Metadata = {
  title: 'IP Board Review, Second Edition',
  description:
    'Second edition: 24 chapters rewritten to exam depth, each with an audio companion, and a rapid review of the landmark trials, with board-style vignettes and current guidelines.',
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  return localizeHandoffServerValue(locale, handoffMetadata)
}

interface BoardPrepPageProps {
  params: Promise<{ locale: string }>
}

export default async function BoardPrepPage({ params }: BoardPrepPageProps) {
  const { locale: rawLocale } = await params
  const locale = isActiveLocale(rawLocale) ? rawLocale : defaultLocale
  setRequestLocale(locale)

  const chapters = listBoardReviewChapters(locale)
  const totalMinutes = chapters.reduce((sum, chapter) => sum + chapter.estimatedMinutes, 0)
  const firstChapterPath = localizePath(`/board-prep/${chapters[0]?.slug ?? ''}`, locale) as Route

  return (
    <HandoffContent>
      {
        <div className="space-y-16 py-16">
          <section className="container grid gap-10 overflow-hidden rounded-3xl border border-border/70 bg-card/70 p-8 md:grid-cols-[1.3fr_0.7fr] md:p-12">
            <div className="space-y-6">
              <div className="flex flex-wrap gap-2">
                <Badge
                  variant="info"
                  className="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em]"
                >
                  IP board prep
                </Badge>
                <Badge
                  variant="success"
                  className="rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.3em]"
                >
                  Second edition
                </Badge>
              </div>
              <div className="space-y-4">
                <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
                  Interactive board review for interventional pulmonology
                </h1>
                <p className="text-lg text-muted-foreground md:text-xl">
                  Second edition: all 24 chapters are rewritten to exam depth, teaching the next
                  step, the threshold and the complication through board-style vignettes, with
                  current guidelines and an audio companion for each. A 25th chapter gives a rapid
                  review of the landmark trials.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                {Object.entries(boardReviewCategoryLabels).map(([key, label]) => (
                  <Badge key={key} variant="outline" className="rounded-full px-3 py-1">
                    {label}
                  </Badge>
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild size="lg">
                  <Link href={firstChapterPath}>Start with first chapter</Link>
                </Button>
              </div>
            </div>
            <div className="space-y-4 rounded-3xl border border-border/60 bg-background/70 p-6 text-sm text-muted-foreground">
              <h2 className="text-xs font-semibold uppercase tracking-[0.4em] text-muted-foreground/80">
                Second edition at a glance
              </h2>
              <p className="text-xs text-muted-foreground/80">
                Each chapter opens with exam mapping and a high-yield one-pager and closes with
                board-style vignettes. Progress is saved in this browser.
              </p>
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl border border-border/60 bg-card/70 p-3">
                  <dt className="text-muted-foreground/70">Chapters ready</dt>
                  <dd className="text-lg font-semibold text-foreground">{chapters.length}</dd>
                </div>
                <div className="rounded-2xl border border-border/60 bg-card/70 p-3">
                  <dt className="text-muted-foreground/70">Estimated study time</dt>
                  <dd className="text-lg font-semibold text-foreground">~{totalMinutes} min</dd>
                </div>
                <div className="rounded-2xl border border-border/60 bg-card/70 p-3">
                  <dt className="text-muted-foreground/70">High-yield focus areas</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {chapters.reduce((sum, chapter) => sum + chapter.focus.length, 0)}
                  </dd>
                </div>
                <div className="rounded-2xl border border-border/60 bg-card/70 p-3">
                  <dt className="text-muted-foreground/70">Exam domain coverage</dt>
                  <dd className="text-lg font-semibold text-foreground">
                    {chapters.reduce((sum, chapter) => sum + chapter.examDomains.length, 0)}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="container space-y-8">
            <div className="space-y-3">
              <h2 className="text-2xl font-semibold tracking-tight">
                Choose your board review path
              </h2>
              <p className="text-sm text-muted-foreground">
                Filter by domain or search for anatomy, procedural, pleural, oncology, and
                practice-management topics. Each module supports collapsible study notes, high-yield
                summaries, and local progress tracking.
              </p>
            </div>
            <BoardReviewCatalog chapters={chapters} />
          </section>

          <section className="container">
            <Card className="border-border/60 bg-card/80">
              <CardContent className="grid gap-6 p-6 text-sm text-muted-foreground md:grid-cols-2">
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-foreground">
                    New in the second edition
                  </h3>
                  <ul className="space-y-1">
                    <li>
                      • All 24 chapters rewritten to exam depth, around the decisions the exam tests
                    </li>
                    <li>
                      • A new chapter 25, Landmark Trials: Rapid Review, for last-minute review of
                      the studies to know
                    </li>
                    <li>
                      • 362 board-style vignettes with explanations, answered inside each chapter
                    </li>
                    <li>
                      • Current guidance: TNM ninth edition, Lung-RADS v2026, BTS 2023 pleural and
                      CHEST 2025 central airway obstruction guidelines
                    </li>
                    <li>• A new two-voice audio companion for each of the 24 rewritten chapters</li>
                  </ul>
                </div>
                <div className="space-y-2">
                  <h3 className="text-base font-semibold text-foreground">
                    How each chapter works
                  </h3>
                  <ul className="space-y-1">
                    <li>• Exam mapping and a high-yield one-pager up front</li>
                    <li>
                      • Collapsible study sections with instant search, tables and decision
                      flowcharts
                    </li>
                    <li>• An interactive question bank with an explanation for every answer</li>
                    <li>• Local progress tracking and estimated reading time</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </section>
        </div>
      }
    </HandoffContent>
  )
}
