'use client'

import { useEffect, useId, useRef, useState } from 'react'

import { orderChoices } from '@/features/learning-module/stage/choiceOrder'

import type { BronchLedger, Plausibility } from '../../content/types'
import type { LedgerCommitment } from '../../engine/stageSession'
import styles from './bronch-stage.module.css'
import courseStyles from './course-flow.module.css'
import { OUTCOME_WORDS } from './verdictWords'

/** Milligrams from a concentration in mg/mL and a volume in mL: arithmetic, never a dose check. */
export function ledgerRowMg(concentrationMgPerMl: number, volumeMl: number): number {
  return Math.round(concentrationMgPerMl * volumeMl * 100) / 100
}

const TOLERANCE_MG = 0.5

/**
 * The shared accounting table (drill D19): each measured line is concentration × volume, entered
 * by the learner in milligrams; an unknown line has no number and says why. The question under
 * the table is what the record allows you to state. The keyed answer completes the activity; an
 * unsafe answer is refused with its reasoning and the table stays open; any other answer shows its
 * reasoning and the question stays open (A10, A27). The learner may open the worked arithmetic and
 * the reasoning for every answer without entering anything (`revealed`); that records nothing.
 * Where the host is not offering the worked arithmetic yet (`revealOffered` false: a program
 * requires each step, and the learner has not answered), the prompt does not point to it.
 *
 * The statement is submitted with the course's primary action, "Check this answer" — the words
 * every other check uses — not a control that looked like a caption (fellow walkthrough A12). While
 * it cannot be used, it stays visible, disabled, and says what is missing. Nothing about the
 * arithmetic, the rows or what any answer means changes here.
 */
