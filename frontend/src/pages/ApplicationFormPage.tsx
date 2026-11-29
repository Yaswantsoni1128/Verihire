import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '@/contexts/auth'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { documentService, candidateService } from '@/services/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { FormField } from '@/components/ui/form-field'
import { Select } from '@/components/ui/select'
import { FileDropzone } from '@/components/ui/file-dropzone'
import { Stepper } from '@/components/ui/stepper'
import { ChevronLeft, AlertCircle, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from '@/hooks/use-toast'
import { apiErrorMessage } from '@/lib/api-error'

const STEPS = ['Personal', 'Education', 'Documents', 'Review'] as const
type StepName = (typeof STEPS)[number]

type FormData = {
  full_name: string
  email: string
  phone: string
  pan_number: string
  aadhaar_number: string
  education: EducationRecord[]
}
type EducationRecord = {
  level: string
  institution: string
  completion_year: string | null
  percentage: string | null
  cgpa: string | null
  is_completed: boolean
}

type DocCategory = 'id_proof' | 'marksheet_10' | 'marksheet_12'

const DOC_LABELS: Record<DocCategory, string> = {
  id_proof: 'ID proof',
  marksheet_10: 'Marksheet 10',
  marksheet_12: 'Marksheet 12',
}

const EDUCATION_LEVELS = [
  { value: 'class_10', label: '10th' },
  { value: 'class_12', label: '12th' },
  { value: 'diploma', label: 'Diploma' },
  { value: 'ug', label: 'UG' },
  { value: 'pg', label: 'PG' },
  { value: 'doctorate', label: 'PhD' },
] as const

const initialForm: FormData = {
  full_name: '',
  email: '',
  phone: '',
  pan_number: '',
  aadhaar_number: '',
  education: [
    { level: 'ug', institution: '', completion_year: '', percentage: '', cgpa: '', is_completed: true },
  ],
}

const DOC_LABELS_FALLBACK: Record<string, string> = {
  id_proof: 'Identity proof',
  aadhaar: 'Aadhaar',
  pan: 'PAN card',
  marksheet_10: 'Class 10 marksheet',
  marksheet_12: 'Class 12 marksheet',
  degree_certificate: 'Degree certificate',
  experience_letter: 'Experience letter',
}

export default function ApplicationFormPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [direction, setDirection] = useState<'next' | 'prev' | null>(null)
  const [job, setJob] = useState<any>(null)

  const [form, setForm] = useState<FormData>(initialForm)
  const [documents, setDocuments] = useState<Record<string, File | null>>({})

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [fieldSuccess, setFieldSuccess] = useState<Record<string, boolean>>({})

  const currentStep = STEPS[step] as StepName

  // Derive required document categories from the job configuration
  const requiredDocCategories: string[] = React.useMemo(() => {
    if (!job?.required_documents) return ['id_proof', 'marksheet_10', 'marksheet_12']
    try {
      const parsed = JSON.parse(job.required_documents)
      if (Array.isArray(parsed)) {
        return parsed.map((c: string) => String(c).trim()).filter(Boolean)
      }
    } catch {}
    return job.required_documents
      .split(',')
      .map((d: string) => d.trim())
      .filter(Boolean)
  }, [job])

  const docLabel = (cat: string) => DOC_LABELS_FALLBACK[cat] || DOC_LABELS[cat as DocCategory] || cat.replace(/_/g, ' ')

  const addEducation = () => {
    setForm((f) => ({
      ...f,
      education: [
        ...f.education,
        { level: 'ug', institution: '', completion_year: '', percentage: '', cgpa: '', is_completed: true },
      ],
    }))
  }

  const removeEducation = (index: number) => {
    if (form.education.length <= 1) return
    setForm((f) => ({
      ...f,
      education: f.education.filter((_, i) => i !== index),
    }))
  }

  const handleFileChange = (category: string, file: File | null) => {
    setDocuments((d) => ({ ...d, [category]: file }))
  }

  const nextStep = () => {
    setDirection('next')
    setStep((s) => (s < STEPS.length - 1 ? s + 1 : s))
  }
  const prevStep = () => {
    setDirection('prev')
    setStep((s) => (s > 0 ? s - 1 : s))
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step])

  useEffect(() => {
    candidateService.getJob(parseInt(id!, 10))
      .then((res: any) => setJob(res.data || res))
      .catch(() => setJob(null))
  }, [id])

  useEffect(() => {
    if (!user) return
    setForm((current) => ({
      ...current,
      full_name: current.full_name || user.full_name || '',
      email: current.email || user.email || '',
    }))
  }, [user])

  const validateStep = useCallback((s: number): boolean => {
    const next: Record<string, string> = {}
    const success: Record<string, boolean> = {}

    if (s === 0) {
      if (!form.full_name.trim()) next.full_name = 'Full name is required'
      else success.full_name = true
      if (!form.email.trim()) next.email = 'Email is required'
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = 'Enter a valid email'
      else success.email = true
      const pan = form.pan_number.trim().toUpperCase()
      if (pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan)) next.pan_number = 'PAN looks like ABCDE1234F'
      else if (pan) success.pan_number = true
      const aadhaar = form.aadhaar_number.replace(/\s/g, '')
      if (aadhaar && !/^\d{12}$/.test(aadhaar)) next.aadhaar_number = 'Aadhaar must be 12 digits'
      else if (aadhaar) success.aadhaar_number = true
    }

    if (s === 1) {
      form.education.forEach((edu, i) => {
        const prefix = `edu_${i}`
        if (!edu.level) next[`${prefix}_level`] = 'Select a level'
        else success[`${prefix}_level`] = true
        if (!edu.institution.trim()) next[`${prefix}_institution`] = 'Institution is required'
        else success[`${prefix}_institution`] = true
        if (edu.completion_year !== null && edu.completion_year !== '') {
          const y = parseInt(edu.completion_year, 10)
          if (isNaN(y) || y < 1900 || y > 2100) next[`${prefix}_year`] = 'Enter a valid year'
          else success[`${prefix}_year`] = true
        } else {
          success[`${prefix}_year`] = true
        }
        if (edu.percentage !== null && edu.percentage !== '') {
          const p = parseFloat(edu.percentage)
          if (isNaN(p) || p < 0 || p > 100) next[`${prefix}_percentage`] = 'Marks must be 0-100'
          else success[`${prefix}_percentage`] = true
        } else {
          success[`${prefix}_percentage`] = true
        }
        if (edu.cgpa !== null && edu.cgpa !== '') {
          const c = parseFloat(edu.cgpa)
          if (isNaN(c) || c < 0 || c > 10) next[`${prefix}_cgpa`] = 'CGPA must be 0-10'
          else success[`${prefix}_cgpa`] = true
        } else {
          success[`${prefix}_cgpa`] = true
        }
      })
    }

    if (s === 2) {
      requiredDocCategories.forEach((cat) => {
        if (!documents[cat]) next[`doc_${cat}`] = `${docLabel(cat)} is required`
        else success[`doc_${cat}`] = true
      })
    }

    setFieldErrors(next)
    setFieldSuccess(success)
    return Object.keys(next).length === 0
  }, [form, documents, requiredDocCategories])

  const handleSubmit = async () => {
    setError('')
    setLoading(true)
    try {
      const v0 = validateStep(0)
      const v1 = validateStep(1)
      const v2 = validateStep(2)
      if (!v0 || !v1 || !v2) {
        setStep(0)
        setLoading(false)
        return
      }

      const draft = await apiClient.post(API_ENDPOINTS.applicationDraft, {
        job_id: parseInt(id!, 10),
        application_data: {
          full_name: form.full_name,
          email: form.email,
          phone: form.phone,
          pan_number: form.pan_number.trim().toUpperCase(),
          aadhaar_number: form.aadhaar_number.replace(/\s/g, ''),
          education: form.education,
        },
        education_records: form.education.map((e) => ({
          level: e.level,
          institution: e.institution,
          completion_year: e.completion_year ? parseInt(e.completion_year, 10) : null,
          percentage: e.percentage ? parseFloat(e.percentage) : null,
          cgpa: e.cgpa ? parseFloat(e.cgpa) : null,
          is_completed: e.is_completed,
        })),
      })
      const applicationId = draft.data.id

      const uploadErrors: string[] = []
      await Promise.all(
        Object.entries(documents).map(async ([cat, file]) => {
          if (!file) return
          try {
            await documentService.uploadDocument(applicationId, cat, file)
          } catch (err: any) {
            const msg =
              err.response?.data?.detail ||
              `Failed to upload ${docLabel(cat)}`
            uploadErrors.push(msg)
            toast({
              title: 'Document upload failed',
              description: msg,
            })
          }
        }),
      )
      if (uploadErrors.length > 0) {
        throw new Error(uploadErrors.join('; '))
      }

      await apiClient.post(API_ENDPOINTS.applicationSubmit(applicationId))

      toast({
        title: 'Application submitted',
        description: 'Your application was submitted. Identity documents are being checked against the details you entered.',
      })
      navigate(`/applications/${applicationId}/status`)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Unable to submit application.')
      toast({ variant: 'error', title: 'Submission failed', description: apiErrorMessage(err, 'Unable to submit the application.') })
    } finally {
      setLoading(false)
    }
  }

  if (!user) return <div className='p-8'>Please sign in.</div>

  const stepLabels: Record<StepName, string> = {
    Personal: 'Personal details',
    Education: 'Education',
    Documents: 'Documents',
    Review: 'Review',
  }

  const footerLabels: Record<StepName, string> = {
    Personal: 'Continue',
    Education: 'Continue to documents',
    Documents: 'Continue to review',
    Review: 'Submit application',
  }

  const transitionClass = direction === 'next' ? 'slide-up' : direction === 'prev' ? 'fade-in' : 'fade-in'

  return (
    <div className='min-h-screen bg-[var(--background)] py-6 px-4 sm:px-6 lg:px-8'>
      <div className='mx-auto max-w-[880px]'>
        <div className='mb-4'>
          <Link to={`/jobs/${id}`} className='inline-flex items-center gap-1 text-sm font-medium text-[var(--primary)]'>
            <ChevronLeft className='h-4 w-4' /> Back to job
          </Link>
        </div>
        <section className='mb-5 rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5'>
          <p className='text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]'>Applying for</p>
          <h1 className='mt-1 text-2xl font-bold text-[var(--text-primary)]'>{job?.title || 'Job application'}</h1>
          <p className='mt-1 text-sm text-[var(--text-muted)]'>
            {job?.organization || 'Complete each step. You can go back and edit before you submit.'}
          </p>
        </section>

        <Stepper steps={STEPS.map((s) => ({ label: stepLabels[s as StepName] }))} currentStep={step} />

        <Card className={`animate-in ${transitionClass} duration-200`}>
          <CardHeader>
            <CardTitle>Application — Step {step + 1} of {STEPS.length}</CardTitle>
            <CardDescription>{stepLabels[currentStep]}</CardDescription>
          </CardHeader>
          <CardContent className='space-y-6 pt-0'>
            {step === 0 && (
              <form className='space-y-5' onSubmit={(e) => e.preventDefault()}>
                <FormField
                  label='Full legal name'
                  required
                  error={fieldErrors.full_name}
                  success={fieldSuccess.full_name}
                >
                  <Input
                    id='full_name'
                    autoComplete='name'
                    placeholder='John Doe'
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    onBlur={() => validateStep(0)}
                    required
                  />
                </FormField>
                <FormField
                  label='Email address'
                  required
                  error={fieldErrors.email}
                  success={fieldSuccess.email}
                >
                  <Input
                    id='email'
                    type='email'
                    autoComplete='email'
                    placeholder='you@example.com'
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    onBlur={() => validateStep(0)}
                    required
                  />
                </FormField>
                <FormField label='Phone number'>
                  <Input
                    id='phone'
                    type='tel'
                    autoComplete='tel'
                    placeholder='+91 98765 43210'
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </FormField>
                <div className='grid gap-4 sm:grid-cols-2'>
                  <FormField
                    label='PAN'
                    error={fieldErrors.pan_number}
                    success={fieldSuccess.pan_number}
                    helperText='Compared with your identity document. Example: ABCDE1234F'
                  >
                    <Input
                      id='pan_number'
                      autoComplete='off'
                      placeholder='ABCDE1234F'
                      value={form.pan_number}
                      onChange={(e) => setForm({ ...form, pan_number: e.target.value.toUpperCase() })}
                      onBlur={() => validateStep(0)}
                      maxLength={10}
                    />
                  </FormField>
                  <FormField
                    label='Aadhaar'
                    error={fieldErrors.aadhaar_number}
                    success={fieldSuccess.aadhaar_number}
                    helperText='12 digits, compared with your identity document'
                  >
                    <Input
                      id='aadhaar_number'
                      inputMode='numeric'
                      placeholder='123456789012'
                      value={form.aadhaar_number}
                      onChange={(e) => setForm({ ...form, aadhaar_number: e.target.value.replace(/[^\d]/g, '').slice(0, 12) })}
                      onBlur={() => validateStep(0)}
                    />
                  </FormField>
                </div>
              </form>
            )}
            {step === 1 && (
              <div className='space-y-5'>
                <p className='text-sm text-[var(--text-muted)]'>
                  Add your educational qualifications. These are compared against
                  the documents you upload.
                </p>
                {form.education.map((edu, i) => (
                  <Card key={i} className='p-4 border border-[var(--border)]'>
                    <div className='flex items-start justify-between mb-3'>
                      <h4 className='text-sm font-semibold text-[var(--text-primary)]'>Qualification {i + 1}</h4>
                      {form.education.length > 1 && (
                        <Button variant='destructive' size='sm' onClick={() => removeEducation(i)}>
                          Remove
                        </Button>
                      )}
                    </div>
                    <div className='grid gap-4 sm:grid-cols-2'>
                      <div className='space-y-2'>
                        <Label required>Level</Label>
                        <Select
                          id={`edu_level_${i}`}
                          value={edu.level}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              education: form.education.map((x, j) =>
                                j === i ? { ...x, level: e.target.value } : x
                              ),
                            })
                          }
                        >
                          <option value=''>Select level</option>
                          {EDUCATION_LEVELS.map((l) => (
                            <option key={l.value} value={l.value}>
                              {l.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className='space-y-2'>
                        <Label required>Institution</Label>
                        <Input
                          value={edu.institution ?? ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              education: form.education.map((x, j) =>
                                j === i ? { ...x, institution: e.target.value } : x
                              ),
                            })
                          }
                          required
                        />
                      </div>
                      <div className='space-y-2'>
                        <Label>Completion year</Label>
                        <Input
                          type='number'
                          placeholder='2024'
                          value={edu.completion_year ?? ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              education: form.education.map((x, j) =>
                                j === i ? { ...x, completion_year: e.target.value || null } : x
                              ),
                            })
                          }
                        />
                      </div>
                      <div className='space-y-2'>
                        <Label>Marks %</Label>
                        <Input
                          type='number'
                          step='0.01'
                          placeholder='0-100'
                          value={edu.percentage ?? ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              education: form.education.map((x, j) =>
                                j === i ? { ...x, percentage: e.target.value || null } : x
                              ),
                            })
                          }
                        />
                        {fieldErrors[`edu_${i}_percentage`] && (
                          <p className='text-xs text-[var(--danger)]'>{fieldErrors[`edu_${i}_percentage`]}</p>
                        )}
                      </div>
                      <div className='space-y-2'>
                        <Label>CGPA</Label>
                        <Input
                          type='number'
                          step='0.01'
                          placeholder='0-10'
                          value={edu.cgpa ?? ''}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              education: form.education.map((x, j) =>
                                j === i ? { ...x, cgpa: e.target.value || null } : x
                              ),
                            })
                          }
                        />
                        {fieldErrors[`edu_${i}_cgpa`] && (
                          <p className='text-xs text-[var(--danger)]'>{fieldErrors[`edu_${i}_cgpa`]}</p>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
                <Button type='button' onClick={addEducation} variant='outline' className='w-full border-dashed'>
                  <Plus className='h-4 w-4 mr-2' /> Add another qualification
                </Button>
              </div>
            )}
            {step === 2 && (
              <div className='space-y-5'>
                <p className='text-sm text-[var(--text-muted)]'>
                  Upload the supporting documents for this job.
                </p>
                {requiredDocCategories.map((cat) => (
                  <div key={cat} className='rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4'>
                    <div className='mb-3'>
                      <p className='font-medium text-[var(--text-primary)]'>{docLabel(cat)}</p>
                      <p className='text-xs text-[var(--text-muted)]'>PDF, JPG, or PNG. Required for this job.</p>
                      {fieldErrors[`doc_${cat}`] && (
                        <p className='mt-1 text-xs text-[var(--danger)]'>{fieldErrors[`doc_${cat}`]}</p>
                      )}
                    </div>
                    <FileDropzone
                      label={docLabel(cat)}
                      value={documents[cat]}
                      onChange={(f) => handleFileChange(cat, f)}
                      className='w-full'
                    />
                  </div>
                ))}
              </div>
            )}
            {step === 3 && (
              <div className='space-y-5'>
                <p className='text-sm text-[var(--text-muted)]'>Review your application before submitting.</p>

                <Card className='p-4 border border-[var(--border)]'>
                  <CardHeader>
                    <CardTitle>Personal</CardTitle>
                    <CardDescription>
                      {form.full_name} · {form.email}
                      {form.phone ? ` · ${form.phone}` : ''}
                      {form.pan_number ? ` · PAN ${form.pan_number}` : ''}
                      {form.aadhaar_number ? ` · Aadhaar ${form.aadhaar_number}` : ''}
                    </CardDescription>
                  </CardHeader>
                  <CardFooter>
                    <Link to='#' onClick={(e) => { e.preventDefault(); setStep(0) }} className='text-[var(--primary)] text-sm font-medium hover:underline'>
                      Edit
                    </Link>
                  </CardFooter>
                </Card>

                <Card className='p-4 border border-[var(--border)]'>
                  <CardHeader>
                    <CardTitle>Education ({form.education.length})</CardTitle>
                  </CardHeader>
                  <CardContent className='space-y-2 pt-0'>
                    {form.education.map((e, i) => (
                      <div key={i} className='text-sm text-[var(--text-muted)] flex justify-between'>
                        <span>{EDUCATION_LEVELS.find((l) => l.value === e.level)?.label || e.level} — {e.institution || 'Institution not entered'}</span>
                        <span>{e.percentage ? `${e.percentage}%` : e.cgpa ? `CGPA ${e.cgpa}` : '—'}</span>
                      </div>
                    ))}
                  </CardContent>
                  <CardFooter>
                    <Link to='#' onClick={(e) => { e.preventDefault(); setStep(1) }} className='text-[var(--primary)] text-sm font-medium hover:underline'>
                      Edit
                    </Link>
                  </CardFooter>
                </Card>

                <Card className='p-4 border border-[var(--border)]'>
                  <CardHeader>
                    <CardTitle>Documents</CardTitle>
                  </CardHeader>
                  <CardContent className='space-y-2 pt-0'>
                    {requiredDocCategories.map((cat) => (
                      <div key={cat} className='text-sm text-[var(--text-muted)] flex justify-between'>
                        <span>{docLabel(cat)}</span>
                        <Badge variant={documents[cat] ? 'success' : 'secondary'} className='text-[10px]'>
                          {documents[cat] ? 'Uploaded' : 'Pending'}
                        </Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <div className='bg-[var(--warning-tint)] border border-[var(--warning)] rounded-[12px] p-4'>
                  <div className='flex items-start gap-3'>
                    <AlertCircle className='h-5 w-5 text-[var(--warning)] shrink-0 mt-0.5' />
                    <p className='text-sm text-[var(--warning)] leading-relaxed'>
                      By submitting, you consent to the processing of your documents for verification
                      and eligibility screening.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
          <CardFooter className='border-t border-[var(--border)] p-6 flex justify-between items-center gap-3'>
            {step > 0 && (
              <Button type='button' variant='outline' onClick={prevStep} className='w-auto'>
                Back
              </Button>
            )}
            <Button
              type='button'
              onClick={() => { if (step === 3) { handleSubmit() } else { if (validateStep(step)) { nextStep() } } }}
              className='w-auto'
              disabled={loading}
              loading={loading && step === 3}
              loadingLabel='Submitting...'
            >
              {footerLabels[currentStep]}
            </Button>
          </CardFooter>
        </Card>
        {error && (
          <div className='mt-4 p-4 rounded-[12px] bg-[var(--danger-tint)] border border-[var(--danger)] text-[var(--danger)] text-sm'>
            {error}
          </div>
        )}
      </div>
    </div>
  )
}
