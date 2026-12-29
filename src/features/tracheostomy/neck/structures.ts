import type { Vec3 } from './space'

export type LayerId = 'skin' | 'surface' | 'straps' | 'gland' | 'airway' | 'deep'

export interface Structure {
  id: string
  /** Mesh names in neck.glb. */
  meshes: string[]
  name: string
  layer: LayerId
  /** What it means for the person putting in the tube. */
  note: string
  /** Label anchor, mm, for the front view. */
  at?: Vec3
}

export const structures: Structure[] = [
  {
    id: 'skin',
    meshes: ['skin'],
    name: 'Skin',
    layer: 'skin',
    note: 'With the neck extended you can feel, from above down: the thyroid notch, the cricothyroid membrane, the cricoid ring and the sternal notch. The incision sits in the midline between the cricoid and the sternal notch.',
  },
  {
    id: 'anterior-jugular',
    meshes: ['anterior-jugular-veins'],
    name: 'Anterior jugular veins',
    layer: 'surface',
    note: 'They run down each side of the midline and join in the jugular venous arch just above the sternum. They are the usual source of brisk dark bleeding from the skin incision. Staying in the midline and above the arch avoids them.',
    at: [10.5, 26, 19],
  },
  {
    id: 'sternomastoid',
    meshes: ['sternomastoid'],
    name: 'Sternomastoid',
    layer: 'surface',
    note: 'The two tendons converge on the sternal notch and frame the midline triangle you work in. The carotid sheath lies deep to the muscle.',
    at: [31, -14, 17],
  },
  {
    id: 'sternohyoid',
    meshes: ['sternohyoid'],
    name: 'Sternohyoid',
    layer: 'straps',
    note: 'The superficial strap muscle. Left and right meet at a pale midline raphe with almost no vessels in it. A surgical tracheostomy opens this line; the needle and dilator pass through it.',
    at: [9, 6, 18],
  },
  {
    id: 'sternothyroid',
    meshes: ['sternothyroid', 'thyrohyoid-muscle'],
    name: 'Sternothyroid and thyrohyoid',
    layer: 'straps',
    note: 'The deep strap layer lies directly on the thyroid gland. It closes toward the midline low in the neck, one more reason to stay above ring 4.',
    at: [14, 2, 14],
  },
  {
    id: 'thyroid-gland',
    meshes: ['thyroid-gland'],
    name: 'Thyroid gland and isthmus',
    layer: 'gland',
    note: 'The isthmus crosses the front of the trachea over rings 2 and 3, right where the tube goes. The percutaneous needle and dilator usually pass through or beside it; a surgeon retracts or divides it. The lobes are lateral, so a needle off the midline finds vascular gland.',
    at: [0, -11, 17],
  },
  {
    id: 'inferior-thyroid-veins',
    meshes: ['inferior-thyroid-veins'],
    name: 'Inferior thyroid veins',
    layer: 'gland',
    note: 'They drain down the front of the trachea below the isthmus. The lower the puncture, the more of them lie in its path.',
    at: [5, -34, 15],
  },
  {
    id: 'thyroid-cartilage',
    meshes: ['thyroid-cartilage', 'thyrohyoid-membrane'],
    name: 'Thyroid cartilage',
    layer: 'airway',
    note: 'The notch at the top is the first landmark to find. The vocal cords attach behind it, about halfway down.',
    at: [0, 28, 18],
  },
  {
    id: 'cricothyroid-membrane',
    meshes: ['cricothyroid-membrane', 'cricothyroid-muscle'],
    name: 'Cricothyroid membrane',
    layer: 'airway',
    note: 'The soft gap between the thyroid cartilage and the cricoid, about 10 mm high. This is the site of an emergency cricothyrotomy. It is not a tracheostomy site.',
    at: [0, 11, 12.5],
  },
  {
    id: 'cricoid',
    meshes: ['cricoid', 'arytenoids'],
    name: 'Cricoid cartilage',
    layer: 'airway',
    note: 'The only complete ring in the airway and the landmark everything is counted from. Injury here can lead to subglottic stenosis, so the puncture stays at least one tracheal ring below it.',
    at: [0, 3, 14],
  },
  {
    id: 'rings',
    meshes: ['tracheal-rings'],
    name: 'Tracheal rings',
    layer: 'airway',
    note: 'C-shaped cartilage in the front and sides, open behind. The needle belongs between two rings. The space between rings 2 and 3 is preferred; between rings 1 and 2 is the usual alternative.',
    at: [6, -26, 11],
  },
  {
    id: 'airway-wall',
    meshes: ['airway-wall', 'epiglottis'],
    name: 'Tracheal wall',
    layer: 'airway',
    note: 'The front wall is a thin sheet between rings. The back wall has no cartilage at all: only muscle and mucosa separate the lumen from the esophagus.',
    at: [-6, -36, 10],
  },
  {
    id: 'innominate',
    meshes: ['innominate-artery'],
    name: 'Innominate artery',
    layer: 'gland',
    note: 'It crosses the front of the trachea from left to right on its way to the right arm and right carotid. In 91 cadavers, 3 to 10 tracheal rings lay above it, so a low stoma can put a tube tip or cuff directly against it.',
    at: [-6, -52, 22],
  },
  {
    id: 'arteries',
    meshes: ['arteries'],
    name: 'Carotid arteries and aortic arch',
    layer: 'gland',
    note: 'The common carotids run about 25 to 30 mm from the midline, one on each side. A needle that drifts laterally is heading for them.',
    at: [-28, 4, 2],
  },
  {
    id: 'veins',
    meshes: ['veins'],
    name: 'Internal jugular and brachiocephalic veins',
    layer: 'gland',
    note: 'The jugulars lie lateral to the carotids. The left brachiocephalic vein crosses in front of the trachea behind the manubrium and can ride up into the neck when it is extended.',
    at: [36, 14, 2],
  },
  {
    id: 'recurrent-nerves',
    meshes: ['recurrent-nerves'],
    name: 'Recurrent laryngeal nerves',
    layer: 'deep',
    note: 'One runs up each groove between trachea and esophagus. They are safe while the needle stays in the front of the trachea.',
    at: [12, -30, -8],
  },
  {
    id: 'esophagus',
    meshes: ['esophagus'],
    name: 'Esophagus',
    layer: 'deep',
    note: 'It sits directly behind the trachea, a little to the left. A needle that crosses the lumen and the back wall enters it.',
    at: [6, -44, -10],
  },
  {
    id: 'spine',
    meshes: ['spine', 'longus-colli', 'deep-muscles'],
    name: 'Cervical spine and deep muscles',
    layer: 'deep',
    note: 'Extending the neck over a roll behind the shoulders lifts the trachea toward the skin and brings more of it above the sternum. With an unstable cervical spine that position is not available.',
  },
  {
    id: 'sternum',
    meshes: ['manubrium', 'clavicles'],
    name: 'Manubrium and clavicles',
    layer: 'surface',
    note: 'The sternal notch is the lower limit of the working field. When fewer than one or two fingerbreadths separate it from the cricoid, access is difficult.',
    at: [0, -66, 50],
  },
  {
    id: 'hyoid',
    meshes: ['hyoid'],
    name: 'Hyoid bone',
    layer: 'airway',
    note: 'The highest hard landmark. Mistaking the thyrohyoid space beneath it for the cricothyroid space is a known error when landmarks are poor.',
    at: [0, 57, 18],
  },
]

export const structureOfMesh = new Map(structures.flatMap((s) => s.meshes.map((m) => [m, s])))

export const layers: { id: LayerId; label: string }[] = [
  { id: 'skin', label: 'Skin' },
  { id: 'surface', label: 'Superficial veins and sternomastoid' },
  { id: 'straps', label: 'Strap muscles' },
  { id: 'gland', label: 'Thyroid and great vessels' },
  { id: 'airway', label: 'Larynx and trachea' },
]
