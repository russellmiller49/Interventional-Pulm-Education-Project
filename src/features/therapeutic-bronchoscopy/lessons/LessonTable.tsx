import type { ReactNode } from 'react'

/** The one look for every table in a lesson: headers over their cells, a rule under each row. */
export function LessonTable({ children }: { children: ReactNode }) {
  return (
    <table className="w-full text-left text-sm leading-6 [&_tbody_td]:border-t [&_tbody_td]:border-border [&_tbody_th]:border-t [&_tbody_th]:border-border [&_td]:py-1.5 [&_td]:pr-3 [&_td]:align-top [&_th]:py-1.5 [&_th]:pr-3 [&_th]:align-top [&_th]:font-semibold [&_thead_th]:align-bottom">
      {children}
    </table>
  )
}
