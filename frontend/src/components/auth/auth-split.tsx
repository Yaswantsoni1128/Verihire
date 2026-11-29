import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase } from 'lucide-react'

export function AuthSplit({ children }: { children: ReactNode }) {
  return (
    <div className='grid min-h-screen bg-white lg:grid-cols-2'>
      <div className='flex flex-col px-6 py-8 sm:px-14'>
        <Link to='/' className='flex items-center gap-2 text-[var(--text-primary)]'>
          <span className='flex h-9 w-9 items-center justify-center rounded-md bg-[var(--primary)] text-white'>
            <Briefcase className='h-4 w-4' />
          </span>
          <span className='text-lg font-semibold'>VeriHire</span>
        </Link>
        <div className='mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10'>{children}</div>
      </div>
      <aside className='relative hidden overflow-hidden bg-[#0B1F33] lg:flex lg:flex-col lg:justify-end lg:p-12'>
        <div className='absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(10,101,204,0.45),transparent_45%)]' />
        <div className='relative'>
          <p className='max-w-md text-4xl font-semibold leading-tight text-white'>
            Open roles, checked applications, and a recruiter decision.
          </p>
          <p className='mt-4 max-w-md text-sm leading-6 text-white/75'>
            Candidates apply with their documents. VeriHire reads those files, compares the fields, and leaves certificate authenticity for the separate check.
          </p>
          <div className='mt-10 grid grid-cols-3 gap-4 text-white'>
            <div>
              <p className='text-2xl font-bold'>10</p>
              <p className='text-xs text-white/70'>stages in the path</p>
            </div>
            <div>
              <p className='text-2xl font-bold'>OCR</p>
              <p className='text-xs text-white/70'>reads the files</p>
            </div>
            <div>
              <p className='text-2xl font-bold'>Review</p>
              <p className='text-xs text-white/70'>a person still decides</p>
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}

export function AuthCenter({ children }: { children: ReactNode }) {
  return (
    <div className='flex min-h-screen flex-col bg-white px-4'>
      <div className='mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center py-16'>
        <Link to='/' className='mb-10 flex items-center gap-2'>
          <span className='flex h-9 w-9 items-center justify-center rounded-md bg-[var(--primary)] text-white'>
            <Briefcase className='h-4 w-4' />
          </span>
          <span className='text-lg font-semibold'>VeriHire</span>
        </Link>
        {children}
      </div>
    </div>
  )
}
