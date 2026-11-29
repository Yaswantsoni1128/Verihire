import * as React from 'react'
import { cn } from '@/lib/utils'

type CardVariant = 'default' | 'elevated' | 'glass'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant
}

export const Card: React.ForwardRefExoticComponent<
  CardProps & React.RefAttributes<HTMLDivElement>
> = React.forwardRef(
  ({ className, variant = 'default', ...props }, ref) => (
    <div
      ref={ref as React.Ref<HTMLDivElement>}
      className={cn(
        'rounded-[12px] border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] shadow-sm transition-all duration-200 hover:border-[var(--border)]/80',
        {
          default: '',
          elevated: 'shadow-[var(--md)] hover:shadow-[var(--hover)] hover:-translate-y-0.5',
          glass: 'bg-[var(--surface)]/80 backdrop-blur-md border-[var(--border)]/60',
        }[variant],
        className,
      )}
      {...props}
    />
  ),
)
Card.displayName = 'Card'

interface CardHeaderProps extends React.HTMLAttributes<HTMLDivElement> {}
export const CardHeader: React.ForwardRefExoticComponent<
  CardHeaderProps & React.RefAttributes<HTMLDivElement>
> = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref as React.Ref<HTMLDivElement>}
    className={cn('flex flex-col space-y-1.5 p-6', className)}
    {...props}
  />
))
CardHeader.displayName = 'CardHeader'

interface CardTitleProps extends React.HTMLAttributes<HTMLHeadingElement> {}
export const CardTitle: React.ForwardRefExoticComponent<
  CardTitleProps & React.RefAttributes<HTMLHeadingElement>
> = React.forwardRef(({ className, ...props }, ref) => (
  <h3
    ref={ref as React.Ref<HTMLHeadingElement>}
    className={cn('text-lg font-semibold leading-none tracking-tight', className)}
    {...props}
  />
))
CardTitle.displayName = 'CardTitle'

interface CardDescriptionProps extends React.HTMLAttributes<HTMLParagraphElement> {}
export const CardDescription: React.ForwardRefExoticComponent<
  CardDescriptionProps & React.RefAttributes<HTMLParagraphElement>
> = React.forwardRef(({ className, ...props }, ref) => (
  <p
    ref={ref as React.Ref<HTMLParagraphElement>}
    className={cn('text-sm text-[var(--text-muted)]', className)}
    {...props}
  />
))
CardDescription.displayName = 'CardDescription'

interface CardContentProps extends React.HTMLAttributes<HTMLDivElement> {}
export const CardContent: React.ForwardRefExoticComponent<
  CardContentProps & React.RefAttributes<HTMLDivElement>
> = React.forwardRef(({ className, ...props }, ref) => (
  <div ref={ref as React.Ref<HTMLDivElement>} className={cn('p-6 pt-0', className)} {...props} />
))
CardContent.displayName = 'CardContent'

interface CardFooterProps extends React.HTMLAttributes<HTMLDivElement> {}
export const CardFooter: React.ForwardRefExoticComponent<
  CardFooterProps & React.RefAttributes<HTMLDivElement>
> = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref as React.Ref<HTMLDivElement>}
    className={cn('flex items-center p-6 pt-0 border-t border-[var(--border)]/40', className)}
    {...props}
  />
))
CardFooter.displayName = 'CardFooter'
