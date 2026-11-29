import * as React from 'react'
import { cn } from '@/lib/utils'
import { Label } from '@/components/ui/label'
import { AlertCircle, CheckCircle } from 'lucide-react'

interface FormFieldProps {
  label?: string
  helperText?: string
  error?: string
  success?: boolean
  required?: boolean
  children?: React.ReactNode
  className?: string
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  helperText,
  error,
  success = false,
  required,
  children,
  className,
}) => {
  const inputId = React.useId()
  return (
    <div className={cn('space-y-1', className)}>
      {label && (
        <Label htmlFor={inputId} required={required}>
          {label}
        </Label>
      )}
      <div className='relative'>{children}</div>
      {error && (
        <p
          id={`${inputId}-error`}
          className='text-xs text-[var(--danger)] flex items-center gap-1'
          role='alert'
          aria-live='polite'
        >
          <AlertCircle className='h-3 w-3' />
          {error}
        </p>
      )}
      {success && !error && (
        <p className='text-xs text-[var(--success)] flex items-center gap-1'>
          <CheckCircle className='h-3 w-3' />
          Looks good
        </p>
      )}
      {!error && helperText && (
        <p className='text-xs text-[var(--text-muted)]'>{helperText}</p>
      )}
    </div>
  )
}
FormField.displayName = 'FormField'
