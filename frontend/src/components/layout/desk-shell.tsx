import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/auth'

const CANDIDATE = [
  { label: 'Overview', href: '/dashboard/candidate' },
  { label: 'Applied jobs', href: '/applications' },
  { label: 'Saved jobs', href: '/saved-jobs' },
  { label: 'Job alerts', href: '/alerts' },
  { label: 'Settings', href: '/settings' },
]

const RECRUITER = [
  { label: 'Overview', href: '/dashboard/recruiter' },
  { label: 'Post a job', href: '/jobs/create' },
  { label: 'My jobs', href: '/jobs' },
  { label: 'Applicants', href: '/applicants' },
  { label: 'Review tasks', href: '/review-tasks' },
  { label: 'Company setup', href: '/company/setup' },
  { label: 'Settings', href: '/settings' },
]

export function DeskShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const items = user?.role === 'recruiter' || user?.role === 'admin' ? RECRUITER : CANDIDATE
  const label = user?.role === 'recruiter' || user?.role === 'admin' ? 'Recruiter desk' : 'Candidate desk'

  return (
    <div className='mx-auto grid w-full max-w-[1200px] gap-4 px-4 py-6 lg:grid-cols-[230px_minmax(0,1fr)] sm:px-6'>
      <aside className='h-fit rounded-xl border border-[var(--border)] bg-white p-3'>
        <p className='px-3 pb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]'>{label}</p>
        {items.map((item) => {
          const active = location.pathname === item.href
          return (
            <Link
              key={item.href}
              to={item.href}
              className={`mt-1 block rounded-md px-3 py-2 text-sm ${
                active ? 'bg-[var(--primary-tint)] font-medium text-[var(--primary)]' : 'text-[var(--text-body)] hover:bg-[var(--background)]'
              }`}
            >
              {item.label}
            </Link>
          )
        })}
        <button
          type='button'
          className='mt-6 block px-3 py-2 text-sm text-[var(--danger)]'
          onClick={() => {
            logout()
            navigate('/login')
          }}
        >
          Sign out
        </button>
      </aside>
      <div className='min-w-0'>{children}</div>
    </div>
  )
}
