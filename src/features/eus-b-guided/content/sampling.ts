import { question } from './authoring'
import { n } from './teachingNumbers'
import type { Lesson } from './types'

/**
 * Chapter 4: sampling, in the order it is done. The left adrenal gland comes first because it is
 * the most advanced category the scope can sample (M1b).
 *
 * Sources: Issa, Clementsen et al. 2023 (the order M1b, M1a, N3, N2, N1, T, to avoid iatrogenic
 * upstaging; one scope and needle only when that order is kept; antithrombotic therapy paused, no
 * sampling with a coagulopathy or impaired platelet function; suction released before the needle
 * is withdrawn); Christiansen et al. 2020 (Doppler, the puncture under real-time view, at least two
 * samples, "adequate" meaning adrenal or malignant cells); the 2026 ERS/ESGE/ESTS guideline (either
 * scope suggested for the gland); the 2023 ESE/ENSAT adrenal guideline (R.6.3.1 and R.6.3.5, before
 * an adrenal biopsy); Moretti et al. 2023 (malignancy after a negative sample).
 */
export const adrenalSampling: Lesson = {
  id: 'adrenal-sampling',
  title: 'Sampling the left adrenal gland',
  minutes: 7,
  objective:
    'Decide when and in what order to sample the left adrenal gland, find it from the liver, and read what its sample can and cannot tell you.',
  steps: [
    {
      kind: 'predict',
      id: 'what-first',
      title: 'One scope, one needle',
      stem: 'Staging a left lower lobe tumor, PET-CT shows enlarged nodes at stations 7 and 4L and an FDG-avid nodule in the left adrenal gland. You will use one EBUS scope and one needle.',
      question: question(
        'what-first',
        'In what order do you sample?',
        [
          'The adrenal gland, then stations 7 and 4L, the tumor last',
          'Sample from the most advanced category down: M1b, then M1a, N3, N2, N1, and the tumor last. A needle that has passed through a less advanced site can carry its cells into the next sample and stage the patient higher than the disease is. One needle serves throughout only if that order is kept.',
        ],
        [
          'Stations 7 and 4L, then the adrenal gland, the tumor last',
          'Both nodes are N2. Sampled first with the same needle, a positive node could carry tumor cells into the adrenal sample and turn N2 disease into apparent M1b.',
        ],
        [
          'The tumor, then stations 7 and 4L, the adrenal gland last',
          'Taking the tumor first puts the cells most likely to be on the needle into every later sample. A positive adrenal or nodal sample gives the diagnosis as well as the stage.',
        ],
      ),
    },
    {
      kind: 'brief',
      id: 'before-the-needle',
      title: 'Before the needle',
      body: [
        'A single metastasis in the left adrenal gland is M1b, so its sample can change treatment. The 2026 ERS/ESGE/ESTS guideline suggests the EBUS scope or a gastrointestinal echoendoscope for it.',
        'The European endocrine guideline sets three conditions before adrenal biopsy: a hormonally inactive lesion, in particular not a pheochromocytoma; imaging not conclusively benign; histology that would change management.',
        'Antithrombotic therapy is paused as for EBUS-TBNA; a coagulopathy or impaired platelet function bars sampling.',
      ],
      view: 'adrenal-view',
      station: 'stop-3',
    },
    {
      kind: 'lab',
      id: 'find-from-the-liver',
      title: 'From the liver to the gland',
      instruction:
        'The left lobe of the liver is in the image. Bring the left adrenal gland into the image, as you would before sampling it.',
      lab: 'adrenal-sample-reach',
    },
    {
      kind: 'debrief',
      id: 'where-the-needle-goes',
      title: 'The gland, and the puncture',
      of: 'find-from-the-liver',
      body: [
        'From the liver, the gland comes in by turning the shaft clockwise past the aorta and advancing slightly. It lies in the near field, behind the gastric wall.',
        'Check the path with Doppler first, for vessels between the gastric wall and the gland. Then, as with EBUS: puncture under real-time view with the tip kept in the gland, stylet out, suction on, the needle moved back and forth inside it, and suction released before it comes out.',
        'In one series of 135 patients, at least two samples were taken from each gland, and a sample counted as adequate only if it held adrenal or tumor cells.',
      ],
    },
    {
      kind: 'check',
      id: 'only-gastric-cells',
      title: 'The report from cytology',
      stem: 'You sampled an enlarged left adrenal gland in a patient with lung adenocarcinoma. Cytology shows blood and gastric epithelium, with no adrenal cells and no tumor cells.',
      question: question(
        'only-gastric-cells',
        'What does this sample tell you about the gland?',
        [
          'Nothing yet: the sample is nondiagnostic',
          'Without adrenal or tumor cells the needle may not have reached the gland. The M category is still open: sample again, or settle it another way, before treatment is chosen.',
        ],
        [
          'No metastasis in the left adrenal gland',
          `The gland may never have been reached, and even a negative sample does not exclude a metastasis: in a 2023 meta-analysis of EUS and EUS-B, malignancy was still found in ${n('adrenal-negative-malignant')} of patients with a negative sample and a reference standard.`,
        ],
        [
          'The sample is adequate: the gastric cells show the needle crossed the wall',
          'Gastric cells show only the needle’s path. Only adrenal or tumor cells show that it reached the gland.',
        ],
        'both',
      ),
    },
  ],
  takeaways: [
    'Sample from the most advanced category down: the left adrenal gland (M1b) before the nodes and the tumor. One needle serves throughout only if that order is kept.',
    'The endocrine guideline recommends excluding a pheochromocytoma, by plasma or urinary metanephrines, before an adrenal biopsy, even when a metastasis is likely.',
    'A sample without adrenal or tumor cells is nondiagnostic, and a negative sample does not exclude a metastasis.',
  ],
  sources: ['issa2023', 'christiansen2020', 'ers2026', 'fassnacht2023', 'moretti2023'],
}
