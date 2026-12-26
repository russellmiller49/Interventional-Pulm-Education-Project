/** Energies side by side. Each row reads left to right in the order of `energies`. */
export const energies = [
  { id: 'rfa', name: 'Radiofrequency' },
  { id: 'mwa', name: 'Microwave' },
  { id: 'cryo', name: 'Cryoablation' },
  { id: 'pef', name: 'Pulsed field' },
] as const

export type EnergyId = (typeof energies)[number]['id']

export interface MatrixRow {
  label: string
  cells: Record<EnergyId, string>
}

export const matrix: { title: string; rows: MatrixRow[] }[] = [
  {
    title: 'How it kills',
    rows: [
      {
        label: 'Effect on the cell',
        cells: {
          rfa: 'Heat from ions shaken by current',
          mwa: 'Heat from water spun by a field',
          cryo: 'Ice, water shifts, clotted capillaries',
          pef: 'Pores in the membrane, then programmed death',
        },
      },
      {
        label: 'Lethal level',
        cells: {
          rfa: '60 °C. Char above 100 °C',
          mwa: '60 °C and above',
          cryo: '−20 °C injures; −40 °C is safer',
          pef: 'Field strength, not temperature',
        },
      },
      {
        label: 'Collagen and airway wall',
        cells: {
          rfa: 'Destroyed',
          mwa: 'Destroyed',
          cryo: 'Kept',
          pef: 'Kept',
        },
      },
    ],
  },
  {
    title: 'In the room',
    rows: [
      {
        label: 'One application',
        cells: {
          rfa: '20 W for 10 minutes, saline tip',
          mwa: 'Up to 100 W, 5 to 10 minutes',
          cryo: '2 or 3 freezes of 10 minutes',
          pef: '100 gated packets, about 5 minutes',
        },
      },
      {
        label: 'Zone to expect',
        cells: {
          rfa: '25 to 30 mm',
          mwa: 'Table 42 × 35 mm; measured volume 21% less',
          cryo: 'Small with CO₂. Nitrogen: 23 to 31 mm in pigs',
          pef: '14 × 11 mm by the maker’s figure; smaller in pigs',
        },
      },
      {
        label: 'Return electrode',
        cells: { rfa: 'Yes', mwa: 'No', cryo: 'No', pef: 'Yes' },
      },
      {
        label: 'Beside an artery over 3 mm',
        cells: {
          rfa: 'Same size, more time (23.5 against 18.0 minutes)',
          mwa: 'Size held in pigs and in 30 nodules; through the chest wall, tumor at a vessel recurred more',
          cryo: 'Warm blood limits the ice; more bleeding',
          pef: 'No heat sink',
        },
      },
      {
        label: 'What stops the zone',
        cells: {
          rfa: 'Char, air, flow',
          mwa: 'Flow; can run back along the shaft',
          cryo: 'Aerated lung in the first freeze, flow',
          pef: 'Distance from the needle',
        },
      },
    ],
  },
  {
    title: 'On the scan',
    rows: [
      {
        label: 'Same day',
        cells: {
          rfa: 'Ground glass; saline can imitate it',
          mwa: 'Ground glass with a dense outer ring',
          cryo: 'Ice, then haze. Dead tissue lies 5 mm inside the ice',
          pef: 'Little. No margin to measure',
        },
      },
      {
        label: 'Months later',
        cells: {
          rfa: 'Larger than the tumor at 1 month, then a scar',
          mwa: 'Larger than the tumor at 1 month, then a scar',
          cryo: 'Shrinks sooner, thin scar',
          pef: 'Nodule stays or shrinks slowly; no scar',
        },
      },
    ],
  },
  {
    title: 'What is known',
    rows: [
      {
        label: 'Main bronchoscopic data',
        cells: {
          rfa: 'BRONC-RFII, 126 patients: complete in 90.5% at 12 months',
          mwa: 'NAVABLATE, 30 patients; Wang, 126 by either route: control 95.0% at 1 year',
          cryo: '14 patients: control 86.7% at a median of 110 days',
          pef: 'Treat-and-resect study of 36, 10 of them through the chest wall; 4 of 7 tumors grew in another series',
        },
      },
      {
        label: 'Harm to respect',
        cells: {
          rfa: 'Late hemoptysis, one death; infection 11%',
          mwa: 'Bronchopleural fistula 1.9% of sessions; one late death',
          cryo: 'Bleeding',
          pef: 'Tumor left behind that no scan will show',
        },
      },
      {
        label: 'Status for lung tumors',
        cells: {
          rfa: 'Investigational',
          mwa: 'Investigational; some catheters cleared for soft tissue',
          cryo: 'Investigational',
          pef: 'Investigational; cleared for soft tissue',
        },
      },
    ],
  },
]

export const others: { name: string; how: string; people: string; limit: string }[] = [
  {
    name: 'Photodynamic therapy',
    how: 'Porfimer 2 mg/kg, then 630 nm light at 200 J/cm after 40 to 50 hours.',
    people: '15 patients. Of 10 resected tumors, 1 had a complete response.',
    limit: 'Weak kill in most tumors. No sunlight for up to 6 weeks.',
  },
  {
    name: 'Laser',
    how: 'A fiber in the tumor heats it with light: 25 W for 20 seconds in pigs.',
    people: 'Bronchoscopic use: single cases.',
    limit: 'No series through the bronchoscope. Zones of 26 to 34 mm on CT come from pigs.',
  },
  {
    name: 'Vapor',
    how: 'Steam into the segment, 330 calories. It follows the airway and stops at the fissure.',
    people: '6 treated, 5 resected; 2 complete or nearly so.',
    limit: 'The segment is the zone, not the tumor.',
  },
  {
    name: 'Nanoparticles',
    how: 'Hafnium oxide injected into the tumor adds dose where X-rays strike it.',
    people: 'One trial with repeat radiation, some injected through the bronchoscope.',
    limit: 'Needs radiation as well. In trials.',
  },
  {
    name: 'High-dose-rate brachytherapy',
    how: 'An iridium-192 source runs through a needle: 15 to 27.5 Gy, usually once.',
    people:
      'Through the chest wall: 25 patients, 96.2% control at 2 years, most of the tumors central.',
    limit: 'Specialist centers. Through the airway to the periphery: research.',
  },
]
