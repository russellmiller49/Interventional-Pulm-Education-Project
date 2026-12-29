'use client'

import { useMemo, useState } from 'react'
import {
  AIRWAY_LABELS,
  type AirwayLabel,
} from '@/features/bronchoscopy-foundations/components/scope/types'
import {
  airwayDisplayName,
  labelAncestry,
} from '@/features/bronchoscopy-foundations/content/airwayTree'
import type { ScopeCase } from '@/features/bronchoscopy-foundations/engine/scope/scopeCase'
import sim from '../../kit/sim.module.css'
import { drawTree, nameSpots, treeViews, type TreeViewId } from './logic'
import styles from './where-am-i.module.css'

/** Finger-sized strokes over the thin branches, in millimeters of the drawing. */
const HIT_WIDTH_MM = 7

/**
 * The module's airway tree with no names on it. The learner clicks the airway, or moves through
 * the airways with the arrow keys: one native radio group sits behind the drawing. Once the
 * challenge is over, the way to the start is lit and named and the tip is shown.
 */
export function AirwayTree({
  scopeCase,
  mark,
  onMark,
  answer,
}: {
  scopeCase: ScopeCase
  mark: AirwayLabel | null
  onMark: (label: AirwayLabel) => void
  answer?: {
    readonly start: AirwayLabel
    readonly tipLps: readonly [number, number, number] | null
    readonly view: TreeViewId
  }
}) {
  const [picked, setPicked] = useState<TreeViewId | null>(null)
  const [chosen, setChosen] = useState<AirwayLabel | null>(null)
  const view = picked ?? answer?.view ?? 'front'
  const tree = useMemo(() => drawTree(view, scopeCase), [view, scopeCase])
  const way = answer ? labelAncestry(answer.start) : []
  const labels = AIRWAY_LABELS.filter((label) => label !== 'TR' && tree.anchors[label])
  const markAt = mark ? tree.anchors[mark] : undefined
  const tip = answer?.tipLps ? tree.project(answer.tipLps) : null
  return (
    <fieldset className={sim.group} data-airway-tree={view}>
      <legend>{answer ? 'Where you started' : 'Where did you start?'}</legend>
      <div className={styles.views} role="group" aria-label="Turn the tree">
        {treeViews.map((item) => (
          <button
            key={item.id}
            type="button"
            className={sim.button}
            aria-pressed={item.id === view}
            onClick={() => setPicked(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className={styles.tree}>
        {answer ? null : (
          <div role="radiogroup" aria-label="The airways on the tree" className="sr-only">
            {labels.map((label) => (
              <input
                key={label}
                type="radio"
                name="where-am-i-tree"
                aria-label={airwayDisplayName(label)}
                data-tree-airway={label}
                checked={chosen === label}
                onChange={() => setChosen(label)}
              />
            ))}
          </div>
        )}
        <svg viewBox={tree.viewBox} aria-hidden="true" focusable="false">
          {tree.branches.map((branch) => (
            <path
              key={branch.edgeId}
              className={styles.branch}
              d={branch.d}
              strokeWidth={branch.widthMm}
              data-on={
                answer
                  ? way.includes(branch.label)
                    ? 'way'
                    : undefined
                  : chosen === branch.label
                    ? 'chosen'
                    : undefined
              }
            />
          ))}
          {markAt && !answer ? (
            <circle className={styles.mark} cx={markAt[0]} cy={markAt[1]} r={6} data-tree-mark />
          ) : null}
          {answer
            ? nameSpots(
                way.filter((label) => label !== 'TR'),
                tree.anchors,
              ).map(({ label, at }) => (
                <text key={label} className={styles.name} x={at[0]} y={at[1]}>
                  {label}
                </text>
              ))
            : tree.branches
                .filter((branch) => branch.label !== 'TR')
                .map((branch) => (
                  <path
                    key={branch.edgeId}
                    className={styles.hit}
                    d={branch.d}
                    strokeWidth={Math.max(HIT_WIDTH_MM, branch.widthMm)}
                    data-tree-branch={branch.label}
                    onClick={() => setChosen(branch.label)}
                  />
                ))}
          {tip ? <circle className={styles.tip} cx={tip[0]} cy={tip[1]} r={3} /> : null}
        </svg>
      </div>
      <p className={sim.note}>
        {treeViews.find((item) => item.id === view)?.caption}
        {answer ? ' The way in is green. The yellow dot is the tip.' : ''}
      </p>
      {answer ? null : (
        <button
          type="button"
          className={sim.button}
          disabled={chosen === null}
          onClick={() => {
            if (chosen) onMark(chosen)
          }}
        >
          {mark ? 'Move my mark here' : 'Mark this airway'}
        </button>
      )}
    </fieldset>
  )
}
