import { Link } from 'react-router-dom'
import { Briefcase, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { VerificationPipeline } from '@/components/verification-pipeline'

const STEPS = [
  { title: 'Post or apply', detail: 'A recruiter publishes a role. A candidate sends an application with the required files.' },
  { title: 'Read and compare', detail: 'The system reads the documents and compares name, PAN, and Aadhaar with the form.' },
  { title: 'Review and decide', detail: 'A person checks what the system cannot confirm, then screening, interview, and a decision follow.' },
]

export default function LandingPage() {
  return (
    <div className='bg-white'>
      <section className='mx-auto grid max-w-[1100px] items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_0.9fr]'>
        <div>
          <h1 className='text-4xl font-semibold leading-tight text-[var(--text-primary)] sm:text-5xl'>
            Find a role that matches the documents you can prove.
          </h1>
          <p className='mt-4 max-w-xl text-base leading-7 text-[var(--text-muted)]'>
            VeriHire is the hiring desk for this project. Recruiters publish jobs. Candidates apply. Every application moves through the same verification path.
          </p>
          <form
            className='mt-8 flex max-w-xl flex-col gap-2 rounded-lg border border-[var(--border)] bg-white p-2 shadow-sm sm:flex-row'
            onSubmit={(event) => {
              event.preventDefault()
              window.location.assign('/login')
            }}
          >
            <label className='flex flex-1 items-center gap-2 px-3'>
              <Search className='h-4 w-4 text-[var(--text-muted)]' />
              <input
                className='h-11 w-full bg-transparent text-sm outline-none'
                placeholder='Job title or organization'
                aria-label='Job search'
              />
            </label>
            <Button type='submit' className='h-11 px-6'>Sign in to search</Button>
          </form>
        </div>
        <div className='rounded-2xl border border-[var(--border)] bg-[var(--primary-tint)] p-8'>
          <div className='flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--primary)] text-white'>
            <Briefcase className='h-8 w-8' />
          </div>
          <p className='mt-6 text-lg font-semibold text-[var(--text-primary)]'>One path for every application</p>
          <p className='mt-2 text-sm leading-6 text-[var(--text-muted)]'>
            File check, text read, field match, human review, eligibility, screening, certificate check, interview, and a recorded decision.
          </p>
        </div>
      </section>

      <section className='bg-[var(--background)] py-12'>
        <div className='mx-auto max-w-[1100px] px-4 sm:px-6'>
          <h2 className='text-center text-2xl font-semibold'>How VeriHire works</h2>
          <div className='mt-8 grid gap-4 md:grid-cols-3'>
            {STEPS.map((step, index) => (
              <article key={step.title} className='rounded-xl border border-[var(--border)] bg-white p-5'>
                <p className='text-sm font-semibold text-[var(--primary)]'>0{index + 1}</p>
                <h3 className='mt-2 text-lg font-semibold'>{step.title}</h3>
                <p className='mt-2 text-sm leading-6 text-[var(--text-muted)]'>{step.detail}</p>
              </article>
            ))}
          </div>
          <div className='mt-8'>
            <VerificationPipeline preview />
          </div>
        </div>
      </section>

      <section className='mx-auto grid max-w-[1100px] gap-4 px-4 py-12 sm:px-6 md:grid-cols-2'>
        <article className='rounded-xl border border-[var(--border)] bg-white p-6'>
          <h2 className='text-2xl font-semibold'>Become a candidate</h2>
          <p className='mt-2 text-sm leading-6 text-[var(--text-muted)]'>
            Browse published jobs, apply with your documents, and follow the status of each application.
          </p>
          <Link to='/register' className='mt-5 inline-flex text-sm font-semibold text-[var(--primary)]'>
            Create a candidate account
          </Link>
        </article>
        <article className='rounded-xl bg-[var(--primary)] p-6 text-white'>
          <h2 className='text-2xl font-semibold'>Become a recruiter</h2>
          <p className='mt-2 text-sm leading-6 text-white/85'>
            Publish a job, review the field comparison, and move candidates through screening and interview.
          </p>
          <Link to='/register' className='mt-5 inline-flex rounded-md bg-white px-4 py-2 text-sm font-semibold text-[var(--primary)]'>
            Create a recruiter account
          </Link>
        </article>
      </section>
    </div>
  )
}
