import { THERAPEUTIC_NUMBERS } from '../content/teachingNumbers'

/**
 * The owner's sign-off of 2026-12-25.
 *
 * Russell Miller signed each of these numbers on its own on the sign-off worksheet, against the value
 * shown here. A changed value is not covered by that signature: it needs a new decision and its date.
 */
const SIGNED_ON_2026_12_25: Record<string, string> = {
  'cao-definition': 'at least half of the airway lost',
  'half-diameter': 'one quarter of the area left, 16 times the resistance',
  'pressure-cost': '7, 46 and 235 Pa with 50, 80 and 90% of the lumen closed',
  'flow-volume-loop': 'about 8 to 10 mm',
  'missed-on-ct': '14 of 45 patients (31%)',
  'distal-airway': 'odds of success about 12 times higher',
  'old-collapse': 'more than about 4 weeks',
  'technical-success': '93% of 1,115 procedures',
  'patient-benefit': 'breathing 48% (90 of 187), quality of life 42% (76 of 183)',
  'relaxant-desaturation':
    '75% breathing spontaneously, 10% with a relaxant and controlled ventilation',
  'oxygen-before-heat': '40% or less, breathed in and breathed out',
  'oxygen-washout': 'in 35 s and out 104 s at 5 L/min; in 303 s and out 255 s at 2 L/min',
  'microdebrider-speed': '1,000 to 2,000 revolutions per minute',
  'cautery-depth': '0.2 mm at 1 s, 0.4 at 2 s, 0.9 at 3 s, 1.9 mm at 5 s',
  'argon-depth': '1 to 3 mm',
  'argon-stents':
    'covered metal damaged even at 21% oxygen; silicone intact up to 40%, on fire at 100%',
  // Signed at 1 to 3 mm on the worksheet, then at 1 to 5 mm by a written decision later that day.
  'argon-settings': '20 to 40 W, less than 1 L/min, 1 to 5 mm from the tissue',
  'yag-depth': '5 to 15 mm',
  'laser-power': '40 W',
  'pulse-length': 'contact cautery 1 to 2 s, laser up to 1 s',
  'fiber-distance': 'about 1 cm',
  'wall-layers': 'about 1 mm',
  'cryo-position': 'bronchoscope 0.5 to 1 cm above the lesion, probe about 4 mm beyond it',
  'cryo-freeze': '3 to 15 seconds',
  'cryo-bleeding': 'mild 4%, moderate 8%, severe none',
  'cryo-long-lesion': 'longer than 2 cm',
  'cryo-kill': '−20 to −40 °C',
  'cryo-contact': '30 s of freezing, then thaw, about 3 cycles at each spot; spots 3 to 5 mm apart',
  'cryo-cleanout': 'sources range from 1 to 2 days to 1 to 2 weeks',
  'spray-vent':
    'tube 8.5 mm or larger, rigid barrel 9 mm or larger, at least 20 mm² around the scope',
  'spray-dose': '5 to 10 s at a time, 2 to 4 cycles',
  'spray-events': '21 during 114 treatments; two deaths during the procedure in 80 patients',
  'nitrogen-expansion': 'expands about 700 times',
  'simple-stenosis': 'shorter than 1 cm, with sound cartilage',
  'web-cuts': 'three, at 12, 3 and 9 o’clock',
  'balloon-hold': 'about 1 minute, up to 3 times at each size',
  'balloon-overlap': 'about 1 cm at each side',
  'dilation-tears': '52% of 124 dilations; 60 superficial, 4 deep, none through the wall',
  'subglottic-recurrence':
    '28% after dilation, 12% after laser resection with medical treatment, 1% after resection',
  mitomycin: '17 months to the next procedure, against 18 with saline',
  'stent-overhang': 'at least 5 mm at each end',
  'stent-infection': 'hazard ratio 5.7',
  'stent-ratio': '5 to 6% at 80 to 100% of the airway, 15% below 80%',
  'stent-trial': 'no gain before first cancer treatment; less re-obstruction after it had failed',
  'fistula-cover': 'at least 2 cm at each end',
  'stent-saline': 'two or three times a day',
  'stent-first-look': '4 to 6 weeks',
  'pdt-drug': '2 mg/kg, slowly by vein',
  'pdt-light': '630 nm, 200 J/cm at 400 mW/cm (500 s), 40 to 50 hours after the drug',
  'pdt-cleanout': '2 to 3 days; more light possible up to 120 hours after the drug',
  'pdt-skin': 'at least 30 days, often 6 weeks',
  'brachy-geometry': 'catheter 2 cm beyond the tumor, dose set 10 mm from its center',
  'brachy-role': 'Palliation of a central tumor, above all after external radiation',
  'brachy-relief': 'bleeding 92%, cough 77%, breathlessness 76%',
  'brachy-fatal-bleeding': '7%',
  'brachy-life-expectancy': 'more than 3 months',
  'airway-volume': 'about 150 mL',
  'bleeding-drugs':
    'cold saline 5 mL up to 3 times, then epinephrine 0.2 mg or tranexamic acid 100 mg, each in 2 mL, up to 3 times',
  'blocker-size': '6 or 7 Fr',
  'hemoptysis-tube': '8.5 to 9 mm',
  'nebulized-txa': '500 mg three times a day',
  embolization: 'stops bleeding early in more than 90%; it returns in 10 to 20% within a year',
  complications: '3.9% (0.9 to 11.7% by center)',
  'thirty-day-mortality': '14.8%; 0.5% from the procedure',
  'benefit-duration': 'about 2 to 3 months',
  'clinic-visit': 'within about a week',
}

describe('the 2026-12-25 signatures of therapeutic bronchoscopy', () => {
  const signed = THERAPEUTIC_NUMBERS.rows.filter(({ signedOn }) => signedOn === '2026-12-25')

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
