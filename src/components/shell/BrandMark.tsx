import { cn } from '@/lib/cn'

/** The site mark: a trachea dividing into the two main bronchi. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-primary text-primary-foreground shadow-sm shadow-primary/30',
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor">
        <path
          d="M12 3.5v7.2c0 2.6-1.3 4-3.4 5.2l-3.1 1.8M12 10.7c0 2.6 1.3 4 3.4 5.2l3.1 1.8"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M8.6 15.9v3.6M15.4 15.9v3.6"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.75"
        />
      </svg>
    </span>
  )
}

export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={cn('text-[15px] font-semibold tracking-tight text-foreground', className)}>
      interventional<span className="text-primary">pulm</span>
    </span>
  )
}
