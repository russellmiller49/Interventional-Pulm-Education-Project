import { WaveformAtlasFigure } from '@/features/icu-hemodynamics/components/WaveformAtlasFigure'
import {
  recognitionPracticeExampleById,
  recognitionReadings,
} from '@/features/icu-hemodynamics/content/recognitionPractice'
import styles from '@/features/icu-hemodynamics/components/icu-hemodynamics.module.css'
import { Exercise, type ExampleProps } from './Exercise'

export default function Tracing(props: ExampleProps) {
  const { item, index } = props
  const example = recognitionPracticeExampleById.get(item.examples[index])!
  const { entry } = example
  return (
    <Exercise
      {...props}
      prompt="Which pressure tracing does this simulation show?"
      choices={recognitionReadings}
      answer={example.reading}
      visual={(shown) => (
        <div className={styles.labShell} style={{ padding: 0 }}>
          <WaveformAtlasFigure
            entry={{
              ...entry,
              label: shown ? entry.label : 'Unidentified tracing',
              normalRange: null,
              insertionDepth: null,
            }}
            annotated={shown}
            ecgLandmarks
            readable
            showLegend={false}
            figureDescription={(shown ? entry.label + '. ' : '') + example.unlabelledDescription}
          />
        </div>
      )}
      explanation={<p>{example.contrast}</p>}
      lesson={'/icu-hemodynamics/learn?activity=' + item.lessons[index]}
    />
  )
}
