import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/auth'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { FileText, Users, Clock, CheckCircle2, Briefcase } from 'lucide-react'
import { PageContainer, PageHeader } from '@/components/ui/page-container'
import { DeskShell } from '@/components/layout/desk-shell'
import { VerificationPipeline } from '@/components/verification-pipeline'
import { cn } from '@/lib/utils'

const statusMeta: Record<string, { label: string; variant: 'success' | 'warning' | 'destructive' | 'secondary'; colorClass: string }> = {
  DRAFT: { label: 'Draft', variant: 'secondary', colorClass: 'text-[var(--text-muted)] bg-neutral-50 border border-neutral-200' },
  SUBMITTED: { label: 'Submitted', variant: 'secondary', colorClass: 'text-[var(--primary)] bg-[var(--primary-tint)] border border-[var(--primary-tint)]' },
  PROCESSING: { label: 'Processing', variant: 'secondary', colorClass: 'text-[var(--text-muted)] bg-neutral-50 border border-neutral-200' },
  ACTION_REQUIRED: { label: 'Action required', variant: 'warning', colorClass: 'text-[var(--warning)] bg-[var(--warning-tint)] border border-[var(--warning-tint)]' },
  MANUAL_REVIEW: { label: 'Under review', variant: 'warning', colorClass: 'text-[var(--warning)] bg-[var(--warning-tint)] border border-[var(--warning-tint)]' },
  ELIGIBILITY_CHECK: { label: 'Eligibility check', variant: 'secondary', colorClass: 'text-[var(--text-muted)] bg-neutral-50 border border-neutral-200' },
  SCREENING_PASSED: { label: 'Screening passed', variant: 'success', colorClass: 'text-[var(--success)] bg-[var(--success-tint)] border border-[var(--success-tint)]' },
  SCREENING_FAILED: { label: 'Screening failed', variant: 'destructive', colorClass: 'text-[var(--danger)] bg-[var(--danger-tint)] border border-[var(--danger-tint)]' },
  INTERVIEW_INVITED: { label: 'Interview invited', variant: 'success', colorClass: 'text-[var(--success)] bg-[var(--success-tint)] border border-[var(--success-tint)]' },
  INTERVIEW_SCHEDULED: { label: 'Interview scheduled', variant: 'success', colorClass: 'text-[var(--success)] bg-[var(--success-tint)] border border-[var(--success-tint)]' },
  REJECTED: { label: 'Rejected', variant: 'destructive', colorClass: 'text-[var(--danger)] bg-[var(--danger-tint)] border border-[var(--danger-tint)]' },
  WITHDRAWN: { label: 'Withdrawn', variant: 'secondary', colorClass: 'text-[var(--text-muted)] bg-neutral-50 border border-neutral-200' },
}

