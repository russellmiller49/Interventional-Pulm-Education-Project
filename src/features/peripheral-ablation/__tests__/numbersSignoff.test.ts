import { ABLATION_NUMBERS } from '../content/teachingNumbers'

/**
 * The owner's sign-off of 2026-12-25.
 *
 * Russell Miller signed each of these numbers on its own on the sign-off worksheet, against the value
 * shown here. A changed value is not covered by that signature: it needs a new decision and its date.
 */
const SIGNED_ON_2026_12_25: Record<string, string> = {
  margin: '5 mm on every side, ideally 10 mm',
  'margin-odds': 'odds ratio 0.06',
  'margin-missed': '67.7%',
  'margin-colorectal': '2 mm or more',
  'margin-grades':
    'A0: 5 mm or more all around. A1: covered, under 5 mm somewhere. A2: tumor uncovered',
  'size-ceiling': '3 cm; best at 2 cm or less',
  'size-result': '93.3% under 2 cm, 86.3% from 2 to 3 cm',
  'vessel-rule': 'over 3 mm, within 5 mm of the tumor',
  'vessel-in-zone': '40%',
  'major-vessel': 'heat 1 cm; two microwave protocols took tumors as close as about 5 mm',
  'pleura-entry': 'more than 5 mm; at least 1 cm in two others',
  'airway-leading-in': '46.7% and 50%',
  'histology-recurrence': '66%, against 18% without',
  'sbrt-control': '97.6% at 3 years',
  'sbrt-ild': '92% control at 2 years; 7.7% died of toxicity',
  z4033: '68.9% at 1 year, 59.8% at 2 years',
  thinners:
    'warfarin 3 to 5 days or INR under 1.5; direct oral anticoagulants at least 3 days; aspirin and other antiplatelets at least 5 days',
  'lethal-heat': '60 °C and above',
  char: 'over 100 °C',
  'rfa-frequency': 'about 400 kHz',
  'rfa-setting': '20 W for 10 minutes, 60 to 90 °C',
  'rfa-impedance': '100 to 350 Ω',
  'rfa-vessel-time': '23.5 against 18.0 minutes, for the same zone',
  'rfa-success': '99.4% success on the day, 93.8% complete at 6 months, 90.5% at 12 months',
  'rfa-harm':
    'infection 11.1%, hemoptysis 6.3%, pneumothorax 4.0%, one death from procedure-related hemoptysis',
  'rfa-guidance': '97.2 against 55.4%',
  'mwa-frequency': '915 and 2,450 MHz',
  'mwa-table': '42 × 35 mm at 100 W for 10 minutes',
  'mwa-measured': '21% less on average; smaller in 16, as expected in 9, larger in 5',
  'mwa-contraction': '0 to 43%',
  'artery-open': '3 mm and more',
  'vessel-progression': 'p = 0.006',
  'flow-blocked': 'about 4 times larger (3.4 and 13.8 cm³)',
  'cryo-temperatures': 'about −80 °C with carbon dioxide, −150 °C with nitrogen',
  'cryo-lethal': '−20 °C injures; −40 °C is the safer target',
  'cryo-ice-edge': 'about 5 mm',
  'cryo-zone': '23 to 31 mm long on the same day',
  'cryo-control': '86.7% at a median of 110 days',
  'pef-activation': '100 packets timed to the heartbeat, near 3,000 V, about 5 minutes',
  'pef-zone': '14 × 11 mm',
  'pef-zone-pigs': '8.2 mm on the short axis at 4 days',
  'pef-six-months': '4 of 12 partial response, 8 of 12 stable',
  'pef-growth': '4 of 7 tumors by a median follow-up of 9.7 months',
  'pef-survival': '74.3 against 33%',
  'pef-antibodies': '3 of 9 patients',
  'pef-follicles': '47% after pulsed field, 24% after biopsy alone',
  'pef-before-surgery': '3 of 4 resected',
  'vapor-pdl1': 'from 0% to 20, 30 and 50% in 3 of 5 patients',
  divergence: 'median 12 mm; average 15 mm in another series',
  atelectasis: '89% of patients at a median of 33 minutes',
  vespa: '28.9%, against 84.2%',
  'peep-lower-lobe': '15 to 20 cm H₂O',
  hold: '5 to 7 seconds into the breath-hold',
  channel: '2.0 mm or more; applicators are 1.8 to 1.9 mm',
  wait: '10 minutes',
  'late-halo': '30 hours',
  'ground-glass-excess': 'about 4 mm',
  spins: 'median 7; mean 11',
  'procedure-time': 'median 123 minutes',
  'stop-time': '60 minutes',
  'nav-events': '70% any, 13.3% grade 3, 3.3% related to the device',
  'nav-margin': '10% of tumors',
  'routes-control': '95.0 and 95.5%',
  'routes-pain': '10.0 against 66.7%',
  'routes-pneumothorax': '3.3 against 18.8%',
  'percutaneous-pneumothorax': 'about 34%; 11 to 12% treated',
  fistula: '1.9% of 209 sessions',
  'fistula-distance': 'median 12.7 mm',
  'percutaneous-death': '4 in 1,000 sessions',
  'late-death': 'day 15, one of 10 patients',
  schedule: '1, 3, 6, 9 and 12 months, then every 6 months; PET at 3 months',
  'volume-course': '72% of day 0 at 1 month, 38% at 3 months, 34% at 6 months, 36% at 12 months',
  'tumor-dna-lead': 'median 4.9 months',
  'cryo-shrink': '79 of 79',
  'growth-warning':
    'heat: after 3 months, and more so after 6; cryo: any time after the first week',
  'enhancement-warning': 'nodular or central, more than 10 mm or more than 15 HU',
  'pet-fall': '60% or more',
  'reactive-nodes': 'up to 63% of cases',
  syndrome: '2 to 7% of patients; 3 of 10 in one small trial',
  pdt: 'porfimer 2 mg/kg; 630 nm, 200 J/cm, after 40 to 50 hours',
  laser: '26 mm on day 1 and 34 mm on day 3 after 25 W for 20 seconds',
  vapor: '330 calories; 2 of 5 resected tumors complete or nearly so',
  brachytherapy: '15 to 27.5 Gy; 96.2% control at 2 years',
}

describe('the 2026-12-25 signatures of peripheral ablation', () => {
  const signed = ABLATION_NUMBERS.rows.filter(({ signedOn }) => signedOn === '2026-12-25')

  it('cover exactly the rows the owner signed, at the values they signed', () => {
    expect(Object.fromEntries(signed.map(({ id, value }) => [id, value]))).toEqual(
      SIGNED_ON_2026_12_25,
    )
  })

  it('say who signed, and that Claude checked the sources', () => {
    for (const { id, signedBy } of signed) {
      expect({ id, signedBy }).toEqual({
        id,
        signedBy: 'Russell Miller, written decision of 2026-12-25 (sources checked by Claude)',
      })
    }
  })
})
