import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/contexts/auth'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { Button } from '@/components/ui/button'
import { toast } from '@/hooks/use-toast'
import { apiErrorMessage } from '@/lib/api-error'
import { rangeError, requiredText } from '@/lib/validate'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageContainer, PageHeader } from '@/components/ui/page-container'

const DOCUMENT_OPTIONS = [
  { value: 'id_proof', label: 'Identity proof' },
  { value: 'aadhaar', label: 'Aadhaar' },
  { value: 'pan', label: 'PAN' },
  { value: 'marksheet_10', label: 'Class 10 marksheet' },
  { value: 'marksheet_12', label: 'Class 12 marksheet' },
  { value: 'degree_certificate', label: 'Degree certificate' },
  { value: 'experience_letter', label: 'Experience letter' },
] as const

const EDUCATION_LEVELS = [
  { value: '', label: 'No minimum' },
  { value: 'class_10', label: 'Class 10' },
  { value: 'class_12', label: 'Class 12' },
  { value: 'diploma', label: 'Diploma' },
  { value: 'ug', label: 'Undergraduate' },
  { value: 'pg', label: 'Postgraduate' },
  { value: 'doctorate', label: 'Doctorate' },
]

type JobFormState = {
  title: string
  organization: string
  description: string
  responsibilities: string
  required_qualifications: string
  application_instructions: string
  required_documents: string[]
  min_education_level: string
  max_education_level: string
  min_graduation_year: string
  max_graduation_year: string
  min_marks_percentage: string
  min_cgpa: string
  backlog_allowed: boolean
  min_experience_years: string
  application_open_date: string
  application_deadline: string
  recruitment_rounds: string
}

const EMPTY_FORM: JobFormState = {
  title: '',
  organization: '',
  description: '',
  responsibilities: '',
  required_qualifications: '',
  application_instructions: '',
  required_documents: ['id_proof'],
  min_education_level: '',
  max_education_level: '',
  min_graduation_year: '',
  max_graduation_year: '',
  min_marks_percentage: '',
  min_cgpa: '',
  backlog_allowed: false,
  min_experience_years: '',
  application_open_date: '',
  application_deadline: '',
  recruitment_rounds: '1',
}

function textOrNull(value: string): string | null {
  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function numberOrNull(value: string): number | null {
  if (!value.trim()) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function toDateInput(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function parseDocuments(value: string | null | undefined): string[] {
  if (!value) return []
  const trimmed = value.trim()
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed)
      if (Array.isArray(parsed)) {
        return parsed.map((item) => String(item).trim()).filter(Boolean)
      }
    } catch {
      // Fall through to comma-separated parsing.
    }
  }
  return trimmed.split(',').map((item) => item.trim()).filter(Boolean)
}

