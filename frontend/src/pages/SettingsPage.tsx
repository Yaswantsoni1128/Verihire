import { useEffect, useState } from 'react'
import { useAuth } from '@/contexts/auth'
import { DeskShell } from '@/components/layout/desk-shell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
type CompanyProfile = {
  organizationType: string
  industry: string
  teamSize: string
  established: string
  website: string
  vision: string
}

const EMPTY: CompanyProfile = {
  organizationType: '',
  industry: '',
  teamSize: '',
  established: '',
  website: '',
  vision: '',
}

export function SettingsPage() {
  const { user } = useAuth()
  const storageKey = `verihire-company-${user?.id || 'local'}`
  const [profile, setProfile] = useState<CompanyProfile>(EMPTY)
  const [saved, setSaved] = useState(false)
  const isRecruiter = user?.role === 'recruiter' || user?.role === 'admin'

  useEffect(() => {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return
    try {
      setProfile({ ...EMPTY, ...JSON.parse(raw) })
    } catch {
      setProfile(EMPTY)
    }
  }, [storageKey])

  const update = (key: keyof CompanyProfile, value: string) => {
    setSaved(false)
    setProfile((current) => ({ ...current, [key]: value }))
  }

  return (
    <DeskShell>
        <section className='rounded-xl border border-[var(--border)] bg-white p-5'>
          <h1 className='text-2xl font-semibold'>Settings</h1>
          <p className='mt-1 text-sm text-[var(--text-muted)]'>
            Signed in as {user?.email}. Field matching still uses an 80% similarity check, and at least 2 of 3 identity fields must agree.
          </p>
          {isRecruiter ? (
            <form
              className='mt-6 space-y-4'
              onSubmit={(event) => {
                event.preventDefault()
                localStorage.setItem(storageKey, JSON.stringify(profile))
                setSaved(true)
              }}
            >
              <div className='grid gap-4 md:grid-cols-3'>
                <Field label='Organization type' value={profile.organizationType} onChange={(value) => update('organizationType', value)} />
                <Field label='Industry' value={profile.industry} onChange={(value) => update('industry', value)} />
                <Field label='Team size' value={profile.teamSize} onChange={(value) => update('teamSize', value)} />
              </div>
              <div className='grid gap-4 md:grid-cols-2'>
                <Field label='Year of establishment' value={profile.established} onChange={(value) => update('established', value)} />
                <Field label='Company website' value={profile.website} onChange={(value) => update('website', value)} />
              </div>
              <div className='space-y-2'>
                <Label htmlFor='vision'>Company vision</Label>
                <textarea
                  id='vision'
                  value={profile.vision}
                  onChange={(e) => update('vision', e.target.value)}
                  className='min-h-32 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm'
                  placeholder='What should candidates know about this organization?'
                />
              </div>
              <Button type='submit'>Save changes</Button>
              {saved && <p className='text-sm text-[var(--success)]'>Saved on this browser for your recruiter account.</p>}
            </form>
          ) : (
            <p className='mt-6 text-sm text-[var(--text-body)]'>
              Candidate details used on applications are edited from your profile. The verification path on each application stays the same.
            </p>
          )}
        </section>
    </DeskShell>
  )
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className='space-y-2'>
      <Label>{label}</Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
