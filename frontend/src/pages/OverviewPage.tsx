import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  BarChart3,
  Users,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react'
import { useApiQuery } from '@/hooks/useApi'
import { dashboardService, DashboardMetrics } from '@/services/api'
import { cn } from '@/lib/utils'
import { Skeleton } from '@/components/ui/skeleton'

const metricIcons: Record<string, { Icon: any; variant: 'default' | 'teal' | 'primary' | 'success' | 'warning' | 'accent' }> = {
  'total-candidates': { Icon: Users, variant: 'primary' },
  'total-cases': { Icon: FileText, variant: 'teal' },
  'awaiting-review': { Icon: Clock, variant: 'warning' },
  matches: { Icon: CheckCircle2, variant: 'success' },
}

export function OverviewPage() {
  const { data: metrics, isLoading } = useApiQuery<DashboardMetrics>(
    ['dashboard-metrics'],
    dashboardService.getMetrics,
    { refetchInterval: 30000 },
  )

  const metricsData = [
    {
      key: 'total-candidates',
      title: 'Total Candidates',
      value: metrics?.total_candidates ?? 0,
      change: '+0%',
      changeType: 'neutral' as const,
    },
    {
      key: 'total-cases',
      title: 'Verification Cases',
      value: metrics?.total_cases ?? 0,
      change: '+0%',
      changeType: 'neutral' as const,
    },
    {
      key: 'awaiting-review',
      title: 'Awaiting Review',
      value: metrics?.cases_awaiting_review ?? 0,
      change: '+0%',
      changeType: 'warning' as const,
    },
    {
      key: 'matches',
      title: 'Matches',
      value: metrics?.matched_cases ?? 0,
      change: '+0%',
      changeType: 'success' as const,
    },
  ]

  return (
    <div className='space-y-10 max-w-7xl mx-auto'>
      <div className='flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight text-[var(--text-primary)] mb-1'>
            Overview
          </h1>
          <p className='text-sm text-[var(--text-muted)]'>
            Real-time view of your verification operations and key metrics.
          </p>
        </div>
        <Button
          onClick={() => (window.location.href = '/verification-cases/create')}
          className='px-5 py-2.5 text-sm font-semibold hover:shadow-[var(--glow)]'
        >
          <BarChart3 className='h-4 w-4 mr-2' />
          New Verification
        </Button>
      </div>

      <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5'>
        {metricsData.map((m) => {
          const { Icon, variant } =
            metricIcons[m.key as keyof typeof metricIcons] ?? {
              Icon: FileText,
              variant: 'primary',
            }
          const tintClasses: Record<string, string> = {
            default: 'bg-[var(--primary-tint)] text-[var(--primary)]',
            teal: 'bg-[var(--teal-tint)] text-[var(--teal)]',
            primary: 'bg-[var(--primary-tint)] text-[var(--primary)]',
            success: 'bg-[var(--success-tint)] text-[var(--success)]',
            warning: 'bg-[var(--warning-tint)] text-[var(--warning)]',
            accent: 'bg-[var(--accent-tint)] text-[var(--accent)]',
          }
          return (
            <MetricCard
              key={m.key}
              title={m.title}
              value={m.value}
              change={m.change}
              changeType={m.changeType}
              Icon={Icon}
              tint={tintClasses[variant]}
              loading={isLoading}
            />
          )
        })}
      </div>

      <div className='grid grid-cols-1 lg:grid-cols-3 gap-6'>
        <div className='lg:col-span-2'>
          <ActivityCard
            title='Recent Verification Activity'
            subtitle='Latest cases processed through the system.'
            isLoading={isLoading}
            totalCases={metrics?.total_cases ?? 0}
          />
        </div>
        <div>
          <OutcomesCard
            title='Verification Outcomes'
            subtitle='Distribution of verification results over time.'
          />
        </div>
      </div>
    </div>
  )
}

