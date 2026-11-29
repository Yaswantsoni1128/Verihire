import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/contexts/auth'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Building2, Calendar, Clock, Briefcase, Search, Plus, ArrowRight, LayoutGrid, List } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { PageContainer, PageHeader } from '@/components/ui/page-container'
import { apiErrorMessage } from '@/lib/api-error'

type Job = {
  id: number
  title: string
  organization: string | null
  description: string | null
  status: string
  min_education_level: string | null
  min_marks_percentage: number | null
  min_experience_years: number | null
  recruitment_rounds: number
  application_deadline: string | null
}

const STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  published: 'Published',
  closed: 'Closed',
  archived: 'Archived',
}

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'destructive' | 'secondary' | 'teal'> = {
  draft: 'secondary',
  published: 'success',
  closed: 'warning',
  archived: 'destructive',
}

export default function JobListPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [params] = useSearchParams()
  const [search, setSearch] = useState(params.get('q') || '')
  const [statusFilter, setStatusFilter] = useState('all')
  const [education, setEducation] = useState('all')
  const [experience, setExperience] = useState('all')
  const [view, setView] = useState<'grid' | 'list'>(() =>
    localStorage.getItem('job-list-view') === 'list' ? 'list' : 'grid',
  )

  useEffect(() => {
    localStorage.setItem('job-list-view', view)
  }, [view])

  useEffect(() => {
    setSearch(params.get('q') || '')
  }, [params])

  useEffect(() => {
    setLoadError('')
    apiClient
      .get<Job[]>(API_ENDPOINTS.jobs)
      .then((res) => setJobs(res.data))
      .catch((err) => setLoadError(apiErrorMessage(err, 'Jobs could not be loaded.')))
      .finally(() => setLoading(false))
  }, [])

  const isRecruiter = user?.role === 'recruiter' || user?.role === 'admin'

  const filteredJobs = useMemo(
    () =>
      jobs
        .filter((j) =>
          isRecruiter
            ? statusFilter === 'all'
              ? j.status !== 'archived'
              : j.status === statusFilter
            : j.status === 'published',
        )
        .filter((j) => j.title.toLowerCase().includes(search.toLowerCase()))
        .filter((j) => education === 'all' || j.min_education_level === education)
        .filter((j) => experience === 'all' || (j.min_experience_years ?? 0) >= Number(experience)),
    [jobs, isRecruiter, search, statusFilter, education, experience],
  )

  const educationOptions = [...new Set(jobs.map((job) => job.min_education_level).filter(Boolean))] as string[]

  if (loading) {
    return (
      <PageContainer>
        <PageHeader
          title={isRecruiter ? 'My job postings' : 'Available jobs'}
          subtitle={
            isRecruiter
              ? 'Manage your job postings and review applications.'
              : 'Browse open positions and apply.'
          }
        />
        <div className='grid gap-6 sm:grid-cols-2 lg:grid-cols-3'>
          {Array.from({ length: 6 }).map((_, i) => (
            <JobSkeletonCard key={i} />
          ))}
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <div className='grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]'>
      <aside className='h-fit rounded-xl border border-[var(--border)] bg-white p-4'>
        <p className='text-sm font-semibold'>Filters</p>
        <label className='mt-4 block text-xs font-medium text-[var(--text-muted)]'>Education</label>
        <select
          value={education}
          onChange={(e) => setEducation(e.target.value)}
          className='mt-1 h-10 w-full rounded-md border border-[var(--border)] px-2 text-sm'
        >
          <option value='all'>Any education</option>
          {educationOptions.map((level) => (
            <option key={level} value={level}>{level.replace(/_/g, ' ')}</option>
          ))}
        </select>
        <label className='mt-4 block text-xs font-medium text-[var(--text-muted)]'>Minimum experience</label>
        <select
          value={experience}
          onChange={(e) => setExperience(e.target.value)}
          className='mt-1 h-10 w-full rounded-md border border-[var(--border)] px-2 text-sm'
        >
          <option value='all'>Any</option>
          <option value='0'>0+ years</option>
          <option value='1'>1+ years</option>
          <option value='2'>2+ years</option>
          <option value='5'>5+ years</option>
        </select>
        <Button
          variant='outline'
          className='mt-4 w-full'
          onClick={() => {
            setEducation('all')
            setExperience('all')
            setSearch('')
            setStatusFilter('all')
          }}
        >
          Clear filters
        </Button>
      </aside>
      <div>
      <PageHeader
        title={isRecruiter ? 'My job postings' : 'Available jobs'}
        subtitle={
          isRecruiter
            ? 'Manage your job postings and review applications.'
            : 'Browse open positions and apply.'
        }
        actions={
          <div className='flex flex-wrap gap-3 items-center'>
            <div className='relative w-full sm:w-auto'>
              <Search className='absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)]' />
              <Input
                placeholder='Search jobs by title'
                className='w-full sm:w-[280px] pl-10'
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {isRecruiter && (
              <>
                <select
                  aria-label='Filter by status'
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className='h-[44px] rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm'
                >
                  <option value='all'>All statuses</option>
                  <option value='draft'>Draft</option>
                  <option value='published'>Published</option>
                  <option value='closed'>Closed</option>
                </select>
                <Button onClick={() => navigate('/jobs/create')} className='px-5'>
                  <Plus className='h-4 w-4 mr-2' />
                  Create job
                </Button>
              </>
            )}
          </div>
        }
      />
      {loadError ? (
        <div className='rounded-xl border border-[var(--danger)] bg-[var(--danger-tint)] p-4 text-sm'>
          <p>{loadError}</p>
          <Button className='mt-3' variant='outline' onClick={() => window.location.reload()}>Try again</Button>
        </div>
      ) : filteredJobs.length === 0 ? (
        <EmptyState
          title={isRecruiter ? 'No jobs posted yet' : 'No jobs available'}
          description={
            isRecruiter
              ? 'Create your first job posting to start receiving applications.'
              : 'There are no open positions matching your search at the moment.'
          }
          icon={<Briefcase className='h-10 w-10' />}
          iconVariant='primary'
          action={
            isRecruiter ? (
              <Button onClick={() => navigate('/jobs/create')}>
                <Plus className='h-4 w-4 mr-2' />
                Create job posting
              </Button>
            ) : (
              <Button variant='outline' onClick={() => setSearch('')}>
                Clear search
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
            <p className='text-sm text-[var(--text-muted)]'>
              {filteredJobs.length} {filteredJobs.length === 1 ? 'job' : 'jobs'}
            </p>
            <div className='inline-flex rounded-[10px] border border-[var(--border)] bg-[var(--surface)] p-1' role='group' aria-label='Job layout'>
              <button
                type='button'
                aria-pressed={view === 'grid'}
                onClick={() => setView('grid')}
                className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-sm font-medium ${
                  view === 'grid'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <LayoutGrid className='h-4 w-4' />
                Grid
              </button>
              <button
                type='button'
                aria-pressed={view === 'list'}
                onClick={() => setView('list')}
                className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-sm font-medium ${
                  view === 'list'
                    ? 'bg-[var(--primary)] text-white'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <List className='h-4 w-4' />
                List
              </button>
            </div>
          </div>
          {view === 'grid' ? (
            <div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-3'>
              {filteredJobs.map((job) => (
                <JobCard key={job.id} job={job} onClick={() => navigate(`/jobs/${job.id}`)} />
              ))}
            </div>
          ) : (
            <div className='flex flex-col gap-3'>
              {filteredJobs.map((job) => (
                <JobListRow key={job.id} job={job} onClick={() => navigate(`/jobs/${job.id}`)} />
              ))}
            </div>
          )}
        </>
      )}
      </div>
      </div>
    </PageContainer>
  )
}

function JobSkeletonCard() {
  return (
    <Card className='h-[300px] overflow-hidden'>
      <CardContent className='p-6'>
        <div className='flex items-start justify-between mb-4'>
          <Skeleton width='80px' height='22px' className='rounded-full' />
          <Skeleton width='30px' height='14px' />
        </div>
        <Skeleton width='100%' height='20px' className='mb-2' />
        <Skeleton width='60%' height='14px' className='mb-4' />
        <Skeleton width='100%' height='40px' className='mb-4' />
        <div className='space-y-2 mb-4'>
          <Skeleton width='70%' height='12px' />
          <Skeleton width='50%' height='12px' />
        </div>
        <Skeleton width='100%' height='36px' className='rounded-[8px]' />
      </CardContent>
    </Card>
  )
}

function JobCard({
  job,
  onClick,
}: {
  job: Job
  onClick: () => void
}) {
  const label = STATUS_LABELS[job.status] || job.status
  const variant = STATUS_VARIANT[job.status] || 'secondary'
  const organization = job.organization
  const hasOrg = Boolean(organization && organization.trim())

  return (
    <Card
      variant='elevated'
      className='h-full group cursor-pointer transition-all duration-300 hover:border-[var(--primary)]/40 hover:shadow-[var(--glow)] hover:-translate-y-1 overflow-hidden'
      onClick={onClick}
      role='button'
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onClick()
      }}
    >
      <div className='h-1.5 bg-gradient-to-r from-[var(--primary)] via-[var(--teal)] to-[var(--accent)]' />
      <CardContent className='p-6 h-full flex flex-col'>
        <div className='flex items-start justify-between gap-2 mb-3'>
          <Badge variant={variant} className='w-fit'>
            {label}
          </Badge>
          <span className='ml-auto text-[10px] text-[var(--text-muted)] font-medium'>
            #{job.id}
          </span>
        </div>
        <h3 className='text-lg font-bold leading-tight text-[var(--text-primary)] mb-2 line-clamp-2 group-hover:text-[var(--primary)] transition-colors'>
          {job.title}
        </h3>
        {hasOrg && (
          <div className='flex items-center gap-1.5 mb-3 text-sm text-[var(--text-muted)]'>
            <Building2 className='h-4 w-4 text-[var(--teal)]' />
            <span className='truncate' title={organization ?? ''}>
              {organization}
            </span>
          </div>
        )}
        <p className='text-sm text-[var(--text-muted)] leading-relaxed mb-4 line-clamp-3 flex-1'>
          {job.description || 'No description provided.'}
        </p>
        <div className='space-y-1.5 mb-5'>
          {job.min_education_level && (
            <div className='flex items-center gap-2 text-xs text-[var(--text-muted)]'>
              <Calendar className='h-3.5 w-3.5 text-[var(--primary)]' />
              <span>Min education: {job.min_education_level}</span>
            </div>
          )}
          {job.min_marks_percentage != null && (
            <div className='flex items-center gap-2 text-xs text-[var(--text-muted)]'>
              <Briefcase className='h-3.5 w-3.5 text-[var(--teal)]' />
              <span>Min marks: {job.min_marks_percentage}%</span>
            </div>
          )}
          {job.min_experience_years != null && (
            <div className='flex items-center gap-2 text-xs text-[var(--text-muted)]'>
              <Clock className='h-3.5 w-3.5 text-[var(--accent)]' />
              <span>Min experience: {job.min_experience_years} yrs</span>
            </div>
          )}
        </div>
        <Button
          variant='secondary'
          className='w-full group-hover:bg-[var(--primary)] group-hover:text-white transition-all duration-300'
          size='sm'
          onClick={(e) => { e.stopPropagation(); onClick() }}
        >
          View details
          <ArrowRight className='h-4 w-4 ml-2' />
        </Button>
      </CardContent>
    </Card>
  )
}

function JobListRow({ job, onClick }: { job: Job; onClick: () => void }) {
  const label = STATUS_LABELS[job.status] || job.status
  const variant = STATUS_VARIANT[job.status] || 'secondary'
  const education = job.min_education_level?.replace(/_/g, ' ')

  return (
    <article
      className='flex cursor-pointer flex-col gap-3 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center'
      onClick={onClick}
      role='button'
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onClick()
      }}
    >
      <div className='min-w-0 flex-1'>
        <div className='flex flex-wrap items-center gap-2'>
          <Badge variant={variant}>{label}</Badge>
          <span className='text-xs text-[var(--text-muted)]'>#{job.id}</span>
        </div>
        <h3 className='mt-2 text-lg font-bold text-[var(--text-primary)]'>{job.title}</h3>
        <p className='mt-1 line-clamp-2 text-sm text-[var(--text-muted)]'>
          {job.organization || 'Organization not listed'}
          {job.description ? ` · ${job.description}` : ''}
        </p>
        <div className='mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]'>
          {education && <span>Education: {education}</span>}
          {job.min_marks_percentage != null && <span>Marks: {job.min_marks_percentage}%</span>}
          {job.min_experience_years != null && <span>Experience: {job.min_experience_years} yrs</span>}
          {job.application_deadline && (
            <span>Deadline: {new Date(job.application_deadline).toLocaleDateString()}</span>
          )}
        </div>
      </div>
      <Button
        variant='secondary'
        size='sm'
        className='shrink-0'
        onClick={(e) => {
          e.stopPropagation()
          onClick()
        }}
      >
        View details
        <ArrowRight className='ml-2 h-4 w-4' />
      </Button>
    </article>
  )
}
