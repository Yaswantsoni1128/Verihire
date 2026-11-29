import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/auth'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { DeskShell } from '@/components/layout/desk-shell'
import { Button } from '@/components/ui/button'
import { toast } from '@/hooks/use-toast'
import { apiErrorMessage } from '@/lib/api-error'
import { urlError } from '@/lib/validate'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Company = {
  name: string
  about: string
  industry: string
  established: string
  website: string
  vision: string
}

const EMPTY: Company = { name: '', about: '', industry: '', established: '', website: '', vision: '' }

export default function CompanySetupPage() {
  const { user } = useAuth()
  const [step, setStep] = useState<'info' | 'founding'>('info')
  const [company, setCompany] = useState<Company>(EMPTY)
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    apiClient.get<Company>(API_ENDPOINTS.companyMe).then((res) => {
      if (!cancelled) setCompany({ ...EMPTY, ...res.data })
    }).catch((err) => {
      toast({ variant: 'error', title: 'Company details', description: apiErrorMessage(err, 'Could not load the company profile.') })
    })
    return () => { cancelled = true }
  }, [user?.id])

  const save = async (nextStep?: 'info' | 'founding') => {
    const websiteIssue = urlError(company.website)
    if (websiteIssue) {
      toast({ variant: 'warning', title: 'Check the website', description: websiteIssue })
      return
    }
    setSaving(true)
    try {
      const res = await apiClient.put<Company>(API_ENDPOINTS.companyMe, company)
      setCompany({ ...EMPTY, ...res.data })
      setSaved(true)
      toast({ variant: 'success', title: 'Company details saved' })
      if (nextStep) setStep(nextStep)
    } catch (err) {
      toast({ variant: 'error', title: 'Company details', description: apiErrorMessage(err, 'The company profile could not be saved.') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <DeskShell>
      <h1 className='text-2xl font-semibold'>Company setup</h1>
      <div className='mt-4 flex gap-4 border-b border-[var(--border)] text-sm'>
        <button type='button' className={`pb-2 ${step === 'info' ? 'border-b-2 border-[var(--primary)] font-semibold text-[var(--primary)]' : ''}`} onClick={() => setStep('info')}>Company info</button>
        <button type='button' className={`pb-2 ${step === 'founding' ? 'border-b-2 border-[var(--primary)] font-semibold text-[var(--primary)]' : ''}`} onClick={() => setStep('founding')}>Founding info</button>
      </div>
      {step === 'info' ? (
        <form className='mt-5 space-y-4 rounded-xl border border-[var(--border)] bg-white p-5' onSubmit={(event) => { event.preventDefault(); save('founding') }}>
          <div className='space-y-2'>
            <Label htmlFor='name'>Company name</Label>
            <Input id='name' value={company.name} onChange={(e) => setCompany({ ...company, name: e.target.value })} />
          </div>
          <div className='space-y-2'>
            <Label htmlFor='about'>About us</Label>
            <textarea id='about' value={company.about} onChange={(e) => setCompany({ ...company, about: e.target.value })} className='min-h-28 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm' />
          </div>
          <Button type='submit' loading={saving}>Save and next</Button>
        </form>
      ) : (
        <form className='mt-5 space-y-4 rounded-xl border border-[var(--border)] bg-white p-5' onSubmit={(event) => { event.preventDefault(); save() }}>
          <div className='grid gap-4 md:grid-cols-2'>
            <div className='space-y-2'>
              <Label htmlFor='industry'>Industry</Label>
              <Input id='industry' value={company.industry} onChange={(e) => setCompany({ ...company, industry: e.target.value })} />
            </div>
            <div className='space-y-2'>
              <Label htmlFor='established'>Year of establishment</Label>
              <Input id='established' value={company.established} onChange={(e) => setCompany({ ...company, established: e.target.value })} />
            </div>
          </div>
          <div className='space-y-2'>
            <Label htmlFor='website'>Company website</Label>
            <Input id='website' value={company.website} onChange={(e) => setCompany({ ...company, website: e.target.value })} />
          </div>
          <div className='space-y-2'>
            <Label htmlFor='vision'>Company vision</Label>
            <textarea id='vision' value={company.vision} onChange={(e) => setCompany({ ...company, vision: e.target.value })} className='min-h-28 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm' />
          </div>
          <Button type='submit' loading={saving}>Save changes</Button>
          {saved && <p className='text-sm text-[var(--success)]'>Saved to your recruiter account.</p>}
        </form>
      )}
    </DeskShell>
  )
}
