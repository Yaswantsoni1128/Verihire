import { useState } from 'react'
import { Link } from 'react-router-dom'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { PageContainer } from '@/components/ui/page-container'
import { apiErrorMessage } from '@/lib/api-error'
import { Button } from '@/components/ui/button'
import { toast } from '@/hooks/use-toast'
import { emailError, requiredText } from '@/lib/validate'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export function AboutPage() {
  return (
    <PageContainer>
      <article className='mx-auto max-w-3xl rounded-xl border border-[var(--border)] bg-white p-6'>
        <h1 className='text-3xl font-semibold'>About VeriHire</h1>
        <p className='mt-4 text-sm leading-7 text-[var(--text-body)]'>
          VeriHire is a hiring desk. Recruiters publish jobs. Candidates apply with the documents those jobs require. The system reads the files, compares name, PAN, and Aadhaar with the form, and a person reviews anything that cannot be confirmed.
        </p>
        <p className='mt-3 text-sm leading-7 text-[var(--text-body)]'>
          A field match means the form and the file agree. It is not proof that a certificate is genuine. That check stays unused until the separate model is connected.
        </p>
      </article>
    </PageContainer>
  )
}

export function ContactPage() {
  const [sent, setSent] = useState('')
  const [sending, setSending] = useState(false)
  return (
    <PageContainer>
      <form
        className='mx-auto max-w-xl rounded-xl border border-[var(--border)] bg-white p-6'
        onSubmit={async (event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const name = String(data.get('name') || '')
          const email = String(data.get('email') || '')
          const message = String(data.get('message') || '')
          const issue = requiredText(name, 'Name') || emailError(email) || requiredText(message, 'Message')
          if (issue) {
            toast({ variant: 'warning', title: 'Check the form', description: issue })
            return
          }
          setSending(true)
          try {
            const res = await apiClient.post(API_ENDPOINTS.contact, { name, email, message })
            setSent(res.data?.message || 'Message stored.')
            toast({ variant: res.data?.emailed ? 'success' : 'info', title: 'Message received', description: res.data?.message })
            event.currentTarget.reset()
          } catch (err) {
            toast({ variant: 'error', title: 'Message not sent', description: apiErrorMessage(err, 'Try again.') })
          } finally {
            setSending(false)
          }
        }}
      >
        <h1 className='text-3xl font-semibold'>Contact</h1>
        <p className='mt-2 text-sm text-[var(--text-muted)]'>Ask about an application, a job posting, or the verification path.</p>
        <div className='mt-5 space-y-3'>
          <div className='space-y-2'><Label htmlFor='name'>Name</Label><Input id='name' name='name' required /></div>
          <div className='space-y-2'><Label htmlFor='email'>Email</Label><Input id='email' name='email' type='email' required /></div>
          <div className='space-y-2'><Label htmlFor='message'>Message</Label><textarea id='message' name='message' required className='min-h-28 w-full rounded-md border border-[var(--border)] px-3 py-2 text-sm' /></div>
          <Button type='submit' loading={sending}>Send message</Button>
          {sent && <p className='text-sm text-[var(--success)]'>{sent}</p>}
        </div>
      </form>
    </PageContainer>
  )
}

const FAQ = [
  ['How does an application move?', 'Submitted, file check, text read, field match, human review, eligibility, screening, certificate check, interview, then a decision.'],
  ['Does a matching name prove a certificate is real?', 'No. The field match only checks that the form and the uploaded file say the same thing.'],
  ['Who can publish a job?', 'A recruiter account can create a draft, publish it, and later close it.'],
  ['Where do I see my status?', 'Open Dashboard, then Applied jobs, then View details.'],
]

export function FaqPage() {
  return (
    <PageContainer>
      <div className='mx-auto max-w-3xl'>
        <h1 className='text-3xl font-semibold'>Questions</h1>
        <div className='mt-5 space-y-3'>
          {FAQ.map(([title, answer]) => (
            <article key={title} className='rounded-xl border border-[var(--border)] bg-white p-4'>
              <h2 className='font-semibold'>{title}</h2>
              <p className='mt-2 text-sm leading-6 text-[var(--text-muted)]'>{answer}</p>
            </article>
          ))}
        </div>
      </div>
    </PageContainer>
  )
}

export function PrivacyPage() {
  return (
    <PageContainer>
      <article className='mx-auto max-w-3xl rounded-xl border border-[var(--border)] bg-white p-6'>
        <h1 className='text-3xl font-semibold'>Privacy</h1>
        <p className='mt-4 text-sm leading-7 text-[var(--text-body)]'>
          Applications store the details you type and the files you upload so a recruiter can review them. Identity numbers are compared with the document text. Saved jobs and company setup notes stay in this browser.
        </p>
        <Link to='/contact' className='mt-4 inline-flex text-sm font-semibold text-[var(--primary)]'>Contact</Link>
      </article>
    </PageContainer>
  )
}

export function NotFoundPage() {
  return (
    <PageContainer>
      <div className='mx-auto max-w-lg py-16 text-center'>
        <p className='text-sm font-semibold text-[var(--primary)]'>404</p>
        <h1 className='mt-2 text-3xl font-semibold'>This page is not on VeriHire</h1>
        <p className='mt-3 text-sm text-[var(--text-muted)]'>The address does not match a job, an application, or an account screen.</p>
        <Link to='/' className='mt-6 inline-flex rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white'>Back home</Link>
      </div>
    </PageContainer>
  )
}