export default function JobCreatePage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const [form, setForm] = useState<JobFormState>(EMPTY_FORM)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingJob, setLoadingJob] = useState(isEdit)
  const [generating, setGenerating] = useState(false)

  const generateCopy = async () => {
    const titleIssue = requiredText(form.title, 'Job title')
    if (titleIssue) {
      toast({ variant: 'warning', title: 'Add a job title first', description: titleIssue })
      return
    }
    setGenerating(true)
    try {
      const res = await apiClient.post(API_ENDPOINTS.jobGenerateCopy, {
        title: form.title,
        organization: form.organization || null,
        min_education_level: form.min_education_level || null,
        min_experience_years: form.min_experience_years ? Number(form.min_experience_years) : null,
        required_documents: form.required_documents,
      })
      setForm((current) => ({
        ...current,
        description: res.data.description || current.description,
        responsibilities: res.data.responsibilities || current.responsibilities,
        required_qualifications: res.data.required_qualifications || current.required_qualifications,
        application_instructions: res.data.application_instructions || current.application_instructions,
      }))
      toast({
        variant: res.data.source === 'model' ? 'success' : 'info',
        title: res.data.source === 'model' ? 'Description generated' : 'Draft written from the job details',
        description: res.data.source === 'model'
          ? 'Review the text, then save the job.'
          : 'No Gemini key is configured, so this draft uses the title, organization, and requirements you entered.',
      })
    } catch (err) {
      toast({ variant: 'error', title: 'Could not generate the posting', description: apiErrorMessage(err, 'Try again.') })
    } finally {
      setGenerating(false)
    }
  }
  const { user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (!id) return
    apiClient
      .get(API_ENDPOINTS.jobDetail(id))
      .then((res) => {
        const job = res.data
        setForm({
          title: job.title || '',
          organization: job.organization || '',
          description: job.description || '',
          responsibilities: job.responsibilities || '',
          required_qualifications: job.required_qualifications || '',
          application_instructions: job.application_instructions || '',
          required_documents: parseDocuments(job.required_documents),
          min_education_level: job.min_education_level || '',
          max_education_level: job.max_education_level || '',
          min_graduation_year: job.min_graduation_year?.toString() || '',
          max_graduation_year: job.max_graduation_year?.toString() || '',
          min_marks_percentage: job.min_marks_percentage?.toString() || '',
          min_cgpa: job.min_cgpa?.toString() || '',
          backlog_allowed: Boolean(job.backlog_allowed),
          min_experience_years: job.min_experience_years?.toString() || '',
          application_open_date: toDateInput(job.application_open_date),
          application_deadline: toDateInput(job.application_deadline),
          recruitment_rounds: String(job.recruitment_rounds || 1),
        })
      })
      .catch((err) => {
        setError(err.response?.data?.detail || 'Unable to load this job.')
      })
      .finally(() => setLoadingJob(false))
  }, [id])

  const toggleDocument = (value: string) => {
    setForm((current) => {
      const selected = current.required_documents.includes(value)
        ? current.required_documents.filter((item) => item !== value)
        : [...current.required_documents, value]
      return { ...current, required_documents: selected }
    })
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const issue =
      requiredText(form.title, 'Job title') ||
      rangeError(form.min_marks_percentage, 0, 100, 'Minimum marks') ||
      rangeError(form.min_cgpa, 0, 10, 'Minimum CGPA')
    if (
      form.application_open_date &&
      form.application_deadline &&
      form.application_deadline < form.application_open_date
    ) {
      setError('The deadline must be on or after the opening date.')
      toast({ variant: 'warning', title: 'Check the dates', description: 'The deadline must be on or after the opening date.' })
      return
    }
    if (issue) {
      setError(issue)
      toast({ variant: 'warning', title: 'Check the form', description: issue })
      return
    }
    setError('')
    setLoading(true)
    try {
      const payload = {
        title: form.title.trim(),
        organization: textOrNull(form.organization),
        description: textOrNull(form.description),
        responsibilities: textOrNull(form.responsibilities),
        required_qualifications: textOrNull(form.required_qualifications),
        application_instructions: textOrNull(form.application_instructions),
        required_documents: form.required_documents.join(', '),
        min_education_level: textOrNull(form.min_education_level),
        max_education_level: textOrNull(form.max_education_level),
        min_graduation_year: numberOrNull(form.min_graduation_year),
        max_graduation_year: numberOrNull(form.max_graduation_year),
        min_marks_percentage: numberOrNull(form.min_marks_percentage),
        min_cgpa: numberOrNull(form.min_cgpa),
        backlog_allowed: form.backlog_allowed,
        min_experience_years: numberOrNull(form.min_experience_years),
        application_open_date: form.application_open_date
          ? new Date(form.application_open_date).toISOString()
          : null,
        application_deadline: form.application_deadline
          ? new Date(form.application_deadline).toISOString()
          : null,
        recruitment_rounds: numberOrNull(form.recruitment_rounds) || 1,
      }
      if (isEdit && id) {
        await apiClient.patch(API_ENDPOINTS.jobDetail(id), payload)
        toast({ variant: 'success', title: 'Job updated' })
        navigate(`/jobs/${id}`)
      } else {
        const created = await apiClient.post(API_ENDPOINTS.jobs, {
          ...payload,
          status: 'draft',
        })
        toast({ variant: 'success', title: 'Draft saved' })
        navigate(`/jobs/${created.data.id}`)
      }
    } catch (err: unknown) {
      const message = apiErrorMessage(err, 'Unable to save this job.')
      setError(message)
      toast({ variant: 'error', title: 'Job was not saved', description: message })
    } finally {
      setLoading(false)
    }
  }

  if (!user || (user.role !== 'recruiter' && user.role !== 'admin')) {
    return (
      <PageContainer>
        <p className='text-[var(--danger)]'>Recruiter access required.</p>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title={isEdit ? 'Edit job posting' : 'Create a job posting'}
        subtitle='Set the role, the documents candidates must upload, and the screening rules.'
      />
      <Card>
        <CardHeader>
          <CardTitle>{isEdit ? 'Job details' : 'New draft'}</CardTitle>
          <CardDescription>
            {isEdit
              ? 'Saving updates the posting. Closing applications is done from the job page.'
              : 'The job stays a draft until you publish it. Candidates only see published jobs.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadingJob ? (
            <p className='text-sm text-[var(--text-muted)]'>Loading job...</p>
          ) : (
            <form onSubmit={handleSubmit} className='space-y-6'>
              <div className='grid gap-4 sm:grid-cols-2'>
                <div className='space-y-2 sm:col-span-2'>
                  <Label htmlFor='title'>Job title</Label>
                  <Input
                    id='title'
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='organization'>Organization</Label>
                  <Input
                    id='organization'
                    value={form.organization}
                    onChange={(e) => setForm({ ...form, organization: e.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='recruitment_rounds'>Recruitment rounds</Label>
                  <Input
                    id='recruitment_rounds'
                    type='number'
                    min={1}
                    value={form.recruitment_rounds}
                    onChange={(e) => setForm({ ...form, recruitment_rounds: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className='flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--primary-tint)] px-4 py-3'>
                <p className='text-sm text-[var(--text-body)]'>Write the posting yourself, or generate the description, responsibilities, qualifications, and instructions from the title and requirements.</p>
                <Button type='button' variant='outline' loading={generating} onClick={generateCopy}>
                  Generate
                </Button>
              </div>
              <FieldArea
                id='description'
                label='Job description'
                value={form.description}
                onChange={(value) => setForm({ ...form, description: value })}
              />
              <FieldArea
                id='responsibilities'
                label='Responsibilities'
                value={form.responsibilities}
                onChange={(value) => setForm({ ...form, responsibilities: value })}
              />
              <FieldArea
                id='required_qualifications'
                label='Required qualifications'
                value={form.required_qualifications}
                onChange={(value) => setForm({ ...form, required_qualifications: value })}
              />
              <FieldArea
                id='application_instructions'
                label='Application instructions'
                value={form.application_instructions}
                onChange={(value) => setForm({ ...form, application_instructions: value })}
              />

              <fieldset className='space-y-3'>
                <legend className='text-sm font-medium text-[var(--text-primary)]'>
                  Documents candidates must upload
                </legend>
                <div className='grid gap-2 sm:grid-cols-2'>
                  {DOCUMENT_OPTIONS.map((option) => (
                    <label
                      key={option.value}
                      className='flex items-center gap-2 rounded-[10px] border border-[var(--border)] px-3 py-2 text-sm'
                    >
                      <input
                        type='checkbox'
                        checked={form.required_documents.includes(option.value)}
                        onChange={() => toggleDocument(option.value)}
                      />
                      {option.label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className='grid gap-4 sm:grid-cols-2'>
                <LevelSelect
                  id='min_education_level'
                  label='Minimum education'
                  value={form.min_education_level}
                  onChange={(value) => setForm({ ...form, min_education_level: value })}
                />
                <LevelSelect
                  id='max_education_level'
                  label='Maximum education'
                  value={form.max_education_level}
                  onChange={(value) => setForm({ ...form, max_education_level: value })}
                />
                <div className='space-y-2'>
                  <Label htmlFor='min_graduation_year'>Earliest graduation year</Label>
                  <Input
                    id='min_graduation_year'
                    type='number'
                    value={form.min_graduation_year}
                    onChange={(e) => setForm({ ...form, min_graduation_year: e.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='max_graduation_year'>Latest graduation year</Label>
                  <Input
                    id='max_graduation_year'
                    type='number'
                    value={form.max_graduation_year}
                    onChange={(e) => setForm({ ...form, max_graduation_year: e.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='min_marks_percentage'>Minimum marks (%)</Label>
                  <Input
                    id='min_marks_percentage'
                    type='number'
                    min={0}
                    max={100}
                    step='0.01'
                    value={form.min_marks_percentage}
                    onChange={(e) => setForm({ ...form, min_marks_percentage: e.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='min_cgpa'>Minimum CGPA</Label>
                  <Input
                    id='min_cgpa'
                    type='number'
                    min={0}
                    step='0.01'
                    value={form.min_cgpa}
                    onChange={(e) => setForm({ ...form, min_cgpa: e.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='min_experience_years'>Minimum experience (years)</Label>
                  <Input
                    id='min_experience_years'
                    type='number'
                    min={0}
                    step='0.1'
                    value={form.min_experience_years}
                    onChange={(e) => setForm({ ...form, min_experience_years: e.target.value })}
                  />
                </div>
                <label className='flex items-center gap-2 self-end rounded-[10px] border border-[var(--border)] px-3 py-3 text-sm'>
                  <input
                    type='checkbox'
                    checked={form.backlog_allowed}
                    onChange={(e) => setForm({ ...form, backlog_allowed: e.target.checked })}
                  />
                  Backlogs are allowed
                </label>
                <div className='space-y-2'>
                  <Label htmlFor='application_open_date'>Applications open</Label>
                  <Input
                    id='application_open_date'
                    type='datetime-local'
                    value={form.application_open_date}
                    onChange={(e) => setForm({ ...form, application_open_date: e.target.value })}
                  />
                </div>
                <div className='space-y-2'>
                  <Label htmlFor='application_deadline'>Application deadline</Label>
                  <Input
                    id='application_deadline'
                    type='datetime-local'
                    value={form.application_deadline}
                    onChange={(e) => setForm({ ...form, application_deadline: e.target.value })}
                  />
                </div>
              </div>

              {error && <p className='text-sm text-[var(--danger)]'>{error}</p>}
              <div className='flex gap-3'>
                <Button type='submit' disabled={loading}>
                  {loading ? 'Saving...' : isEdit ? 'Save changes' : 'Save as draft'}
                </Button>
                <Button type='button' variant='outline' onClick={() => navigate(isEdit ? `/jobs/${id}` : '/jobs')}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </PageContainer>
  )
}

function FieldArea({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className='space-y-2'>
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        value={value}
        rows={4}
        onChange={(e) => onChange(e.target.value)}
        className='flex w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2'
      />
    </div>
  )
}

function LevelSelect({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className='space-y-2'>
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className='flex h-[44px] w-full rounded-[8px] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm'
      >
        {EDUCATION_LEVELS.map((level) => (
          <option key={level.value || 'none'} value={level.value}>
            {level.label}
          </option>
        ))}
      </select>
    </div>
  )
}
