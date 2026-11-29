import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { ChevronLeft, Users, Clock, CheckCircle2 } from 'lucide-react'
import { PageContainer, PageHeader } from '@/components/ui/page-container'

type Application = {
  id: number
  candidate_id: number
  status: string
  submitted_at: string | null
  current_round: number
  application_data?: { full_name?: string; email?: string } | null
}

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

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'destructive' | 'secondary' | 'teal'> = {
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

export default function ManageApplicationsPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)
  const [jobTitle, setJobTitle] = useState('')

  useEffect(() => {
    if (!id) return
    // Fetch job details
    apiClient
      .get(API_ENDPOINTS.jobDetail(id))
      .then((res) => setJobTitle(res.data.title))
      .catch(() => {})

    // Fetch applications for this job
    apiClient
      .get<Application[]>(API_ENDPOINTS.applicationsForJob(id))
      .then((res) => setApplications(res.data || []))
      .finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <PageContainer>
        <PageHeader title='Manage applications' subtitle='Loading...' />
        <div className='grid gap-6 sm:grid-cols-2 lg:grid-cols-3'>
          {[1, 2, 3].map((i) => (
            <Card key={i} className='h-[160px]'>
              <CardContent className='p-0 pt-6'>
                <div className='h-8 w-1/3 bg-neutral-200 rounded-md mb-4' />
                <div className='h-4 w-full bg-neutral-200 rounded-md mb-2' />
                <div className='h-4 w-3/4 bg-neutral-200 rounded-md' />
              </CardContent>
            </Card>
          ))}
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <div className='flex items-center gap-2 mb-6'>
        <button
          onClick={() => navigate(`/jobs/${id}`)}
          className='text-sm font-medium text-[var(--primary)] hover:underline underline-offset-4 inline-flex items-center gap-1'
        >
          <ChevronLeft className='h-4 w-4' /> Back to job
        </button>
      </div>
      <PageHeader
        title={`Applications — ${jobTitle || 'Job #' + id}`}
        subtitle={`${applications.length} application(s) received`}
        actions={
          <Badge variant='outline' className='text-xs'>
            {applications.filter((a) => a.status === 'SUBMITTED').length} pending
          </Badge>
        }
      />
      {applications.length === 0 ? (
        <EmptyState
          title='No applications yet'
          description='No candidates have applied to this job yet.'
          icon={<Users className='h-10 w-10' />}
          iconVariant='primary'
        />
      ) : (
        <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
          {applications.map((app) => (
            <Card key={app.id} variant='elevated' className='overflow-hidden'>
              <div className='h-1 bg-gradient-to-r from-[var(--primary)] via-[var(--teal)] to-[var(--accent)]' />
              <CardHeader>
                <div className='flex items-start justify-between gap-2'>
                  <CardTitle className='text-base'>
                    {app.application_data?.full_name || `Candidate #${app.candidate_id}`}
                  </CardTitle>
                  <Badge variant={STATUS_VARIANT[app.status] || 'secondary'} className='text-[10px]'>
                    {STATUS_LABELS[app.status] || app.status}
                  </Badge>
                </div>
                <CardDescription className='text-xs'>
                  {app.application_data?.email || `Application #${app.id}`}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-2 pt-0'>
                <div className='flex items-center gap-2 text-sm text-[var(--text-muted)]'>
                  <Clock className='h-4 w-4' />
                  <span>{app.submitted_at ? new Date(app.submitted_at).toLocaleDateString() : 'Not submitted'}</span>
                </div>
                <div className='flex items-center gap-2 text-sm text-[var(--text-muted)]'>
                  <CheckCircle2 className='h-4 w-4' />
                  <span>Round {app.current_round}</span>
                </div>
                <Button
                  variant='outline'
                  size='sm'
                  className='w-full mt-2'
                  onClick={() => navigate(`/applications/${app.id}/status`)}
                >
                  Review applicant
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  )
}
