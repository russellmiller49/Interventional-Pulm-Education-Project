import { Check as CheckIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

/** One line of a checklist. */
export function Item({ done, children }: { done: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 !pl-0">
      <CheckIcon
        className={cn(
          'mt-1 h-4 w-4 shrink-0',
          done ? 'text-emerald-600' : 'text-muted-foreground/30',
        )}
        aria-label={done ? 'Done' : 'Not yet'}
      />
      <span>{children}</span>
    </li>
  )
}
