import type { QuizQuestion } from '@/components/training/Quiz'

export interface ParsedQuestionBank {
  intro?: string
  questions: QuizQuestion[]
}

/**
 * Parse a board chapter's "Question Bank" section into quiz items.
 *
 * Expected shape, with a blank line between questions:
 *
 *   Optional introductory lines.
 *
 *   Question stem, on one or more lines.
 *   A. First option
 *   B. Second option
 *   Answer: B. Explanation, on one or more lines.
 *
 * Content that does not follow this shape yields no questions, and the section
 * falls back to plain Markdown.
 */
export function parseQuestionBank(content: string): ParsedQuestionBank {
  if (!/Answer:/i.test(content)) {
    return { questions: [] }
  }

  const lines = content.split('\n')
  const questions: QuizQuestion[] = []
  const introLines: string[] = []

  let questionLines: string[] = []
  let options: string[] = []
  let explanationLines: string[] = []
  let answerLetter: string | null = null
  let collectingExplanation = false
  let hasStarted = false
  let introBlockStart = 0

  const flush = () => {
    if (!questionLines.length || !options.length || answerLetter === null) {
      questionLines = []
      options = []
      explanationLines = []
      answerLetter = null
      collectingExplanation = false
      return
    }

    const prompt = questionLines
      .join(' ')
      .replace(/\s+/g, ' ')
      .replace(/^\d+\.\s*/, '')
      .trim()

    const answerIndex = letterToIndex(answerLetter)

    if (answerIndex === -1 || answerIndex >= options.length) {
      questionLines = []
      options = []
      explanationLines = []
      answerLetter = null
      collectingExplanation = false
      return
    }

    const explanation = explanationLines.join(' ').replace(/\s+/g, ' ').trim()

    questions.push({
      prompt,
      options: options.map((option) => option.trim()),
      answerIndex,
      explanation,
    })

    questionLines = []
    options = []
    explanationLines = []
    answerLetter = null
    collectingExplanation = false
  }

  const optionRegex = /^[A-E]\.\s*(.*)$/
  const answerRegex = /^Answer:\s*([A-E])\.?\s*(.*)$/i

  for (let i = 0; i <= lines.length; i++) {
    const line = i === lines.length ? '' : lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      if (collectingExplanation || questionLines.length || options.length) {
        flush()
        hasStarted = true
      } else if (!hasStarted) {
        // A blank line ends the current intro paragraph: nothing before it can be a stem.
        if (introLines.length) {
          introLines.push('')
        }
        introBlockStart = introLines.length
      }
      continue
    }

    const answerMatch = trimmed.match(answerRegex)
    if (answerMatch) {
      answerLetter = answerMatch[1].toUpperCase()
      const rest = answerMatch[2]?.trim() ?? ''
      const cleaned = rest.replace(/^Explanation:\s*/i, '')
      if (cleaned) {
        explanationLines.push(cleaned)
      }
      collectingExplanation = true
      hasStarted = true
      continue
    }

    if (collectingExplanation) {
      // Some chapters run their questions together with no blank line. A line directly followed
      // by option A is the next stem, not more of this explanation.
      const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : ''
      if (/^A\.\s/.test(nextLine) && !optionRegex.test(trimmed)) {
        flush()
        questionLines.push(trimmed)
        continue
      }
      explanationLines.push(trimmed)
      continue
    }

    const optionMatch = trimmed.match(optionRegex)
    if (optionMatch) {
      // The first stem has no earlier question to mark where the bank starts, so its lines were
      // collected as intro. They directly precede this option, with no blank line between: move
      // them back, or the first question is dropped for having no stem.
      if (!hasStarted && !questionLines.length && introLines.length > introBlockStart) {
        questionLines = introLines.splice(introBlockStart).map((entry) => entry.trim())
      }
      options.push(optionMatch[1])
      hasStarted = true
      continue
    }

    if (!hasStarted && !options.length && !answerLetter) {
      introLines.push(line)
    } else {
      questionLines.push(trimmed)
      hasStarted = true
    }
  }

  return {
    intro: introLines.join('\n').trim() || undefined,
    questions,
  }
}

function letterToIndex(letter: string | null): number {
  if (!letter) {
    return -1
  }

  const index = letter.toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0)
  return index >= 0 ? index : -1
}
