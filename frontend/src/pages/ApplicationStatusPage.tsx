import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { useAuth } from '@/contexts/auth'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { PageContainer } from '@/components/ui/page-container'
import { toast } from '@/hooks/use-toast'
import { apiErrorMessage } from '@/lib/api-error'
import { ChevronLeft } from 'lucide-react'
import { VerificationPipeline } from '@/components/verification-pipeline'

type Application = {
  id: number
  status: string
  submitted_at: string | null
  current_round: number
  job_id: number
  candidate_id: number
  application_data?: {
    full_name?: string
    email?: string
    phone?: string
    education?: Array<{
      level?: string
      institution?: string
      completion_year?: number | string
      percentage?: number | string
    }>
  } | null
}

type Comparison = {
  field_name: string
  matched: number | boolean
  extracted_value: string | null
  form_value: string | null
  similarity_score: number | null
}

type Verification = {
  status: string
  overall_outcome: string | null
  error_message?: string | null
  field_comparisons?: Comparison[]
}

type DocumentRow = {
  id: number
  file_name: string
  category: string | null
  status: string
}

const STATUS_LABEL: Record<string, string> = {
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

const CANDIDATE_COPY: Record<string, string> = {
  DRAFT: 'This application is still a draft.',
  SUBMITTED: 'We received your application and queued the document check.',
  PROCESSING: 'Your documents are being read and compared with the form.',
  ACTION_REQUIRED: 'The reviewer needs a clearer document or a missing file.',
  MANUAL_REVIEW: 'A recruiter is reviewing this application. A matching field is not proof that a certificate is genuine.',
  ELIGIBILITY_CHECK: 'Your details are being compared with the job requirements.',
  SCREENING_PASSED: 'You passed the screening checks for this job.',
  SCREENING_FAILED: 'This application did not meet the screening checks.',
  INTERVIEW_INVITED: 'The recruiter has invited you to interview.',
  INTERVIEW_SCHEDULED: 'Your interview is scheduled.',
  REJECTED: 'This application was not selected.',
  WITHDRAWN: 'You withdrew this application.',
}

const RECRUITER_COPY: Record<string, string> = {
  DRAFT: 'The candidate has not submitted this application.',
  SUBMITTED: 'Submitted. The document check has not finished moving this case.',
  PROCESSING: 'Document check is in progress.',
  ACTION_REQUIRED: 'Waiting on the candidate to replace or add a document.',
  MANUAL_REVIEW: 'Needs a person to read the documents. OCR could not confirm the typed details.',
  ELIGIBILITY_CHECK: 'Ready for the eligibility rules on this job.',
  SCREENING_PASSED: 'Screening passed. You can invite the candidate to interview.',
  SCREENING_FAILED: 'Screening failed. You can reject the application or send it back for review.',
  INTERVIEW_INVITED: 'Interview invite has been recorded.',
  INTERVIEW_SCHEDULED: 'Interview is scheduled.',
  REJECTED: 'This application is closed as rejected.',
  WITHDRAWN: 'The candidate withdrew.',
}

const NEXT_ACTIONS: Record<string, { status: string; label: string }[]> = {
  SUBMITTED: [{ status: 'PROCESSING', label: 'Mark as processing' }],
  PROCESSING: [
    { status: 'MANUAL_REVIEW', label: 'Send to review' },
    { status: 'ELIGIBILITY_CHECK', label: 'Check eligibility' },
    { status: 'ACTION_REQUIRED', label: 'Ask for a document' },
  ],
  MANUAL_REVIEW: [
    { status: 'ELIGIBILITY_CHECK', label: 'Check eligibility' },
    { status: 'ACTION_REQUIRED', label: 'Ask for a document' },
    { status: 'SCREENING_FAILED', label: 'Fail screening' },
  ],
  ELIGIBILITY_CHECK: [
    { status: 'SCREENING_PASSED', label: 'Pass screening' },
    { status: 'SCREENING_FAILED', label: 'Fail screening' },
    { status: 'MANUAL_REVIEW', label: 'Send back to review' },
  ],
  SCREENING_PASSED: [
    { status: 'INTERVIEW_INVITED', label: 'Invite to interview' },
    { status: 'SCREENING_FAILED', label: 'Fail screening' },
  ],
  SCREENING_FAILED: [
    { status: 'REJECTED', label: 'Reject application' },
    { status: 'MANUAL_REVIEW', label: 'Send back to review' },
  ],
  INTERVIEW_INVITED: [{ status: 'REJECTED', label: 'Reject application' }],
}

const FIELD_LABEL: Record<string, string> = {
  full_name: 'Full name',
  pan_number: 'PAN',
  aadhaar_number: 'Aadhaar',
}

const INTERNAL_FIELDS = new Set(['_ocr_empty', 'raw_text'])

function badgeVariant(status: string): 'success' | 'warning' | 'destructive' | 'secondary' {
  if (['SCREENING_PASSED', 'INTERVIEW_INVITED', 'INTERVIEW_SCHEDULED'].includes(status)) return 'success'
  if (['REJECTED', 'SCREENING_FAILED'].includes(status)) return 'destructive'
  if (['ACTION_REQUIRED', 'MANUAL_REVIEW'].includes(status)) return 'warning'
  return 'secondary'
}

function isMatched(value: number | boolean) {
  return value === true || value === 1
}

function fieldFlag(row: Comparison): { ok: boolean; label: string } {
  const percent = Math.round(Number(row.similarity_score ?? 0) * 100)
  if (isMatched(row.matched)) return { ok: true, label: `Matches ${percent}%` }
  if (!row.extracted_value) return { ok: false, label: 'Flagged · not read from the file (0%)' }
  if (!row.form_value) return { ok: false, label: 'Flagged · not entered on the form' }
  return { ok: false, label: `Flagged · ${percent}% is below the 80% rule` }
}

export default function ApplicationStatusPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [application, setApplication] = useState<Application | null>(null)
  const [jobTitle, setJobTitle] = useState('')
  const [verification, setVerification] = useState<Verification | null>(null)
  const [documents, setDocuments] = useState<DocumentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)

  const isStaff = user?.role === 'recruiter' || user?.role === 'admin' || user?.role === 'reviewer'

  const load = () => {
    if (!id) return
    setLoading(true)
    Promise.all([
      apiClient.get<Application>(API_ENDPOINTS.applicationDetail(id)),
      apiClient.get<Verification>(API_ENDPOINTS.applicationVerification(id)).catch(() => null),
      apiClient.get<DocumentRow[]>(API_ENDPOINTS.applicationDocuments(id)).catch(() => ({ data: [] })),
    ])
      .then(async ([appRes, verifyRes, docRes]) => {
        setApplication(appRes.data)
        setVerification(verifyRes?.data ?? null)
        setDocuments(docRes.data || [])
        const job = await apiClient.get(API_ENDPOINTS.jobDetail(appRes.data.job_id)).catch(() => null)
        setJobTitle(job?.data?.title || '')
      })
      .catch(() => setApplication(null))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const transition = async (toStatus: string, reason?: string) => {
    setActing(true)
    try {
      await apiClient.post(API_ENDPOINTS.applicationTransition(id!), {
        to_status: toStatus,
        reason: reason || `Recruiter set status to ${STATUS_LABEL[toStatus] || toStatus}`,
      })
      toast({ variant: 'success', title: 'Status updated', description: STATUS_LABEL[toStatus] || toStatus })
      load()
    } catch (err: any) {
      toast({
        title: 'Could not update status',
        variant: 'error',
        description: apiErrorMessage(err),
      })
    } finally {
      setActing(false)
    }
  }

  const runEligibility = async () => {
    setActing(true)
    try {
      const res = await apiClient.post(API_ENDPOINTS.applicationEligibility(id!))
      toast({
        variant: 'success',
        title: 'Eligibility checked',
        description: `Result: ${res.data.overall_result || 'recorded'}`,
      })
      load()
    } catch (err: any) {
      toast({
        title: 'Eligibility check failed',
        variant: 'error',
        description: apiErrorMessage(err),
      })
    } finally {
      setActing(false)
    }
  }

  const withdraw = async () => {
    if (!window.confirm('Withdraw this application? You can apply again only if this one is withdrawn.')) return
    setActing(true)
    try {
      await apiClient.post(`/applications/${id}/withdraw`)
      toast({ variant: 'success', title: 'Application withdrawn' })
      load()
    } catch (err: any) {
      toast({
        title: 'Could not withdraw',
        variant: 'error',
        description: apiErrorMessage(err),
      })
    } finally {
      setActing(false)
    }
  }

  if (loading) {
    return (
      <PageContainer>
        <p className='text-sm text-[var(--text-muted)]'>Loading application...</p>
      </PageContainer>
    )
  }
  if (!application) {
    return (
      <PageContainer>
        <p className='text-sm text-[var(--danger)]'>Application not found.</p>
      </PageContainer>
    )
  }

  const person = application.application_data?.full_name || `Candidate #${application.candidate_id}`
  const comparisons = (verification?.field_comparisons || []).filter(
    (row) => !INTERNAL_FIELDS.has(row.field_name),
  )
  const unreadable = (verification?.field_comparisons || []).some((row) => row.field_name === '_ocr_empty')
  const matchedCount = comparisons.filter((row) => isMatched(row.matched)).length
  const flagged = comparisons.filter((row) => !isMatched(row.matched))
  const matchPercent = comparisons.length ? Math.round((matchedCount / comparisons.length) * 100) : 0
  const canFailScreening = (NEXT_ACTIONS[application.status] || []).some((action) => action.status === 'SCREENING_FAILED')
  const actions = NEXT_ACTIONS[application.status] || []
  const backHref = isStaff ? `/jobs/${application.job_id}/manage` : '/applications'
  const backLabel = isStaff ? 'Back to applicants' : 'Back to my applications'

  return (
    <PageContainer>
      <Link to={backHref} className='mb-4 inline-flex items-center gap-1 text-sm font-medium text-[var(--primary)]'>
        <ChevronLeft className='h-4 w-4' /> {backLabel}
      </Link>

      <section className='rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6'>
        <div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
          <div className='min-w-0'>
            <p className='text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]'>
              {isStaff ? 'Applicant review' : 'Your application'}
            </p>
            <h1 className='mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl'>
              {isStaff ? person : jobTitle || `Job #${application.job_id}`}
            </h1>
            <p className='mt-1 text-sm text-[var(--text-muted)]'>
              {isStaff
                ? `${jobTitle || `Job #${application.job_id}`} · Application #${application.id}`
                : `Application #${application.id}`}
              {application.submitted_at
                ? ` · Submitted ${new Date(application.submitted_at).toLocaleDateString()}`
                : ''}
            </p>
          </div>
          <Badge variant={badgeVariant(application.status)} className='w-fit'>
            {STATUS_LABEL[application.status] || application.status}
          </Badge>
        </div>
        <p className='mt-4 rounded-[12px] bg-[var(--primary-tint)] px-4 py-3 text-sm leading-6 text-[var(--text-body)]'>
          {isStaff
            ? RECRUITER_COPY[application.status] || 'Review the form, files, and field comparison below.'
            : CANDIDATE_COPY[application.status] || 'Status updated.'}
        </p>
      </section>

      <div className='mt-4'>
        <VerificationPipeline status={application.status} outcome={verification?.overall_outcome} />
      </div>

      <div className='mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]'>
        <div className='space-y-4'>
          <section className='rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5'>
            <h2 className='text-base font-semibold'>Details entered</h2>
            <dl className='mt-3 grid gap-3 sm:grid-cols-2'>
              <Info label='Name' value={application.application_data?.full_name} />
              <Info label='Email' value={application.application_data?.email} />
              <Info label='Phone' value={application.application_data?.phone} />
              <Info label='Round' value={String(application.current_round)} />
            </dl>
            {(application.application_data?.education || []).length > 0 && (
              <ul className='mt-4 space-y-2'>
                {application.application_data?.education?.map((row, index) => (
                  <li key={index} className='rounded-[10px] bg-[var(--background)] px-3 py-2 text-sm'>
                    <span className='font-medium'>{(row.level || 'Education').replace(/_/g, ' ')}</span>
                    {row.institution ? ` · ${row.institution}` : ''}
                    {row.completion_year ? ` · ${row.completion_year}` : ''}
                    {row.percentage ? ` · ${row.percentage}%` : ''}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className='rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5'>
            <h2 className='text-base font-semibold'>Document check</h2>
            <p className='mt-1 text-sm text-[var(--text-muted)]'>
              Outcome: {verification?.overall_outcome?.replace(/_/g, ' ') || 'not available yet'}
              {comparisons.length > 0 ? ` · ${matchedCount} of ${comparisons.length} fields matched (${matchPercent}%)` : ''}
            </p>
            <p className='mt-1 text-xs text-[var(--text-muted)]'>A field matches only when the typed value and the value read from the file score at least 80%.</p>
            {unreadable && (
              <div className='mt-3 rounded-[10px] border border-[var(--danger)] bg-[var(--danger-tint)] px-3 py-3 text-sm text-[var(--danger)]'>
                <p className='font-semibold'>OCR failed to read at least one file.</p>
                <p className='mt-1'>
                  {comparisons.length > 0
                    ? `No text came back from that file. ${matchedCount} of ${comparisons.length} identity fields matched (${matchPercent}%). Fields with no reading are flagged at 0%.`
                    : 'No text came back from that file. Nothing could be compared, so the match rate is 0%.'}
                  {' '}The form was not confirmed. This is not proof the file is fake, and it is not proof it is genuine.
                </p>
              </div>
            )}
            {!unreadable && flagged.length > 0 && (
              <div className='mt-3 rounded-[10px] border border-[var(--danger)] bg-[var(--danger-tint)] px-3 py-3 text-sm text-[var(--danger)]'>
                <p className='font-semibold'>{flagged.length} field{flagged.length === 1 ? '' : 's'} flagged.</p>
                <p className='mt-1'>
                  {matchedCount} of {comparisons.length} fields met the 80% rule ({matchPercent}%). The flagged rows are below that rule or were not found in the file.
                </p>
              </div>
            )}
            {verification?.status === 'FAILED' && (
              <p className='mt-3 text-sm font-medium text-[var(--danger)]'>
                {verification.error_message || 'The check failed before a comparison could be saved.'}
              </p>
            )}
            {comparisons.length > 0 ? (
              <ul className='mt-4 divide-y divide-[var(--border)]'>
                {comparisons.map((row, index) => {
                  const flag = fieldFlag(row)
                  return (
                    <li key={index} className='flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between'>
                      <div>
                        <p className='text-sm font-medium'>{FIELD_LABEL[row.field_name] || row.field_name.replace(/_/g, ' ')}</p>
                        <p className='text-xs text-[var(--text-muted)]'>
                          Entered: {row.form_value || '—'} · Read from file: {row.extracted_value || '—'}
                        </p>
                      </div>
                      <span className={flag.ok ? 'text-sm font-semibold text-[var(--success)]' : 'text-sm font-semibold text-[var(--danger)]'}>
                        {flag.label}
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              !unreadable && (
                <p className='mt-3 text-sm text-[var(--text-muted)]'>
                  No identity fields were compared. Upload an identity proof to check name, PAN, or Aadhaar.
                </p>
              )
            )}
          </section>
        </div>

        <div className='space-y-4'>
          <section className='rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5'>
            <h2 className='text-base font-semibold'>Files</h2>
            {documents.length === 0 ? (
              <p className='mt-3 text-sm text-[var(--text-muted)]'>No files uploaded.</p>
            ) : (
              <ul className='mt-3 space-y-2'>
                {documents.map((doc) => (
                  <li key={doc.id} className='rounded-[10px] border border-[var(--border)] px-3 py-2'>
                    <p className='truncate text-sm font-medium'>{doc.file_name}</p>
                    <p className={doc.status === 'NEEDS_REVIEW' || doc.status === 'PROCESSING_FAILED' || doc.status === 'INVALID_FORMAT' ? 'text-xs font-medium text-[var(--danger)]' : 'text-xs text-[var(--text-muted)]'}>
                      {(doc.category || 'document').replace(/_/g, ' ')} · {doc.status === 'NEEDS_REVIEW' ? 'OCR did not confirm this file' : doc.status.replace(/_/g, ' ').toLowerCase()}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {isStaff && (
            <section className='rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5'>
              <h2 className='text-base font-semibold'>Recruiter actions</h2>
              {(unreadable || flagged.length > 0) && (
                <p className='mt-2 text-sm text-[var(--danger)]'>
                  {unreadable
                    ? 'The read failed. You can ask for another file, or fail screening if the upload looks untrustworthy.'
                    : 'Some fields are under the 80% rule. You can fail screening if you do not trust the file.'}
                </p>
              )}
              <div className='mt-3 flex flex-col gap-2'>
                {canFailScreening && (unreadable || flagged.length > 0) && (
                  <Button
                    variant='destructive'
                    disabled={acting}
                    onClick={() => transition(
                      'SCREENING_FAILED',
                      unreadable
                        ? 'Recruiter failed screening. OCR could not read a file, so the form was not confirmed.'
                        : `Recruiter failed screening. ${matchedCount} of ${comparisons.length} fields matched the 80% rule.`,
                    )}
                  >
                    Fail screening — file not confirmed
                  </Button>
                )}
                <Button variant='outline' disabled={acting} onClick={runEligibility}>
                  Run eligibility check
                </Button>
                {actions.map((action) => (
                  <Button
                    key={action.status}
                    variant={action.status === 'REJECTED' || action.status === 'SCREENING_FAILED' ? 'outline' : 'default'}
                    disabled={acting}
                    onClick={() => transition(action.status)}
                  >
                    {action.label}
                  </Button>
                ))}
                {actions.length === 0 && (
                  <p className='text-sm text-[var(--text-muted)]'>No further status change is available from here.</p>
                )}
              </div>
            </section>
          )}

          {!isStaff && !['REJECTED', 'WITHDRAWN'].includes(application.status) && (
            <section className='rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-5'>
              <h2 className='text-base font-semibold'>Your options</h2>
              <Button className='mt-3 w-full' variant='outline' disabled={acting} onClick={withdraw}>
                Withdraw application
              </Button>
              <Button className='mt-2 w-full' variant='outline' onClick={() => navigate('/jobs')}>
                Browse other jobs
              </Button>
            </section>
          )}
        </div>
      </div>
    </PageContainer>
  )
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className='rounded-[10px] bg-[var(--background)] px-3 py-2'>
      <dt className='text-xs text-[var(--text-muted)]'>{label}</dt>
      <dd className='text-sm font-medium text-[var(--text-primary)]'>{value || '—'}</dd>
    </div>
  )
}
