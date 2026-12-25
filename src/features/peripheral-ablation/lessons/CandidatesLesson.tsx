'use client'

import { Check as CheckIcon, X } from 'lucide-react'
import { useEffect, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { cn } from '@/lib/cn'

import { course } from '../content/course'
import { type Path, paths, referrals } from '../content/referrals'
import { AblationStage } from '../scene/AblationStage'
import { StageNotes } from './Reading'
import { useAblation } from './useAblation'

export function CandidatesLesson() {
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState<Record<string, Path>>({})
  const patient = referrals[index]
  const choice = chosen[patient.id]
  const right = choice === patient.path
  const plan = useAblation({
    site: patient.site,
    lesion: { radius: patient.radius, subsolid: patient.subsolid },
    shots: [],
  })
  useEffect(() => plan.store.patch({ halo: 0 }), [plan.store])
  const sorted = Object.keys(chosen).length

  return (
    <LessonFrame
      course={course}
      id="candidates"
      tall
      stage={
        <>
          <AblationStage
            {...plan}
            look="open"
            scanOptions={{ grain: 0.3 }}
            label={`Open block of lung with the tumor of referral ${index + 1}`}
          >
            <StageNotes>
              <section
                aria-live="polite"
                className="rounded-xl bg-slate-950/80 px-3.5 py-3 text-sm leading-5 text-slate-100"
              >
                <h2 className="font-semibold text-cyan-200">{patient.title}</h2>
                <dl className="mt-1.5 space-y-1">
                  {patient.facts.map(([label, value]) => (
                    <div key={label} className="flex gap-2">
                      <dt className="w-24 shrink-0 text-slate-300">{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </StageNotes>
          </AblationStage>
          <ControlBar className="space-y-3">
            {choice && (
              <p aria-live="polite" className="flex gap-2 text-sm leading-6">
                {right ? (
                  <CheckIcon className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" aria-hidden />
                ) : (
                  <X className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" aria-hidden />
                )}
                <span>
                  <strong>
                    {right ? 'Yes. ' : `${paths.find(({ id }) => id === patient.path)!.label}. `}
                  </strong>
                  {patient.why}
                </span>
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <div role="group" aria-label="Decision" className="flex flex-wrap gap-1.5">
                {paths.map(({ id, label }) => (
                  <StageButton
                    key={id}
                    pressed={choice === id}
                    onClick={() => setChosen({ ...chosen, [patient.id]: id })}
                  >
                    {label}
                  </StageButton>
                ))}
              </div>
              <div role="group" aria-label="Referral" className="ml-auto flex gap-1.5">
                {referrals.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Referral ${i + 1}`}
                    aria-pressed={i === index}
                    onClick={() => setIndex(i)}
                    className={cn(
                      'h-9 w-9 rounded-lg border text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                      i === index
                        ? 'border-cyan-300 bg-cyan-300/20 text-white'
                        : chosen[item.id]
                          ? 'border-emerald-400/60 text-emerald-200 hover:bg-white/10'
                          : 'border-white/25 text-slate-200 hover:bg-white/10',
                    )}
                  >
                    {item.tab}
                  </button>
                ))}
              </div>
            </div>
          </ControlBar>
        </>
      }
    >
      <p>
        Six referrals. Decide each one before you read on.{' '}
        <span aria-live="polite">{sorted} of 6 decided.</span>
      </p>
      <h2>Five things to settle first</h2>
      <ol>
        <li>
          <strong>Is it cancer?</strong> Tissue first. Ask for the adenocarcinoma pattern: a
          micropapillary or solid part meant 66% recurrence at 3 years after percutaneous thermal
          ablation, against 18% without.
        </li>
        <li>
          <strong>Is it only there?</strong> PET, and EBUS when nodes are in question.
        </li>
        <li>
          <strong>Can they have surgery or radiation?</strong> If yes, one of these comes first.
        </li>
        <li>
          <strong>Is the target 3 cm or less?</strong> Best at 2 cm or less.
        </li>
        <li>
          <strong>Can they have general anesthesia?</strong> GOLD 4 disease, large bullae and severe
          emphysema weigh against it.
        </li>
      </ol>
      <h2>Interstitial lung disease</h2>
      <p>
        It does not rule out radiation. In fibrotic disease stereotactic radiation controlled 92% of
        tumors at 2 years, but 7.7% of patients died of its toxicity. Ablation has been tried
        percutaneously in small numbers. No bronchoscopic series exists.
      </p>
      <h2>Blood thinners</h2>
      <p>
        Practice differs. One bronchoscopic microwave protocol stopped warfarin 3 to 5 days before
        (or until INR was under 1.5), direct oral anticoagulants at least 3 days, and{' '}
        <strong>aspirin and other antiplatelets at least 5 days</strong>, with restart after 48 to
        72 hours. A cryotherapy trial allowed aspirin. No study sets the restart time: in an early
        microwave trial, the patient who died on day 15 had restarted two antiplatelets on day 3.
        Weigh a stent or a recent stroke with the cardiologist.
      </p>
      <h2>Pacemaker or defibrillator</h2>
      <p>
        Radiofrequency sends current through the body. Pulsed field needs a cardiac monitor and a
        return electrode. Microwave is often listed as usable, yet two lung studies excluded these
        patients. Call the device clinic before you choose.
      </p>
      <h2>Consent</h2>
      <p>
        Say that the devices are <strong>cleared to ablate soft tissue</strong>. That is not
        approval to treat lung cancer. Name the alternatives with their better evidence.
      </p>
      <Check
        prompt="Which detail in a biopsy report best predicts recurrence after thermal ablation of an adenocarcinoma?"
        options={[
          {
            text: 'A lepidic pattern in most of the sample',
            why: 'Lepidic growth goes with a lower risk.',
          },
          {
            text: 'Strong staining for TTF-1',
            why: 'It supports a lung primary. It was not linked to recurrence after ablation.',
          },
          {
            text: 'A micropapillary or solid component',
            why: 'Recurrence at 3 years was 66% with either pattern and 18% without, in a percutaneous series. It argues for a wider margin, or for another treatment.',
          },
          {
            text: 'Extracellular mucin',
            why: 'It was not studied in this series, so it cannot guide the choice.',
          },
        ]}
        answer={2}
      />
    </LessonFrame>
  )
}
