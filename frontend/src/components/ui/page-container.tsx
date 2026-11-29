import * as React from 'react'
import { cn } from '@/lib/utils'

interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  maxWidth?: string
  padding?: string
}

export const PageContainer: React.FC<PageContainerProps> = ({
  children,
  className,
  padding = 'py-6 sm:py-8',
  maxWidth = '1120px',
  ...props
}) => (
  <div
    className={cn('mx-auto w-full px-4 sm:px-6 lg:px-8', padding, className)}
    style={{ maxWidth }}
    {...props}
  >
    {children}
  </div>
)
PageContainer.displayName = 'PageContainer'

export const PageHeader = ({
  title,
  subtitle,
  actions,
}: {
  title: string
  subtitle?: string
  actions?: React.ReactNode
}) => (
  <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'>
    <div>
      <h1 className='text-2xl font-bold tracking-tight text-[var(--text-primary)]'>{title}</h1>
      {subtitle && <p className='text-sm text-[var(--text-muted)]'>{subtitle}</p>}
    </div>
    {actions && <div className='flex gap-2'>{actions}</div>}
  </div>
)
