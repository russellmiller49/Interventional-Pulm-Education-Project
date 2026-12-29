'use client'

import { ExternalLink } from 'lucide-react'
import { useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, Segmented } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { cn } from '@/lib/cn'

import { course } from '../content/course'
import { headlines, trials, trialsRead } from '../content/evidence'
import { ControlChart, SideChart } from './EvidenceCharts'

const VIEWS = [
  { id: 'headlines', label: 'Behind the headline' },
  { id: 'control', label: 'Local control' },
  { id: 'side', label: 'Two routes compared' },
  { id: 'trials', label: 'Trials to watch' },
] as const
type ViewId = (typeof VIEWS)[number]['id']

function Headlines() {
  const [open, setOpen] = useState<string[]>([])
  return (
    <div className="mx-auto w-full max-w-3xl space-y-2.5 p-5 text-slate-100">
      <p className="text-base font-semibold">Five lines you will meet on a slide</p>
      <p className="text-sm text-slate-300">Decide what you would ask, then open the line.</p>
      {headlines.map(({ id, claim, ask, behind, source }) => {
        const shown = open.includes(id)
        return (
          <div
            key={id}
            className={cn(
              'rounded-xl border',
              shown ? 'border-cyan-300/60 bg-white/5' : 'border-white/15',
            )}
          >
            <button
              type="button"
              aria-expanded={shown}
              onClick={() => setOpen(shown ? open.filter((item) => item !== id) : [...open, id])}
              className="flex w-full flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl px-4 py-3 text-left hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              <span className="text-lg font-semibold">{claim}</span>
              <span className="text-xs text-slate-400">{source}</span>
            </button>
            {shown && (
              <div className="px-4 pb-3.5 text-sm leading-6">
                <p className="font-semibold text-cyan-200">{ask}</p>
                <p>{behind}</p>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function Trials() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-3 p-5 text-slate-100">
      <p className="text-base font-semibold">Trials that could change practice</p>
      <p className="text-sm text-slate-300">Status on ClinicalTrials.gov, read {trialsRead}.</p>
      <div className="overflow-x-auto rounded-xl border border-white/15">
        <table className="w-full min-w-[34rem] text-left text-sm [&_td]:px-3 [&_td]:py-2.5 [&_th]:px-3 [&_th]:py-2">
          <thead className="bg-white/5 text-slate-300">
            <tr>
              <th scope="col">Question</th>
              <th scope="col">Planned size</th>
              <th scope="col">Status</th>
              <th scope="col">Record</th>
            </tr>
          </thead>
          <tbody>
            {trials.map(({ id, question, size, status }) => (
              <tr key={id} className="border-t border-white/10">
                <td>{question}</td>
                <td className="tabular-nums">{size}</td>
                <td>{status}</td>
                <td>
                  <a
                    href={`https://clinicaltrials.gov/study/${id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 whitespace-nowrap text-cyan-200 underline-offset-2 hover:underline"
                  >
                    {id}
                    <ExternalLink className="h-3.5 w-3.5" aria-label="opens a new tab" />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="rounded-xl bg-white/5 px-3 py-2 text-sm leading-6">
        Small trials in this field tend to stop early. One microwave trial planned 40 patients and
        treated 10. Another stopped at 12 when the sponsor changed course.
      </p>
    </div>
  )
}

export function EvidenceLesson() {
  const [view, setView] = useState<ViewId>('headlines')
  return (
    <LessonFrame
      course={course}
      id="evidence"
      stage={
        <>
          <div className="min-h-0 flex-1 overflow-y-auto bg-[#0b1a2c]">
            {view === 'headlines' && <Headlines />}
            {view === 'control' && <ControlChart />}
            {view === 'side' && <SideChart />}
            {view === 'trials' && <Trials />}
          </div>
          <ControlBar>
            <Segmented label="Show" value={view} options={[...VIEWS]} onChange={setView} />
          </ControlBar>
        </>
      }
    >
      <p>
        <strong>Where it stands:</strong> a treatment for trials and registries, or for the patient
        who can have neither surgery nor radiation. No randomized trial against stereotactic
        radiation has been completed.
      </p>
      <h2>Ask of every paper</h2>
      <ol>
        <li>What counted as success, and at what time?</li>
        <li>What margin was aimed for, how was it measured, and who read the scans?</li>
        <li>Is the count per tumor, per session or per patient?</li>
        <li>
          Were all grade 3 events and deaths to 90 days reported, or only those tied to the device?
        </li>
        <li>Was there tissue proof of cancer before, and of cell death after?</li>
        <li>Who chose the treatment, and who paid?</li>
      </ol>
      <h2>Cleared is not approved</h2>
      <p>
        In the United States the clearances name <strong>ablation of soft tissue</strong>, not lung
        cancer. Say so in the consent, and record why this patient gets it.
      </p>
      <h2>Before your center starts</h2>
      <ul>
        <li>A tumor board that includes thoracic surgery, radiation oncology and radiology.</li>
        <li>
          A robotic or navigation program with cone-beam CT that already proves tool in lesion.
        </li>
        <li>
          Blockers, embolization and thoracic surgery in the building, and a plan for the patient
          who calls on day 9.
        </li>
        <li>A radiologist who knows the scans, and a registry that counts every patient.</li>
      </ul>
      <Check
        prompt="A fit 62-year-old with a 17 mm stage IA adenocarcinoma asks for bronchoscopic ablation because it “works as well as surgery.” What do you say?"
        options={[
          {
            text: 'It does, for tumors under 2 cm',
            why: 'No trial has compared them. The series that exist follow patients for about a year.',
          },
          {
            text: 'Surgery is the standard; ablation belongs in a trial',
            why: 'A fit patient has treatments with long follow-up. Offer a trial if one is open, and say what is not known.',
          },
          {
            text: 'Radiation has failed, so it is this or nothing',
            why: 'Stereotactic radiation controlled 97.6% of primary tumors at 3 years in patients who could not have surgery.',
          },
          {
            text: 'It is approved by the FDA for early lung cancer',
            why: 'The devices are cleared for soft tissue. That is not an approval for cancer.',
          },
        ]}
        answer={1}
      />
    </LessonFrame>
  )
}