export default function RecruiterDashboardPage() {
  const { user } = useAuth()
  const [metrics, setMetrics] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiClient
      .get(API_ENDPOINTS.recruiterMetrics)
      .then((res) => setMetrics(res.data))
      .finally(() => setLoading(false))
  }, [])

  if (!user || (user.role !== 'recruiter' && user.role !== 'admin')) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-[var(--background)]'>
        <Card variant='glass' className='w-full max-w-sm p-8'>
          <CardHeader>
            <CardTitle className='text-lg'>Recruiter access required</CardTitle>
          </CardHeader>
          <CardContent>
            <p className='text-sm text-[var(--text-muted)]'>
              Please sign in with a recruiter or administrator account to view this dashboard.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (loading) {
    return (
      <PageContainer>
        <PageHeader title='Recruiter dashboard' subtitle='Manage your job postings and review applications.' />
        <div className='grid gap-6 sm:grid-cols-3'>
          {[1, 2, 3].map((i) => (
            <DashboardSkeletonCard key={i} />
          ))}
        </div>
      </PageContainer>
    )
  }

  const byStatus = (metrics?.by_status || {}) as Record<string, number>
  const total = metrics?.total_applications ?? 0

  return (
    <DeskShell>
      <PageHeader
        title='Recruiter dashboard'
        subtitle='Manage your job postings and review applications.'
        actions={
          <Button
            onClick={() => (window.location.href = '/jobs/create')}
            className='px-5 py-2.5 text-sm font-semibold hover:shadow-[var(--glow)]'
          >
            <FileText className='h-4 w-4 mr-2' />
            Create job posting
          </Button>
        }
      />

      <div className='grid gap-5 sm:grid-cols-2 lg:grid-cols-4'>
        <MetricCard
          title='Total applications'
          value={total}
          icon={<Users className='h-5 w-5' />}
          tint='bg-[var(--primary-tint)] text-[var(--primary)]'
          subtitle='Across your jobs'
        />
        <MetricCard
          title='Screening passed'
          value={byStatus.SCREENING_PASSED ?? 0}
          icon={<CheckCircle2 className='h-5 w-5' />}
          tint='bg-[var(--success-tint)] text-[var(--success)]'
          subtitle='Candidates advanced'
        />
        <MetricCard
          title='Awaiting review'
          value={(byStatus.MANUAL_REVIEW ?? 0) + (byStatus.ACTION_REQUIRED ?? 0)}
          icon={<Clock className='h-5 w-5' />}
          tint='bg-[var(--warning-tint)] text-[var(--warning)]'
          subtitle='Needs your attention'
        />
        <MetricCard
          title='Interviews'
          value={byStatus.INTERVIEW_INVITED ?? 0}
          icon={<Briefcase className='h-5 w-5' />}
          tint='bg-[var(--teal-tint)] text-[var(--teal)]'
          subtitle='Scheduled & invited'
        />
      </div>

      <div className='mt-5'>
        <VerificationPipeline preview />
      </div>

      {Object.keys(byStatus).length === 0 ? (
        <EmptyState
          title='No applications yet'
          description='You haven&apos;t received any applications. Publish a job posting to start receiving candidates.'
          icon={<FileText className='h-10 w-10' />}
          iconVariant='teal'
          action={
            <Button variant='outline' onClick={() => (window.location.href = '/jobs')}>
              Browse jobs
            </Button>
          }
        />
      ) : (
        <Card variant='elevated' className='overflow-hidden mt-6'>
          <CardHeader>
            <CardTitle className='text-lg font-semibold'>Application status breakdown</CardTitle>
            <CardDescription>Distribution across all your job postings.</CardDescription>
          </CardHeader>
          <CardContent className='p-0'>
            <div className='divide-y divide-[var(--border)]/40'>
              {Object.entries(byStatus).map(([status, count]) => {
                const meta = statusMeta[status] || { label: status, variant: 'secondary', colorClass: '' }
                const percentage = total > 0 ? Math.round((Number(count) / total) * 100) : 0
                return (
                  <div key={status} className='p-4 flex items-center justify-between'>
                    <div className='flex items-center gap-3'>
                      <Badge variant={meta.variant as any} className={cn('text-[10px] px-2 py-1.5', meta.colorClass)}>
                        {meta.label}
                      </Badge>
                    </div>
                    <div className='flex items-center gap-2'>
                      <span className='text-sm font-medium text-[var(--text-primary)]'>{String(count)}</span>
                      <span className='text-xs text-[var(--text-muted)]'>{percentage}%</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <div className='bg-[var(--surface)] rounded-[16px] border border-[var(--border)] p-6 mt-6'>
        <p className='text-sm text-[var(--text-muted)] leading-relaxed mb-4'>
          Use the job list to manage applications, review verification results, and advance
          candidates through the recruitment stages.
        </p>
        <Button
          onClick={() => (window.location.href = '/jobs')}
          className='w-auto px-5 py-2.5 text-sm font-semibold hover:shadow-[var(--glow)]'
        >
          View all jobs
        </Button>
      </div>
    </DeskShell>
  )
}

function MetricCard({
  title,
  value,
  icon,
  tint,
  subtitle,
}: {
  title: string
  value: number
  icon: React.ReactNode
  tint: string
  subtitle: string
}) {
  return (
    <Card variant='elevated' className='overflow-hidden group'>
      <CardHeader className='flex flex-row items-start justify-between pb-3 pt-4'>
        <div className='flex-1'>
          <CardTitle className='text-sm font-medium text-[var(--text-muted)] mb-1 whitespace-nowrap line-clamp-1'>
            {title}
          </CardTitle>
          <div className='text-2xl font-bold text-[var(--text-primary)]'>{String(value)}</div>
        </div>
        <div className={cn('h-10 w-10 rounded-[12px] flex items-center justify-center', tint)}>
          {icon}
        </div>
      </CardHeader>
      <CardContent>
        <CardDescription className='text-sm'>{subtitle}</CardDescription>
      </CardContent>
    </Card>
  )
}

function DashboardSkeletonCard() {
  return (
    <Card className='h-[110px]'>
      <CardContent className='p-0 pt-6'>
        <div className='flex items-center gap-3'>
          <SkeletonBox width='40' height='40' className='rounded-[10px]' />
          <div className='flex-1 space-y-2'>
            <SkeletonBox width='60%' height='12px' />
            <SkeletonBox width='100%' height='10px' />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function SkeletonBox({ width, height, className }: { width: number | string; height: number | string; className?: string }) {
  return (
    <div className={cn('animate-pulse rounded-md bg-neutral-200', className)} style={{ width, height }} />
  )
}
