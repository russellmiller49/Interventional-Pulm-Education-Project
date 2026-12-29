import { PoseStore } from '@/features/procedure-course/stage/pose'

/** The working barrel below the cords as plain numbers, free of any 3D code. */
export interface WorkPose {
  barrel: number
  /** tip of the barrel past the carina along its own axis, mm; negative is above */
  depth: number
  /** lean of the barrel, degrees: positive points to the patient's left bronchus */
  yaw: number
  /** clock position of the lip in degrees: 0 = 12 o'clock, 90 = 3 o'clock */
  roll: number
  /** telescope tip behind the lip, mm */
  optic: number
  /** forceps tip beyond the lip, mm */
  forceps: number
  /** opening of the jaws, 0-1 */
  bite: number
  /** tumor freed from the wall 0-1, and how far it has been carried up the barrel, mm */
  freed: number
  carried: number
  /** blood at the base 0-1 */
  blood: number
  /** dilating balloon beyond the lip, 0 folded to 1 full */
  balloon: number
  /** narrowing opened by dilation, 0-1 */
  opened: number
  /** foreign body, mm past the carina along the right side */
  object: number
  /** how full each lung is, 0-1 */
  left: number
  right: number
}

export const WORK_REST: WorkPose = {
  barrel: 1,
  depth: -34,
  yaw: 0,
  roll: 180,
  optic: 11,
  forceps: -30,
  bite: 0,
  freed: 0,
  carried: 0,
  blood: 0,
  balloon: 0,
  opened: 0,
  object: 34,
  left: 0.5,
  right: 0.5,
}
export type WorkStore = PoseStore<WorkPose>
export const workStore = (pose: Partial<WorkPose> = {}): WorkStore =>
  new PoseStore<WorkPose>({ ...WORK_REST, ...pose })
