import { BronchFindControl } from '@/features/bronchoscopy-foundations/components/stage/BronchFindControl'
import {
  IMAGE_BANK_ROWS,
  imageBankSet,
} from '@/features/bronchoscopy-foundations/content/imageBank'
import { Exercise, type ExampleProps } from './Exercise'

export default function Opening(props: ExampleProps) {
  const { item, index } = props
  const row = IMAGE_BANK_ROWS.find((entry) => entry.id === item.examples[index])!
  const find = { ...imageBankSet(1)!, id: row.id, prompt: '', rows: [row] }
  return (
    <Exercise
      {...props}
      prompt={index ? 'Find it again in the rotated view.' : 'Find the named opening.'}
      images={() => 1}
      visual={(revealed, choose, choice) => (
        <div className="[--ink:#102d3d] [--line:#d2dce0] [--muted:#465660] [&_[data-find-position]]:hidden">
          <BronchFindControl
            find={find}
            letterKey
            answers={choice ? { [row.id]: choice } : {}}
            revealed={revealed}
            onAnswer={(_, id) => choose(id)}
          />
        </div>
      )}
      lesson={'/bronchoscopy-foundations/learn?section=' + item.lessons[index]}
    />
  )
}
