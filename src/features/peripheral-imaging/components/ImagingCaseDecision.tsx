'use client'

import { useId, useState, type ReactNode } from 'react'
import { ArrowRight, RotateCcw } from 'lucide-react'

import type { ClinicalLearningItem } from '@/features/learning-module/activity'
import { AnswerVerdict } from '@/features/learning-module/components/AnswerVerdict'
import { orderChoices } from '@/features/learning-module/stage/choiceOrder'
import stageStyles from '@/features/learning-module/stage/lesson-stage.module.css'
import shellStyles from '@/features/learning-module/stage/lesson-shell.module.css'
import { useStepPolicy } from '@/features/lms/step-policy'
import { Link } from '@/i18n/navigation'

import {
  PERIPHERAL_IMAGING_MODULE_ID,
  imagingLesson,
  type ImagingSectionId,
} from '../content/pathway'
import { imagingSectionLinkTarget } from '../content/pathwayResolver'
import { ImagingExplanation } from './ImagingExplanation'

/**
 * One case decision, self-paced: check an answer, show the explanation without answering, try
 * again, or leave — none of these waits on another, and none of them is saved.
 *
 * The checked answer lives in this component's state, for the feedback it drives, and nowhere else:
 * no first attempt, no correctness, no record that the explanation was opened (PI-01). The section
 * that teaches the mechanism is linked above the choices, because a chapter title is how a learner
 * finds the teaching, not an answer to protect.
 *
 * A case with a figure (Prompt 04, OD4-04) renders it above everything else through
 * `renderEvidence`. The figure is told only whether the case is revealed — the explanation open or
 * an answer checked — so that readouts stating the answer wait for that moment; it is never handed
 * the selection, and trying again hides those readouts again.
 *
 * Where a program requires each step (`@/features/lms/step-policy`) the explanation, which names
 * the best-supported option, is not offered ahead of the learner's own answer; the feedback after
 * an answer, right or not, carries it. The cases stay open in any order.
 */
export function ImagingCaseDecision({
  item,
  choiceGroup,
  conceptSectionId,
  renderEvidence,
}: {
  readonly item: ClinicalLearningItem
  readonly choiceGroup: string
  readonly conceptSectionId: ImagingSectionId
  readonly renderEvidence?: (revealed: boolean) => ReactNode
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const [checked, setChecked] = useState<string | null>(null)
  const [explanationShown, setExplanationOpen] = useState(false)
  const stepPolicy = useStepPolicy(PERIPHERAL_IMAGING_MODULE_ID)
  const explanationOpen = explanationShown && stepPolicy.allowSkip
  const explanationId = useId()
  const lesson = imagingLesson(conceptSectionId)
  const revealed = checked !== null || explanationOpen

  return (
    <div className="grid gap-4" data-case-decision>
      {renderEvidence ? renderEvidence(revealed) : null}
      <p className="text-sm text-muted-foreground" data-case-pairing>
        Review the concept:{' '}
        <Link
          className="font-semibold text-primary"
          href={imagingSectionLinkTarget(conceptSectionId)}
        >
          {lesson.title}
        </Link>
      </p>

      {checked ? (
        <div className="grid gap-4" data-case-verdict>
          <AnswerVerdict
            item={item}
            choiceId={checked}
            outcome="stated"
            timing="immediate-after-commit"
            theme="dark"
            explanationHeading="The takeaway"
          />
          <div>
            <button
              type="button"
              className={shellStyles.nowSecondary}
              data-answer-again
              onClick={() => {
                setChecked(null)
                setSelected(null)
                setExplanationOpen(false)
              }}
            >
              <RotateCcw aria-hidden="true" /> Try again
            </button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4">
          <fieldset className={stageStyles.choiceList} data-prediction-choices>
            <legend>{item.stem}</legend>
            {orderChoices(item.id, item.choices).map((choice) => (
              <label
                key={choice.id}
                className={stageStyles.choice}
                data-selected={selected === choice.id}
              >
                <input
                  type="radio"
                  name={choiceGroup}
                  value={choice.id}
                  checked={selected === choice.id}
                  onChange={() => setSelected(choice.id)}
                />
                <span>{choice.label}</span>
              </label>
            ))}
          </fieldset>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className={shellStyles.nowPrimary}
              data-now-primary
              disabled={!selected}
              onClick={() => {
                if (selected) setChecked(selected)
              }}
            >
              Check my answer <ArrowRight aria-hidden="true" />
            </button>
            {stepPolicy.allowSkip ? (
              <button
                type="button"
                className={shellStyles.nowSecondary}
                data-show-explanation
                aria-expanded={explanationOpen}
                aria-controls={explanationOpen ? explanationId : undefined}
                onClick={() => setExplanationOpen((open) => !open)}
              >
                {explanationOpen ? 'Hide the explanation' : 'Show the explanation'}
              </button>
            ) : null}
          </div>
          {explanationOpen ? (
            <ImagingExplanation
              id={explanationId}
              item={item}
              note="Shown without an answer. You can still choose an option and check it."
            />
          ) : null}
        </div>
      )}
    </div>
  )
}
