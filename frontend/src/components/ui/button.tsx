import * as React from 'react'
import { cn } from '@/lib/utils'
import { Loader2 } from 'lucide-react'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link'
  size?: 'default' | 'sm' | 'lg'
  loading?: boolean
  loadingLabel?: string
}

export const Button: React.ForwardRefExoticComponent<
  ButtonProps & React.RefAttributes<HTMLButtonElement>
> = React.forwardRef(
  (
    {
      className,
      variant = 'default',
      size = 'default',
      loading = false,
      loadingLabel = 'Loading...',
      disabled,
      children,
      ...props
    },
    ref,
  ) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center rounded-[8px] text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
        {
          default:
            'bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] hover:shadow-[var(--glow)]',
          destructive:
            'bg-[var(--danger)] text-[var(--primary-foreground)] hover:bg-[var(--danger)]/90',
          outline:
            'border border-[var(--border)] bg-[var(--surface)] hover:bg-neutral-50 hover:border-[--text-primary]/20',
          secondary:
            'bg-neutral-100 text-[var(--text-primary)] hover:bg-neutral-200',
          ghost:
            'text-[var(--text-muted)] hover:bg-neutral-100 hover:text-[var(--text-primary)]',
          link: 'text-[var(--primary)] underline-offset-4 hover:underline',
        }[variant],
        {
          default: 'h-[46px] px-4 py-2',
          sm: 'h-[38px] rounded-[8px] px-3',
          lg: 'h-[54px] rounded-[8px] px-8',
        }[size],
        className,
      )}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className='h-4 w-4 animate-spin' />
          <span className='ml-2'>{loadingLabel}</span>
        </>
      ) : (
        children
      )}
    </button>
  ),
)
Button.displayName = 'Button'
