import { RIGID_NUMBERS } from '../content/teachingNumbers'

/**
 * The owner's sign-off of 2026-12-25.
 *
 * Russell Miller signed each of these numbers on its own on the sign-off worksheet, against the value
 * shown here. A changed value is not covered by that signature: it needs a new decision and its date.
 */
const SIGNED_ON_2026_12_25: Record<string, string> = {
  'bronchoscope-length': '33–43 cm',
  'tracheoscope-length': '30 cm',
  'barrel-diameters': '8–14 mm outside, about 7–13 mm inside',
  'main-bronchi': 'right about 1.5–2.5 cm to the upper lobe, left about 5 cm',
  'mouth-opening': 'under 3.5 cm; at the bedside, under three fingers',
  'life-expectancy': 'more than about 4 weeks',
  'rigid-or-flexible': 'rigid suggested',
  'rigid-flexible-success': '93.5% and 92.7%',
  clopidogrel: '5 days (CHEST) or 7 days (BTS)',
  anticoagulants: 'warfarin 5 days; apixaban, rivaroxaban, edoxaban 2 days',
  fasting: 'clear fluids 2 hours, solids 6–8 hours',
  propofol: '100–200 mcg/kg/min',
  remifentanil: '0.05–0.5 mcg/kg/min',
  'sedation-complications': 'odds ratio 0.42 (0.21–0.83)',
  'relaxant-registry': '3.0% and 6.7%',
  'relaxant-trial': '75.0% versus 9.7%',
  'entry-angle': '90° to the table on entry, about 45° at the uvula, 90° turn at the cords',
  'manual-jet': '50 psi, 10–14 breaths a minute',
  'automated-jet': '15–25 psi, 60–150 a minute, inspiratory fraction 30–40%',
  'co2-after': '9 of 10 patients',
  'oxygen-for-heat': 'FiO₂ 0.40 or less',
  'wait-for-heat': '1–3 minutes',
  tamponade: 'at least 3 minutes',
  balloon: '30–60 seconds',
  'coring-results': 'airway reopened in 83% of 23 patients; complications in 10 of 31 procedures',
  'foreign-body': 'rigid 43 of 44, flexible 14 of 23',
  hemoptysis: '8.5–9 mm',
  embolization: 'stops more than 90% at first; 10–20% bleed again within 6–12 months',
  'malignant-results': 'airway reopened in 93%, dyspnea better in 48%, quality of life in 42%',
  complications: 'any complication 3.9%, death from the procedure 0.5%, death within 30 days 14.8%',
  ventilated: '10 of 19',
  succinylcholine: '0.1–0.5 mg/kg IV',
  'tears-healed': '29 of 29',
  heliox: '70:30',
  edema: '2–24 hours',
  teeth: '1 in 4,500',
  'accp-volume': '20 to start, 10 a year to maintain',
  'fellowship-volume': '50',
  'learning-curve': 'median 15 (5–24)',
  'carina-distance': 'about 26 cm (20.5–29 cm)',
  'neck-extension': 'more than two thirds',
  'depth-of-anesthesia': 'BIS 40–60',
  'mask-breaths': '8–10 a minute with a long expiration',
  'jet-oxygen': 'about 80–90%',
  'co2-tolerated': '60–100 mmHg',
  'mode-complications': 'ventilator 3.5%, jet 2.6%, spontaneous 7.6%',
  'fresh-stoma': 'at least 7–10 days',
  'barrel-or-balloon': 'about 5 mm',
  arytenoid: 'vocal fold movement recovered in 51 of 54',
}

describe('the 2026-12-25 signatures of rigid bronchoscopy', () => {
  const signed = RIGID_NUMBERS.rows.filter(({ signedOn }) => signedOn === '2026-12-25')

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