export function BronchLedgerControl({
  ledger,
  commitment,
  revealed = false,
  revealOffered = true,
  onEntry,
  onTotal,
}: {
  readonly ledger: BronchLedger
  readonly commitment: LedgerCommitment
  readonly revealed?: boolean
  readonly revealOffered?: boolean
  readonly onEntry: (rowId: string, mg: number) => void
  readonly onTotal: (choiceId: string, plausibility: Plausibility) => void
}) {
  const base = useId()
  const [selected, setSelected] = useState<string | null>(null)
  const outcomeRef = useRef<HTMLParagraphElement>(null)
  const [checks, setChecks] = useState(0)
  const measured = ledger.rows.filter((row) => row.kind === 'measured')
  const entered = measured.every((row) => commitment.entries[row.id] !== undefined)
  const held = commitment.heldTotalChoiceId !== null
  const last = commitment.lastTotalChoiceId
    ? ledger.totalChoices.find((choice) => choice.id === commitment.lastTotalChoiceId)
    : undefined
  const lastOutcome = !last
    ? undefined
    : last.plausibility === 'best'
      ? 'held'
      : last.plausibility === 'unsafe'
        ? 'refused'
        : 'other'
  // The keyed answer removes the Check control; keep the learner's place on what it produced.
  useEffect(() => {
    if (checks > 0 && held) outcomeRef.current?.focus()
  }, [checks, held])
  // Why Check is unavailable, said where the learner is looking: the entry prompt above while a
  // line is still empty, a line under the button once only the statement is missing.
  const awaitingChoice = entered && !selected
  return (
    <div className={styles.act} data-bronch-ledger={ledger.id} data-held={held}>
      <p className={styles.verdict}>{ledger.prompt}</p>
      <table className={styles.ledgerTable} aria-label="The accounting table">
        <thead>
          <tr>
            <th scope="col">Given</th>
            <th scope="col">Concentration</th>
            <th scope="col">Volume</th>
            <th scope="col">Milligrams</th>
          </tr>
        </thead>
        <tbody>
          {ledger.rows.map((row) => {
            if (row.kind === 'unknown') {
              return (
                <tr key={row.id} data-ledger-row={row.id} data-ledger-unknown>
                  <th scope="row">
                    {row.label}
                    <small className={styles.figureCaption}> {row.detail}</small>
                  </th>
                  <td colSpan={3}>Not known from the record: {row.reason}</td>
                </tr>
              )
            }
            const entry = commitment.entries[row.id]
            const expected = ledgerRowMg(row.concentrationMgPerMl, row.volumeMl)
            const check =
              entry === undefined
                ? undefined
                : Math.abs(entry - expected) <= TOLERANCE_MG
                  ? 'matches'
                  : 'recheck'
            const inputId = `${base}-${row.id}`
            return (
              <tr key={row.id} data-ledger-row={row.id} data-ledger-check={check}>
                <th scope="row">
                  <label htmlFor={inputId}>
                    {row.label}
                    <small className={styles.figureCaption}> {row.detail}</small>
                  </label>
                </th>
                <td>{row.concentrationMgPerMl} mg/mL</td>
                <td>{row.volumeMl} mL</td>
                <td>
                  <input
                    id={inputId}
                    className={styles.numberInput}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min={0}
                    value={entry ?? ''}
                    disabled={held}
                    onChange={(event) => {
                      const value = Number(event.target.value)
                      if (event.target.value !== '' && Number.isFinite(value))
                        onEntry(row.id, value)
                    }}
                  />
                  {check ? (
                    <small className={styles.figureCaption}>
                      {' '}
                      {check === 'matches'
                        ? 'Matches the arithmetic.'
                        : 'Check the arithmetic: concentration times volume.'}
                    </small>
                  ) : null}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className={styles.boundaryLine} data-ledger-boundary>
        {ledger.boundary}
      </p>
      <fieldset className={styles.choices} disabled={held || !entered} data-ledger-total>
        <legend>{ledger.totalPrompt}</legend>
        {!entered ? (
          <p className={styles.verdict} role="status" id={`${base}-check-reason`}>
            {revealOffered
              ? 'Enter the milligrams for every measured line to answer, or open the worked arithmetic.'
              : 'Enter the milligrams for every measured line to answer.'}
          </p>
        ) : null}
        {orderChoices(ledger.id, ledger.totalChoices).map((choice) => (
          <label
            key={choice.id}
            className={styles.choice}
            data-selected={(commitment.heldTotalChoiceId ?? selected) === choice.id}
          >
            <input
              type="radio"
              name={`bronch-ledger-${ledger.id}`}
              value={choice.id}
              checked={(commitment.heldTotalChoiceId ?? selected) === choice.id}
              onChange={() => setSelected(choice.id)}
            />
            <span>{choice.label}</span>
          </label>
        ))}
        {!held ? (
          <div className={styles.actRow}>
            <button
              type="button"
              className={courseStyles.primary}
              data-ledger-answer
              disabled={!entered || awaitingChoice}
              aria-describedby={!entered || awaitingChoice ? `${base}-check-reason` : undefined}
              onClick={() => {
                const choice = ledger.totalChoices.find((candidate) => candidate.id === selected)
                if (!choice) return
                onTotal(choice.id, choice.plausibility)
                setChecks((count) => count + 1)
              }}
            >
              Check this answer
            </button>
            {awaitingChoice ? (
              <p
                id={`${base}-check-reason`}
                className={styles.boundaryLine}
                data-ledger-check-reason
              >
                Choose a statement, then check it.
              </p>
            ) : null}
          </div>
        ) : null}
      </fieldset>
      <div aria-live="polite">
        {last ? (
          <p
            ref={outcomeRef}
            tabIndex={-1}
            className={styles.verdict}
            data-ledger-outcome={lastOutcome}
            data-tone={lastOutcome}
          >
            <strong>{OUTCOME_WORDS[last.plausibility]}</strong> {last.rationale}
            {lastOutcome === 'other' ? ' Choose another statement and check it if you like.' : ''}
            {lastOutcome === 'refused' ? ' The table stays open.' : ''}
          </p>
        ) : null}
      </div>
      {revealed && !held ? (
        <section className={styles.row} data-ledger-explanation aria-label="The worked arithmetic">
          <p className={styles.kicker}>The worked arithmetic</p>
          <ul>
            {ledger.rows.map((row) =>
              row.kind === 'measured' ? (
                <li key={row.id}>
                  {row.label}: {row.concentrationMgPerMl} mg/mL × {row.volumeMl} mL ={' '}
                  {ledgerRowMg(row.concentrationMgPerMl, row.volumeMl)} mg
                </li>
              ) : (
                <li key={row.id}>
                  {row.label}: not known from the record. {row.reason}
                </li>
              ),
            )}
          </ul>
          <ul>
            {ledger.totalChoices.map((choice) => (
              <li
                key={choice.id}
                data-ledger-explanation-choice={choice.id}
                data-best={choice.plausibility === 'best' ? 'true' : undefined}
                data-unsafe={choice.plausibility === 'unsafe' ? 'true' : undefined}
              >
                <strong>{choice.label}</strong>
                {choice.plausibility === 'best'
                  ? ' What the record allows.'
                  : choice.plausibility === 'unsafe'
                    ? ' Unsafe.'
                    : ''}{' '}
                {choice.rationale}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
