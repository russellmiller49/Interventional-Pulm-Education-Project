import type { ProgressAdapter } from '../types'
import { readSectionToggles } from './section-toggles'

export const read: ProgressAdapter = () => readSectionToggles('tracheostomy', '/tracheostomy')
