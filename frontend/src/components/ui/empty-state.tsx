import * as React from 'react'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  title: string
  description?: string
  action?: React.ReactNode
  icon?: React.ReactNode
  iconVariant?: 'default' | 'teal' | 'primary' | 'muted'
  className?: string
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  action,
  icon,
  iconVariant = 'muted',
  className,
}) => {
  const iconStyles = {
    default: 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)]',
    teal: 'bg-[var(--teal-tint)] text-[var(--teal)]',
    primary: 'bg-[var(--primary-tint)] text-[var(--primary)]',
    muted: 'bg-neutral-100 text-[var(--text-muted)]',
  }

  return (
    <div
      className={cn('flex flex-col items-center justify-center text-center py-20', className)}
    >
      {icon && (
        <span className={cn(
          'h-14 w-14 rounded-[16px] flex items-center justify-center mb-5',
          iconStyles[iconVariant],
        )}>
          {icon}
        </span>
      )}
      <h3 className='text-lg font-semibold tracking-tight text-[var(--text-primary)] mb-2'>
        {title}
      </h3>
      {description && (
        <p className='text-sm text-[var(--text-muted)] mb-6 max-w-[260px] mx-auto leading-relaxed'>
          {description}
        </p>
      )}
      {action && <div>{action}</div>}
    </div>
  )
}
EmptyState.displayName = 'EmptyState'
