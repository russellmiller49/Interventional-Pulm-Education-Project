import { addDays } from './dates'
import type { ScheduledDay } from './types'

/** Scheduled days as an iCalendar file of all-day events, for any calendar app. */
export function buildIcs(input: {
  days: readonly ScheduledDay[]
  titleFor: (moduleId: string) => string
  /** Used to make stable event ids, so importing again updates rather than duplicates. */
  stamp: Date
  maxDays?: number
}): string {
  const escape = (value: string) =>
    value.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
  const compact = (iso: string) => iso.replace(/-/g, '')
  const stamp = `${input.stamp.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`

  const events = input.days.slice(0, input.maxDays ?? 120).map((day) => {
    const blocks = day.blocks.map(
      (block) => `${input.titleFor(block.moduleId)} (${block.minutes} min)`,
    )
    return [
      'BEGIN:VEVENT',
      `UID:study-${compact(day.date)}@interventionalpulm.com`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(day.date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(day.date, 1))}`,
      `SUMMARY:${escape(`Study ${day.minutes} min: ${day.blocks.map((block) => input.titleFor(block.moduleId)).join(', ')}`)}`,
      `DESCRIPTION:${escape(blocks.join('\n'))}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    ].join('\r\n')
  })

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//interventionalpulm.com//Study plan//EN',
    'CALSCALE:GREGORIAN',
    ...events,
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}
