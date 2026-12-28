'use client'

import { useStepPolicy } from '@/features/lms/step-policy'

import { BRONCH_MODULE_ID } from '../../content/pathway'

/**
 * The hub's line on how a section works. At the learner's own pace it says any question or
 * activity can be skipped. Where a program requires each step (`@/features/lms/step-policy`) that
 * sentence would be untrue, so the program's own notice stands in its place.
 */
export function BronchHowSectionsWork() {
  const stepPolicy = useStepPolicy(BRONCH_MODULE_ID)
  const wayOn =
    stepPolicy.notice ??
    'You can skip any question or activity, open its explanation, or try it again.'
  return (
    <p className="max-w-3xl leading-7">
      {`Each section teaches first, then asks. ${wayOn} Open the sections in any order. The order here is the order of a procedure.`}
    </p>
  )
}
