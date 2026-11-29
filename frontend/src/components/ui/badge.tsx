import * as React from 'react'
import { cn } from '@/lib/utils'

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'teal' | 'accent'
}

export const Badge: React.ForwardRefExoticComponent<
  BadgeProps & React.RefAttributes<HTMLDivElement>
> = React.forwardRef(({ className, variant = 'default', ...props }, ref) => (
  <div
    ref={ref as React.Ref<HTMLDivElement>}
    className={cn(
      'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
      {
        default: 'border-transparent bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary)]/90',
        secondary:
          'border-transparent bg-neutral-100 text-[var(--text-primary)] hover:bg-neutral-200',
        destructive:
          'border-transparent bg-[var(--danger)] text-[var(--danger-foreground)]',
        outline: 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]',
        success: 'border-transparent bg-[var(--success-tint)] text-[var(--success)]',
        warning: 'border-transparent bg-[var(--warning-tint)] text-[var(--warning)]',
        teal: 'border-transparent bg-[var(--teal-tint)] text-[var(--teal)]',
        accent: 'border-transparent bg-[var(--accent-tint)] text-[var(--accent)]',
      }[variant],
      className,
    )}
    {...props}
  />
))
Badge.displayName = 'Badge'
