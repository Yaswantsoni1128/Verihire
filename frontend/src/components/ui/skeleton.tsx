import * as React from 'react'
import { cn } from '@/lib/utils'

interface SkeletonProps {
  className?: string
  width?: string | number
  height?: string | number
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className,
  width = '100%',
  height = '16px',
}) => (
  <div
    className={cn(
      'animate-pulse rounded-md bg-neutral-200',
      className,
    )}
    style={{ width, height }}
  />
)
Skeleton.displayName = 'Skeleton'

interface SkeletonTextProps {
  lines?: number
  className?: string
}

export const SkeletonText: React.FC<SkeletonTextProps> = ({
  lines = 3,
  className,
}) => (
  <div className={cn('space-y-3', className)}>
    {Array.from({ length: lines }).map((_, i) => (
      <Skeleton
        key={i}
        width={i === lines - 1 ? '60%' : '100%'}
        height='16px'
      />
    ))}
  </div>
)
SkeletonText.displayName = 'SkeletonText'
