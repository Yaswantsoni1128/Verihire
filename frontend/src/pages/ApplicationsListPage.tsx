import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DeskShell } from '@/components/layout/desk-shell'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { FileText } from 'lucide-react'
import { PageContainer, PageHeader } from '@/components/ui/page-container'
import { VerificationPipeline } from '@/components/verification-pipeline'

type Application = {
  id: number
  status: string
  submitted_at: string | null
  current_round: number
  job_id: number
}

type Job = { id: number; title: string; organization: string | null }

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  PROCESSING: 'Processing',
  ACTION_REQUIRED: 'Action required',
  MANUAL_REVIEW: 'Under review',
  ELIGIBILITY_CHECK: 'Eligibility check',
  SCREENING_PASSED: 'Screening passed',
  SCREENING_FAILED: 'Screening failed',
  INTERVIEW_INVITED: 'Interview invited',
  INTERVIEW_SCHEDULED: 'Interview scheduled',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
}

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  DRAFT: 'secondary',
  SUBMITTED: 'secondary',
  PROCESSING: 'secondary',
  ACTION_REQUIRED: 'warning',
  MANUAL_REVIEW: 'warning',
  ELIGIBILITY_CHECK: 'secondary',
  SCREENING_PASSED: 'success',
  SCREENING_FAILED: 'destructive',
  INTERVIEW_INVITED: 'success',
  INTERVIEW_SCHEDULED: 'success',
  REJECTED: 'destructive',
  WITHDRAWN: 'secondary',
}

export default function ApplicationsListPage() {
  const navigate = useNavigate()
  const [applications, setApplications] = useState<Application[]>([])
  const [jobs, setJobs] = useState<Record<number, Job>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      apiClient.get<Application[]>(API_ENDPOINTS.applications),
      apiClient.get<Job[]>(API_ENDPOINTS.jobs),
    ])
      .then(([apps, jobList]) => {
        setApplications(apps.data || [])
        const map: Record<number, Job> = {}
        ;(jobList.data || []).forEach((job) => {
          map[job.id] = job
        })
        setJobs(map)
      })
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <PageContainer>
        <PageHeader title='My applications' subtitle='Track your application status.' />
        <div className='grid gap-6 sm:grid-cols-2 lg:grid-cols-3'>
          {[1, 2, 3].map((i) => (
            <Card key={i} className='h-[200px]'>
              <CardContent className='p-0 pt-6'>
                <div className='h-8 w-1/3 bg-neutral-200 rounded-md mb-4' />
                <div className='h-4 w-full bg-neutral-200 rounded-md mb-2' />
                <div className='h-4 w-3/4 bg-neutral-200 rounded-md mb-2' />
                <div className='h-4 w-1/2 bg-neutral-200 rounded-md' />
              </CardContent>
            </Card>
          ))}
        </div>
      </PageContainer>
    )
  }

  return (
    <DeskShell>
        <div>
          <PageHeader
            title={`Applied jobs (${applications.length})`}
            subtitle='Each row is a real application. Open it to see the verification path.'
            actions={<Button variant='outline' onClick={() => navigate('/jobs')}>Find a job</Button>}
          />
          <div className='mb-4'>
            <VerificationPipeline preview />
          </div>
          {applications.length === 0 ? (
            <EmptyState
              title='No applications yet'
              description="You haven't applied to any jobs yet. Browse open positions to get started."
              icon={<FileText className='h-12 w-12 text-[var(--text-muted)]' />}
              action={<Button onClick={() => navigate('/jobs')}>Browse jobs</Button>}
            />
          ) : (
            <div className='overflow-x-auto rounded-xl border border-[var(--border)] bg-white'>
              <table className='w-full min-w-[720px] text-left text-sm'>
                <thead className='bg-[var(--background)] text-xs uppercase tracking-wide text-[var(--text-muted)]'>
                  <tr>
                    <th className='px-4 py-3 font-medium'>Job</th>
                    <th className='px-4 py-3 font-medium'>Date applied</th>
                    <th className='px-4 py-3 font-medium'>Status</th>
                    <th className='px-4 py-3 font-medium'>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {applications.map((app) => {
                    const job = jobs[app.job_id]
                    return (
                      <tr key={app.id} className='border-t border-[var(--border)]'>
                        <td className='px-4 py-3'>
                          <p className='font-semibold text-[var(--text-primary)]'>{job?.title || `Job #${app.job_id}`}</p>
                          <p className='text-xs text-[var(--text-muted)]'>{job?.organization || `Application #${app.id}`}</p>
                        </td>
                        <td className='px-4 py-3 text-[var(--text-muted)]'>
                          {app.submitted_at ? new Date(app.submitted_at).toLocaleDateString() : 'Draft'}
                        </td>
                        <td className='px-4 py-3'>
                          <Badge variant={STATUS_VARIANT[app.status] || 'secondary'}>
                            {STATUS_LABELS[app.status] || app.status}
                          </Badge>
                        </td>
                        <td className='px-4 py-3'>
                          <Button size='sm' variant='outline' onClick={() => navigate(`/applications/${app.id}/status`)}>
                            View details
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
    </DeskShell>
  )
}
