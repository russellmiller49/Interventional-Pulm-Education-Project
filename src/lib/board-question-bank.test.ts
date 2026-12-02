import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { parseQuestionBank } from './board-question-bank'

const SPACED_BANK = `Two vignettes. Commit before opening the explanation.

A first stem that asks for the next step?
A. First option
B. Second option
C. Third option
Answer: B. Second option, because of the mechanism.

A second stem,
continued on a second line?
A. Alpha
B. Beta
Answer: A. Alpha.
It continues on a second line.`

const RUN_TOGETHER_BANK = `A first stem?
A. One
B. Two
Answer: A. The first explanation.
A second stem?
A. Three
B. Four
Answer: B. The second explanation.`

describe('parseQuestionBank', () => {
  it('keeps the first question and leaves the introduction as the introduction', () => {
    const parsed = parseQuestionBank(SPACED_BANK)

    expect(parsed.intro).toBe('Two vignettes. Commit before opening the explanation.')
    expect(parsed.questions).toHaveLength(2)
    expect(parsed.questions[0]).toEqual({
      prompt: 'A first stem that asks for the next step?',
      options: ['First option', 'Second option', 'Third option'],
      answerIndex: 1,
      explanation: 'Second option, because of the mechanism.',
    })
  })

  it('joins a stem and an explanation that run over several lines', () => {
    const [, second] = parseQuestionBank(SPACED_BANK).questions

    expect(second.prompt).toBe('A second stem, continued on a second line?')
    expect(second.answerIndex).toBe(0)
    expect(second.explanation).toBe('Alpha. It continues on a second line.')
  })

  it('keeps the first question when the bank has no introduction', () => {
    const withoutIntro = SPACED_BANK.split('\n').slice(2).join('\n')

    expect(parseQuestionBank(withoutIntro).questions).toHaveLength(2)
  })

  it('separates questions that run together with no blank line', () => {
    const parsed = parseQuestionBank(RUN_TOGETHER_BANK)

    expect(parsed.questions.map((question) => question.prompt)).toEqual([
      'A first stem?',
      'A second stem?',
    ])
    expect(parsed.questions.map((question) => question.answerIndex)).toEqual([0, 1])
    expect(parsed.questions[0].explanation).toBe('The first explanation.')
  })

  it('returns no questions for a bank written one question to a line', () => {
    const oneLine =
      'Which is correct? A. One B. Two C. Three Answer: B. Because.\nWhich next? A. One B. Two Answer: A. Because.'

    expect(parseQuestionBank(oneLine).questions).toEqual([])
  })

  it('drops a question whose answer letter has no option', () => {
    const bank = 'A stem?\nA. One\nB. Two\nAnswer: D. There is no fourth option.'

    expect(parseQuestionBank(bank).questions).toEqual([])
  })
})

describe.each([
  ['rigid-bronchoscopy-indications-technique.mdx', 16],
  ['anesthesia-for-ip.mdx', 14],
  ['bronchoscopy-in-high-risk-patients-and-complications-in-bronchoscopy.mdx', 14],
  ['peripheral-biopsy-techniques-conventional-sampling-and-transbronchial-cryobiopsy.mdx', 14],
  ['lung-cancer-staging-and-linear-ebus.mdx', 15],
  ['lung-cancer-screening.mdx', 15],
  ['pleural-effusions-and-pleural-interventions.mdx', 15],
  ['pleural-infections.mdx', 14],
  ['pneumothorax-prolonged-air-leaks-and-bronchopleural-fistula.mdx', 14],
  ['indwelling-pleural-catheters-and-pleurodesis.mdx', 14],
  ['percutaneous-tracheostomy-and-cricothyroidotomy.mdx', 14],
  ['coding-and-billing.mdx', 14],
  ['airway-stents.mdx', 15],
  ['non-malignant-cao.mdx', 14],
  ['treatment-options-for-early-stage-lung-cancer.mdx', 15],
  [
    'advanced-peripheral-bronchoscopy-radial-probe-electromagnetic-navigation-and-robotic-bronchoscopy.mdx',
    15,
  ],
  ['bronchoscopic-and-surgical-treatment-for-copd-and-chronic-bronchitis.mdx', 15],
  ['diagnostic-approach-to-pulmonary-nodules.mdx', 14],
  ['management-of-malignant-central-airway-obstruction.mdx', 15],
  ['mechanical-debridement-and-balloon-dilitation.mdx', 14],
  ['pathology-histology-cytology-rose-and-molecular-markers.mdx', 15],
  ['real-time-peripheral-imaging-techniques.mdx', 15],
  ['thermal-ablatitive-therapies.mdx', 15],
  ['delayed-ablative-therapies.mdx', 15],
  ['landmark-trials-rapid-review.mdx', 12],
])('question bank in %s', (fileName, expectedCount) => {
  const chapter = readFileSync(join(process.cwd(), 'content/modules/board', fileName), 'utf8')
  const start = chapter.indexOf('Question Bank: Clinical Vignettes')
  const end = chapter.indexOf('Controversies, Variability, and Evolving Evidence')
  const { questions } = parseQuestionBank(
    chapter.slice(start + 'Question Bank: Clinical Vignettes'.length, end).trim(),
  )

  it('parses every vignette into a question with a keyed option and an explanation', () => {
    expect(start).toBeGreaterThan(-1)
    expect(end).toBeGreaterThan(start)
    expect(questions).toHaveLength(expectedCount)

    for (const question of questions) {
      expect(question.options.length).toBeGreaterThanOrEqual(4)
      expect(new Set(question.options).size).toBe(question.options.length)
      expect(question.explanation.length).toBeGreaterThan(0)
    }
  })

  it('does not key one answer position or the longest option throughout', () => {
    const firstOptionKeyed = questions.filter((question) => question.answerIndex === 0).length
    const longestOptionKeyed = questions.filter((question) => {
      const keyLength = question.options[question.answerIndex].length
      return question.options.every(
        (option, index) => index === question.answerIndex || option.length < keyLength,
      )
    }).length

    expect(firstOptionKeyed).toBeLessThanOrEqual(questions.length / 3)
    expect(longestOptionKeyed).toBeLessThanOrEqual(questions.length / 3)
  })
})
