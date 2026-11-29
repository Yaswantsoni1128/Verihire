import * as React from 'react'
import { cn } from '@/lib/utils'
import { CheckCircle2, ChevronRight } from 'lucide-react'

interface StepperProps {
  steps: { label: string }[]
  currentStep: number
  className?: string
}

export const Stepper: React.FC<StepperProps> = ({
  steps,
  currentStep,
  className,
}) => {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768
  return (
    <div className={cn('space-y-2', className)}>
      {isMobile ? (
        <div className='w-full bg-[var(--surface)] border border-[var(--border)] rounded-[12px] p-4'>
          <div className='flex items-center justify-between mb-2'>
            <span className='text-sm font-medium text-[var(--text-primary)]'>
              Step {currentStep + 1} of {steps.length}
            </span>
            <span className='text-xs text-[var(--text-muted)]'>{steps[currentStep].label}</span>
          </div>
          <div className='h-1.5 w-full bg-neutral-200 rounded-full overflow-hidden'>
            <div
              className='h-full bg-[var(--primary)] transition-all duration-300'
              style={{ width: `${((currentStep) / Math.max(steps.length - 1, 1)) * 100}%` }}
            />
          </div>
        </div>
      ) : (
        <div className='flex items-center gap-2'>
          {steps.map((step, index) => {
            const isCompleted = index < currentStep
            const isCurrent = index === currentStep
            const isLast = index === steps.length - 1
            return (
              <React.Fragment key={step.label}>
                <div
                  className={cn(
                    'flex flex-col items-center gap-1.5 min-w-[80px]',
                    isCompleted
                      ? 'text-[var(--success)]'
                      : isCurrent
                        ? 'text-[var(--primary)]'
                        : 'text-[var(--text-muted)]',
                  )}
                >
                  <div
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-full border transition-colors duration-200',
                      isCompleted || isCurrent
                        ? 'border-[var(--primary)] bg-[var(--primary)]'
                        : 'border-[var(--border)] bg-[var(--surface)]',
                    )}
                  >
                    {isCompleted ? (
                      <CheckCircle2 className='h-4 w-4 text-[var(--primary-foreground)]' />
                    ) : (
                      <span className={`text-sm font-semibold ${
                        isCurrent
                          ? 'text-[var(--primary-foreground)]'
                          : 'text-[var(--text-muted)]'
                      }`}>
                        {index + 1}
                      </span>
                    )}
                  </div>
                  <span
                    className={cn(
                      'text-xs font-medium leading-tight text-center',
                      isCurrent ? 'font-semibold' : 'font-normal',
                    )}
                  >
                    {step.label}
                  </span>
                </div>
                {!isLast && (
                  <ChevronRight
                    className={cn(
                      'h-4 w-4 shrink-0 transition-colors duration-200',
                      isCompleted || isCurrent
                        ? 'text-[var(--primary)]'
                        : 'text-[var(--text-muted)]',
                    )}
                  />
                )}
              </React.Fragment>
            )
          })}
        </div>
      )}
    </div>
  )
}
Stepper.displayName = 'Stepper'
