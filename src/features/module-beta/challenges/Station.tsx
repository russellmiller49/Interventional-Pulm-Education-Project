import { PRACTICE_CASES } from '@/features/ebus-guided/content/cases'
import { choiceOrder } from '@/features/ebus-guided/content/authoring'
import { locateLessons } from '@/features/ebus-guided/content/locate'
import { lessonHref } from '@/features/ebus-guided/content/curriculum'
import { DecisionImage } from '@/features/ebus-guided/components/DecisionImage'
import { StationFigure } from '@/features/ebus-guided/components/StationFigure'
import styles from '@/features/ebus-guided/components/course.module.css'
import { Exercise, type ExampleProps } from './Exercise'

export default function Station(props: ExampleProps) {
  const { item, index } = props
  const example = PRACTICE_CASES.find((entry) => entry.id === item.examples[index])!
  const question = example.questions[0]
  const station = question.imageStation!
  const choices = choiceOrder(question).map((c) => ({ ...c, label: 'Station ' + c.text }))
  const lesson = locateLessons.find((l) => l.id === item.lessons[index])!
  return (
    <Exercise
      {...props}
      prompt={question.prompt}
      context={example.context}
      choices={choices}
      answer={choices.find((c) => c.correct)!.id}
      images={(shown) => (shown ? 3 : 2)}
      visual={(shown) => (
        <div style={{ minHeight: 0, padding: 0 }} className={styles.moduleShell + ' rounded-xl'}>
          {shown ? (
            <StationFigure station={station} initiallyMarked />
          ) : (
            <DecisionImage station={station} requireImage />
          )}
        </div>
      )}
      explanation={
        <>
          <p>{question.explanation}</p>
          <p>{index ? lesson.paragraphs[0] : lesson.recall}</p>
        </>
      }
      lesson={lessonHref(item.lessons[index])}
    />
  )
}
