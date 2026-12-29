'use client'

import { useEffect, useMemo, useState } from 'react'
import { MagnifyingGlassIcon, RowsIcon } from '@radix-ui/react-icons'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/cn'
import type { BoardReviewSection } from '@/lib/board-review-loader'
import { Quiz } from '@/components/training/Quiz'
import { parseQuestionBank } from '@/lib/board-question-bank'

import { MarkdownContent } from './MarkdownContent'
import { HandoffContent } from '@/i18n/handoff'
import { useHandoffTranslator } from '@/i18n/handoff-client'

interface BoardReviewSectionsProps {
  sections: BoardReviewSection[]
}

export function BoardReviewSections({ sections }: BoardReviewSectionsProps) {
  const [query, setQuery] = useState('')
  const [openSections, setOpenSections] = useState<string[]>([])
  const translate = useHandoffTranslator()

  const filteredSections = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    if (!normalizedQuery) {
      return sections
    }

    return sections.filter((section) => {
      const haystack =
        `${section.title} ${section.content} ${translate(section.title)} ${translate(section.content)}`.toLowerCase()
      return haystack.includes(normalizedQuery)
    })
  }, [query, sections, translate])

  useEffect(() => {
    setOpenSections(filteredSections.slice(0, 3).map((section) => section.id))
  }, [filteredSections])

  const allExpanded = filteredSections.length > 0 && openSections.length === filteredSections.length

  return (
    <HandoffContent>
      {
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-3xl border border-border/70 bg-muted/30 p-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-foreground">Interactive chapter</p>
              <p className="text-xs text-muted-foreground">
                Expand sections to review focused notes. Search filters headings and body copy in
                real time.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row md:items-center">
              <Input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search within this chapter"
                leadingIcon={<MagnifyingGlassIcon className="h-4 w-4" aria-hidden />}
                className="text-sm"
                aria-label="Search within this chapter"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn(
                  'gap-2 whitespace-nowrap',
                  allExpanded && 'bg-primary/10 text-primary',
                )}
                onClick={() =>
                  setOpenSections(allExpanded ? [] : filteredSections.map((section) => section.id))
                }
              >
                <RowsIcon className="h-4 w-4" aria-hidden />
                {allExpanded ? 'Collapse all' : 'Expand all'}
              </Button>
            </div>
          </div>

          {filteredSections.length ? (
            <Accordion
              type="multiple"
              value={openSections}
              onValueChange={(values) => setOpenSections(values as string[])}
              className="space-y-3"
            >
              {filteredSections.map((section) => {
                const quizData = parseQuestionBank(section.content)
                const showQuiz =
                  quizData.questions.length > 0 && /question bank/i.test(section.title ?? '')

                return (
                  <AccordionItem
                    key={section.id}
                    value={section.id}
                    className="overflow-hidden rounded-3xl border border-border/70 bg-card/70"
                  >
                    <AccordionTrigger className="px-5 py-4 text-left text-sm font-semibold uppercase tracking-[0.3em] text-muted-foreground hover:no-underline">
                      {section.title}
                    </AccordionTrigger>
                    <AccordionContent className="border-t border-border/60 bg-background/80 px-5 py-5">
                      {showQuiz ? (
                        <div className="space-y-6">
                          {quizData.intro ? <MarkdownContent content={quizData.intro} /> : null}
                          <Quiz title={section.title} questions={quizData.questions} />
                        </div>
                      ) : (
                        <MarkdownContent content={section.content} />
                      )}
                    </AccordionContent>
                  </AccordionItem>
                )
              })}
            </Accordion>
          ) : (
            <div className="rounded-3xl border border-dashed border-border/70 bg-card/60 p-10 text-center text-sm text-muted-foreground">
              No sections matched that query. Try a different term.
            </div>
          )}
        </div>
      }
    </HandoffContent>
  )
}
