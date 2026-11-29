import { Link } from 'react-router-dom'
import { Briefcase } from 'lucide-react'

export function SiteFooter() {
  return (
    <footer className='mt-10 bg-[#18191C] text-[#C8CCD1]'>
      <div className='mx-auto grid max-w-[1200px] gap-8 px-4 py-10 sm:px-6 md:grid-cols-4'>
        <div>
          <Link to='/' className='flex items-center gap-2 text-white'>
            <span className='flex h-8 w-8 items-center justify-center rounded-md bg-[var(--primary)]'>
              <Briefcase className='h-4 w-4' />
            </span>
            <span className='text-lg font-semibold'>VeriHire</span>
          </Link>
          <p className='mt-3 text-sm leading-6'>
            Recruiters publish roles. Candidates apply. Each application is checked against the documents they upload.
          </p>
        </div>
        <div>
          <p className='text-sm font-semibold text-white'>Candidates</p>
          <ul className='mt-3 space-y-2 text-sm'>
            <li><Link to='/jobs' className='hover:text-white'>Find a job</Link></li>
            <li><Link to='/applications' className='hover:text-white'>My applications</Link></li>
            <li><Link to='/register' className='hover:text-white'>Create an account</Link></li>
            <li><Link to='/saved-jobs' className='hover:text-white'>Saved jobs</Link></li>
          </ul>
        </div>
        <div>
          <p className='text-sm font-semibold text-white'>Recruiters</p>
          <ul className='mt-3 space-y-2 text-sm'>
            <li><Link to='/jobs/create' className='hover:text-white'>Post a job</Link></li>
            <li><Link to='/dashboard/recruiter' className='hover:text-white'>Dashboard</Link></li>
            <li><Link to='/review-tasks' className='hover:text-white'>Review tasks</Link></li>
          </ul>
        </div>
        <div>
          <p className='text-sm font-semibold text-white'>Account</p>
          <ul className='mt-3 space-y-2 text-sm'>
            <li><Link to='/login' className='hover:text-white'>Sign in</Link></li>
            <li><Link to='/forgot-password' className='hover:text-white'>Forgot password</Link></li>
            <li><Link to='/settings' className='hover:text-white'>Settings</Link></li>
            <li><Link to='/about' className='hover:text-white'>About</Link></li>
            <li><Link to='/contact' className='hover:text-white'>Contact</Link></li>
            <li><Link to='/faq' className='hover:text-white'>Questions</Link></li>
            <li><Link to='/privacy' className='hover:text-white'>Privacy</Link></li>
          </ul>
        </div>
      </div>
      <div className='border-t border-white/10 px-4 py-4 text-center text-xs'>
        VeriHire · A field match is not proof a certificate is genuine.
      </div>
    </footer>
  )
}
