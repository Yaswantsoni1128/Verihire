import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/auth'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Link } from 'react-router-dom'
import { ChevronLeft, CheckCircle2 } from 'lucide-react'
import { isJobSaved, toggleSavedJob } from '@/lib/saved-jobs'
import { toast } from '@/hooks/use-toast'
import { apiErrorMessage } from '@/lib/api-error'

type Job = {
  id: number
  title: string
  organization: string | null
  description: string | null
  responsibilities: string | null
  required_qualifications: string | null
  required_documents: string | null
  application_instructions: string | null
  min_education_level: string | null
  max_education_level: string | null
  min_graduation_year: number | null
  max_graduation_year: number | null
  min_marks_percentage: number | null
  min_cgpa: number | null
  backlog_allowed: boolean
  min_experience_years: number | null
  application_open_date: string | null
  application_deadline: string | null
  recruitment_rounds: number
  status: string
  created_by: number | null
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  published: 'Published',
  closed: 'Closed',
  archived: 'Archived',
}

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  draft: 'secondary',
  published: 'success',
  closed: 'warning',
  archived: 'destructive',
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [job, setJob] = useState<Job | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [acting, setActing] = useState(false)
  const [applyOpen, setApplyOpen] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!id || !user?.id) return
    setSaved(isJobSaved(user.id, Number(id)))
  }, [id, user?.id])

  useEffect(() => {
    if (!id) return
    apiClient
      .get(API_ENDPOINTS.jobDetail(id))
      .then((res) => setJob(res.data))
      .catch(() => setError('Unable to load job details.'))
      .finally(() => setLoading(false))
  }, [id])

  const isRecruiter = user?.role === 'recruiter' || user?.role === 'admin'
  const isOwner = Boolean(isRecruiter && job && (job.created_by === user?.id || user?.role === 'admin'))
  const canApply = user?.role === 'candidate' && job?.status === 'published'

  const runAction = async (action: () => Promise<void>) => {
    setActionError('')
    setActing(true)
    try {
      await action()
    } catch (err: any) {
      const message = apiErrorMessage(err, 'That action could not be completed.')
      setActionError(message)
      toast({ variant: 'error', title: 'Action failed', description: message })
    } finally {
      setActing(false)
    }
  }

  if (loading) return <div className='p-8'>Loading job...</div>
  if (error || !job) return <div className='p-8 text-[var(--danger)]'>{error}</div>

  const statusLabel = STATUS_LABELS[job.status] || job.status
  const statusVariant = STATUS_VARIANT[job.status] || 'secondary'

  const documents = (job.required_documents || '')
    .split(',')
    .map((d) => d.trim())
    .filter(Boolean)

  return (
    <div className='max-w-[1200px] mx-auto py-6 px-4 sm:px-6 lg:p-8 space-y-6'>
      <div className='flex items-center gap-3'>
        <Link to='/jobs' className='text-sm font-medium text-[var(--primary)] hover:underline underline-offset-4 inline-flex items-center gap-1'>
          <ChevronLeft className='h-4 w-4' /> Back to jobs
        </Link>
      </div>

      <div className='lg:grid lg:grid-cols-12 gap-8'>
        <div className='lg:col-span-7 space-y-6'>
          <Card>
            <CardHeader>
              <div className='flex items-start justify-between gap-2'>
                <div>
                  <CardTitle>{job.title}</CardTitle>
                  <CardDescription className='text-[var(--text-muted)]'>
                    {job.organization || ''}
                  </CardDescription>
                </div>
                <Badge variant={statusVariant} className='w-fit'>
                  {statusLabel}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className='space-y-4 pt-0'>
              {job.description && (
                <div>
                  <h4 className='text-sm font-semibold text-[var(--text-primary)] mb-2'>Description</h4>
                  <p className='text-sm text-[var(--text-muted)] leading-relaxed'>{job.description}</p>
                </div>
              )}
              {job.responsibilities && (
                <div>
                  <h4 className='text-sm font-semibold text-[var(--text-primary)] mb-2'>Responsibilities</h4>
                  <p className='text-sm text-[var(--text-muted)] leading-relaxed'>{job.responsibilities}</p>
                </div>
              )}
              {job.required_qualifications && (
                <div>
                  <h4 className='text-sm font-semibold text-[var(--text-primary)] mb-2'>Required qualifications</h4>
                  <p className='text-sm text-[var(--text-muted)] leading-relaxed'>{job.required_qualifications}</p>
                </div>
              )}
              {documents.length > 0 && (
                <div>
                  <h4 className='text-sm font-semibold text-[var(--text-primary)] mb-2'>Required documents</h4>
                  <ul className='space-y-2 text-sm'>
                    {documents.map((doc, i) => (
                      <li key={i} className='flex items-center gap-2 text-[var(--text-muted)]'>
                        <CheckCircle2 className='h-3.5 w-3.5 text-[var(--success)]' />
                        <span className='capitalize'>{doc.replace(/_/g, ' ')}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {job.application_instructions && (
                <div>
                  <h4 className='text-sm font-semibold text-[var(--text-primary)] mb-2'>How to apply</h4>
                  <p className='text-sm text-[var(--text-muted)] leading-relaxed'>{job.application_instructions}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className='lg:col-span-5'>
          <Card className='lg:sticky lg:top-8'>
            <CardHeader>
              <CardTitle className='text-lg'>Application summary</CardTitle>
            </CardHeader>
            <CardContent className='space-y-4 pt-0'>
              <Badge variant={statusVariant} className='w-fit mb-1'>
                {statusLabel}
              </Badge>
              <div className='space-y-3 text-sm'>
                <div className='flex justify-between items-start border-b border-[var(--border)] pb-2'>
                  <span className='text-[var(--text-muted)]'>Organization</span>
                  <span className='text-[var(--text-primary)] font-medium truncate' title={job.organization || ''}>
                    {job.organization || '—'}
                  </span>
                </div>
                <div className='flex justify-between items-start border-b border-[var(--border)] pb-2'>
                  <span className='text-[var(--text-muted)]'>Recruitment rounds</span>
                  <span className='text-[var(--text-primary)] font-medium'>{job.recruitment_rounds}</span>
                </div>
                {job.min_education_level && (
                  <div className='flex justify-between items-start border-b border-[var(--border)] pb-2'>
                    <span className='text-[var(--text-muted)]'>Min education</span>
                    <span className='text-[var(--text-primary)] font-medium'>{job.min_education_level}</span>
                  </div>
                )}
                {job.min_marks_percentage != null && (
                  <div className='flex justify-between items-start border-b border-[var(--border)] pb-2'>
                    <span className='text-[var(--text-muted)]'>Min marks</span>
                    <span className='text-[var(--text-primary)] font-medium'>{job.min_marks_percentage}%</span>
                  </div>
                )}
                {job.min_experience_years != null && (
                  <div className='flex justify-between items-start border-b border-[var(--border)] pb-2'>
                    <span className='text-[var(--text-muted)]'>Min experience</span>
                    <span className='text-[var(--text-primary)] font-medium'>{job.min_experience_years} yrs</span>
                  </div>
                )}
                {job.application_deadline && (
                  <div className='flex justify-between items-start pb-2'>
                    <span className='text-[var(--text-muted)]'>Deadline</span>
                    <span className='text-[var(--text-primary)] font-medium'>
                      {new Date(job.application_deadline).toLocaleDateString()}
                    </span>
                  </div>
                )}
              </div>
              {canApply && (
                <Button onClick={() => setApplyOpen(true)} className='w-full' size='lg'>
                  Apply now
                </Button>
              )}
              {user && (
                <Button
                  variant='outline'
                  className='w-full'
                  onClick={() => setSaved(toggleSavedJob(user.id, Number(id)))}
                >
                  {saved ? 'Saved' : 'Save job'}
                </Button>
              )}
              {!isRecruiter && job.status !== 'published' && (
                <Button variant='outline' disabled className='w-full' size='lg'>
                  Applications not open
                </Button>
              )}
              {actionError && <p className='text-sm text-[var(--danger)]'>{actionError}</p>}
              {isOwner && job.status === 'draft' && (
                <Button
                  disabled={acting}
                  onClick={() =>
                    runAction(async () => {
                      const res = await apiClient.post(API_ENDPOINTS.jobPublish(id!))
                      setJob(res.data)
                      toast({ variant: 'success', title: 'Job published' })
                    })
                  }
                  className='w-full'
                  size='lg'
                >
                  Publish job
                </Button>
              )}
              {isOwner && (job.status === 'draft' || job.status === 'published') && (
                <Button
                  variant='outline'
                  disabled={acting}
                  onClick={() => navigate(`/jobs/${id}/edit`)}
                  className='w-full'
                >
                  Edit job
                </Button>
              )}
              {isOwner && job.status === 'published' && (
                <Button
                  variant='outline'
                  disabled={acting}
                  onClick={() =>
                    runAction(async () => {
                      const res = await apiClient.patch(API_ENDPOINTS.jobDetail(id!), {
                        status: 'closed',
                      })
                      setJob(res.data)
                      toast({ variant: 'success', title: 'Applications closed' })
                    })
                  }
                  className='w-full'
                >
                  Close applications
                </Button>
              )}
              {isOwner && job.status !== 'published' && (
                <Button
                  variant='destructive'
                  disabled={acting}
                  onClick={() =>
                    runAction(async () => {
                      if (!window.confirm('Delete this job? This cannot be undone.')) return
                      await apiClient.delete(API_ENDPOINTS.jobDetail(id!))
                      toast({ variant: 'success', title: 'Job deleted' })
                      navigate('/jobs')
                    })
                  }
                  className='w-full'
                >
                  Delete job
                </Button>
              )}
              {isOwner && (
                <Button variant='outline' onClick={() => navigate(`/jobs/${id}/manage`)} className='w-full'>
                  Manage applications
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      {applyOpen && (
        <div className='fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4' onClick={() => setApplyOpen(false)}>
          <div className='w-full max-w-lg rounded-xl bg-white p-6 shadow-xl' onClick={(event) => event.stopPropagation()}>
            <div className='flex items-start justify-between gap-3'>
              <h2 className='text-lg font-semibold'>Apply: {job.title}</h2>
              <button type='button' className='text-sm text-[var(--text-muted)]' onClick={() => setApplyOpen(false)}>Close</button>
            </div>
            <p className='mt-3 text-sm leading-6 text-[var(--text-muted)]'>
              The application form collects your name, contact, PAN, Aadhaar, education, and the documents this job requires. Those files are what the verification path reads. Certificate authenticity is still a separate check and is not run here.
            </p>
            <div className='mt-5 flex justify-end gap-2'>
              <Button variant='outline' onClick={() => setApplyOpen(false)}>Cancel</Button>
              <Button onClick={() => navigate(`/jobs/${id}/apply`)}>Continue</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