function MetricCard({
  title,
  value,
  change,
  changeType,
  Icon,
  tint,
  loading,
}: {
  title: string
  value: number
  change: string
  changeType: 'success' | 'warning' | 'neutral'
  Icon: any
  tint: string
  loading: boolean
}) {
  const changeColors: Record<string, { bg: string; text: string }> = {
    success: { bg: 'bg-[var(--success-tint)]', text: 'text-[var(--success)]' },
    warning: { bg: 'bg-[var(--warning-tint)]', text: 'text-[var(--warning)]' },
    neutral: { bg: 'bg-[var(--primary-tint)]', text: 'text-[var(--primary)]' },
  }

  return (
    <Card variant='elevated' className='overflow-hidden group'>
      <CardHeader className='flex flex-row items-center justify-between pb-3 pt-4'>
        <div className='flex-1'>
          <CardTitle className='text-sm font-medium text-[var(--text-muted)] mb-1 whitespace-nowrap line-clamp-1'>
            {title}
          </CardTitle>
          <div className='text-2xl font-bold text-[var(--text-primary)]'>{loading ? '—' : value}</div>
        </div>
        <div className={cn('h-10 w-10 rounded-[12px] flex items-center justify-center', tint)}>
          <Icon className='h-5 w-5' />
        </div>
      </CardHeader>
      <CardContent>
        <div className={cn('flex items-center mt-2', changeColors[changeType].bg, changeColors[changeType].text)}>
          <svg className='h-3 w-3 mr-1.5' fill='currentColor' viewBox='0 0 20 20'>
            {changeType === 'success' ? (
              <path fillRule='evenodd' d='M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z' clipRule='evenodd' />
            ) : changeType === 'warning' ? (
              <path fillRule='evenodd' d='M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.552 2.98H4.72c-1.339 0-2.302-1.646-1.552-2.98l5.58-9.92zM9.75 3.029L8.5 9.875h3l1.25-6.846z' clipRule='evenodd' />
            ) : (
              <path d='M4 3a2 2 0 00-2 2v1a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4z' />
            )}
          </svg>
          <span className='text-xs font-medium whitespace-nowrap'>{change}</span>
        </div>
      </CardContent>
    </Card>
  )
}

function ActivityCard({
  title,
  subtitle,
  isLoading,
  totalCases,
}: {
  title: string
  subtitle: string
  isLoading: boolean
  totalCases: number
}) {
  return (
    <Card variant='elevated' className='overflow-hidden'>
      <CardHeader className='flex items-center justify-between'>
        <div>
          <CardTitle className='text-lg font-semibold'>{title}</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </div>
        <Badge variant='outline' className='text-[10px]'>
          {totalCases} cases
        </Badge>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className='h-64 flex items-center justify-center'>
            <Skeleton width='30%' height='10px' className='mb-4' />
            <Skeleton width='60%' height='100%' />
          </div>
        ) : totalCases === 0 ? (
          <div className='flex flex-col items-center justify-center py-12 text-[var(--text-muted)]'>
            <AlertCircle className='mb-3 h-8 w-8' />
            <p className='font-medium text-[var(--text-primary)]'>No activity yet</p>
            <p className='text-sm'>Create your first verification case to see activity here.</p>
          </div>
        ) : (
          <div className='text-sm text-[var(--text-muted)]'>
            Recent activity will display here once cases are processed.
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function OutcomesCard({
  title,
  subtitle,
}: {
  title: string
  subtitle: string
}) {
  return (
    <Card variant='elevated' className='overflow-hidden'>
      <CardHeader className='flex items-center justify-between'>
        <div>
          <CardTitle className='text-lg font-semibold'>{title}</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </div>
      </CardHeader>
      <CardContent className='h-[260px] flex items-center justify-center'>
        <div className='flex flex-col items-center justify-center text-[var(--text-muted)]'>
          <BarChart3 className='mb-3 h-8 w-8 opacity-50' />
          <p className='font-medium text-[var(--text-primary)]'>No data available</p>
          <p className='text-sm'>
            Verification outcome charts will appear once cases are processed.
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
