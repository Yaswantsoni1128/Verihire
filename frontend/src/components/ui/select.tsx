import * as React from 'react'
import { cn } from '@/lib/utils'
import { Label } from '@/components/ui/label'

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  helperText?: string
  error?: string
  required?: boolean
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    { className, label, helperText, error, required, id, ...props },
    ref,
  ) => {
    const inputId = id || React.useId()
    return (
      <div className={cn('space-y-1', className)}>
        {label && (
          <Label htmlFor={inputId} required={required}>
            {label}
          </Label>
        )}
        <select
          id={inputId}
          ref={ref}
          className={cn(
            'flex h-[44px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer appearance-none',
            error && 'border-[var(--danger)]',
          )}
          {...props}
        />
        {error && (
          <p className='text-xs text-[var(--danger)] flex items-center gap-1'>
            <span role='img' aria-label='error'>
              ⚠
            </span>
            {error}
          </p>
        )}
        {helperText && !error && (
          <p className='text-xs text-[var(--text-muted)]'>{helperText}</p>
        )}
      </div>
    )
  },
)
Select.displayName = 'Select'
