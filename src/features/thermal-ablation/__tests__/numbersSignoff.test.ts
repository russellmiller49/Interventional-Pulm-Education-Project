import { THERMAL_NUMBERS } from '../content/teachingNumbers'

/**
 * The owner's sign-off of 2026-12-25.
 *
 * Russell Miller signed each of these numbers on its own on the sign-off worksheet, against the value
 * shown here. A changed value is not covered by that signature: it needs a new decision and its date.
 */
const SIGNED_ON_2026_12_25: Record<string, string> = {
  'temperature-ladder': 'coagulates from about 60 °C, boils at 100 °C, chars above about 200 °C',
  'laser-depths':
    'Nd:YAG 5 to 15 mm, Nd:YAP 3 to 10, diode 980 2 to 4, diode 1470 2 to 3; KTP, Ho:YAG and CO₂ under 1 mm',
  'laser-watts':
    'Nd:YAG 20 to 40 W, Nd:YAP and diode 980 about 20, KTP 15 to 35, diode 1470 and Ho:YAG about 10, CO₂ 4 to 8 W',
  'thulium-depth': '0.15 mm at 10 W, 0.32 mm at 30 W',
  'thulium-watts': '5 to 20 W',
  'water-absorption': 'takes up about 20 times more light',
  'beam-angle': '5.5° to each side: a spot of 2.5 mm at 1 cm, 1.2 mm at 3 mm',
  'density-30w': 'about 600 W/cm² at 1 cm, 2,750 W/cm² at 3 mm',
  'coagulate-or-vaporize': 'about 1 cm coagulates, about 3 mm chars and vaporizes',
  'dog-trachea': '1.8 mm after 1 second, 2.6 mm after 2, through the wall after 3',
  'wall-thickness': '1 to 3 mm',
  popcorn: 'after 10 to 15 seconds on one spot',
  'laser-settings': '30 to 40 W, pulses of 1 second or less, about 1 cm away',
  'fiber-out': 'at least 4 mm',
  'laser-series': 'bleeding over 250 mL in 34, pneumothorax in 25, mortality 0.3%',
  'density-square': '4 times the current density, 16 times the heat',
  'probe-and-pad': 'about 6,000 times higher',
  'rigid-probe': 'at least 1 to 2 cm',
  frequency: 'about 350,000 cycles per second',
  'spark-voltage': 'about 200 V peak',
  'crest-factor': 'about 1.6 for a cutting wave, about 6 to 8 for coagulation with sparks',
  'vio-modes':
    'softCOAG 200 V, autoCUT 750, dryCUT 1,400, forcedCOAG 1,800, swiftCOAG 2,500, sprayCOAG and forcedAPC 4,300, preciseAPC and pulsedAPC 4,950 V',
  'cautery-watts': '20 to 40 W',
  'probe-depth': '0.2 mm at 1 s, 0.4 at 2 s, 0.9 at 3 s, 1.9 mm at 5 s',
  'soft-depth': '1.8 mm at 1 s, 3.4 mm at 5 s',
  'probe-time': '1 to 2 seconds',
  'knife-cuts': 'at 9, 12 and 3 o’clock, each under 1 second, not at 6',
  'argon-distance': '1 to 5 mm',
  'argon-out': 'at least 1 cm',
  'argon-power': '20 to 40 W, 30 to start, in bursts of 1 to 3 seconds',
  'argon-flow': 'below 1 L/min, as low as still lights',
  'argon-reach': '1 to 3 mm',
  'argon-cartilage': 'reached the cartilage and killed cells in it',
  'argon-contact': 'at every flow and every pulse length; without contact, never',
  'oxygen-limit': '40% or less, breathed in and breathed out',
  'oxygen-washout': '104 seconds at 5 L/min of fresh gas, 255 seconds at 2 L/min',
  'argon-and-stents':
    'covered metal stents damaged at 40 W in 21% oxygen; silicone and bare nitinol stents undamaged at 40 W in 21 to 40% oxygen; every stent burned in 100% oxygen',
  'laser-and-stents': 'damaged at every setting tested, down to 10 W from 2 cm',
  'eye-wavelengths': '400 to 1,400 nm',
  'burst-length': '5 seconds',
  'pad-distance': 'more than 15 cm',
  'magnet-beats': 'paces at a fixed rate; some models for only ten beats',
  'device-interference':
    '45% in thoracic surgery; 20% above the umbilicus with a planned pad position',
  'stroke-settings': '30 W, 0.8 to 1 L/min',
}

describe('the 2026-12-25 signatures of thermal ablation', () => {
  const signed = THERMAL_NUMBERS.rows.filter(({ signedOn }) => signedOn === '2026-12-25')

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
