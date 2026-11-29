import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Link } from 'react-router-dom'
import { AuthSplit } from '@/components/auth/auth-split'
import { toast } from '@/hooks/use-toast'
import { apiErrorMessage } from '@/lib/api-error'
import { emailError, passwordError, requiredText } from '@/lib/validate'

const ROLES = [
  { value: 'candidate', label: 'Candidate' },
  { value: 'recruiter', label: 'Recruiter' },
] as const

export default function RegisterPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [full_name, setFullName] = useState('')
  const [role, setRole] = useState('candidate')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { register, login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const issue = requiredText(full_name, 'Full name') || emailError(email) || passwordError(password)
    if (issue) {
      setError(issue)
      toast({ variant: 'warning', title: 'Check the form', description: issue })
      return
    }
    setError('')
    setLoading(true)
    try {
      const created = await register(email, password, full_name, role)
      const account = await login(email, password)
      if (created.verification_email_sent) {
        toast({ variant: 'success', title: 'Account created', description: `A verification email was sent to ${email}.` })
      } else {
        toast({
          variant: 'warning',
          title: 'Account created',
          description: 'The account is ready, but email delivery is not configured, so the verification mail was not sent.',
        })
      }
      const signedInRole = account.role || role
      if (signedInRole === 'recruiter' || signedInRole === 'admin') navigate('/dashboard/recruiter')
      else if (signedInRole === 'reviewer') navigate('/review-tasks')
      else navigate('/dashboard/candidate')
    } catch (err: any) {
      const message = apiErrorMessage(err, 'Unable to create the account.')
      setError(message)
      toast({ variant: 'error', title: 'Registration failed', description: message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplit>
      <h1 className='text-3xl font-semibold'>Create an account</h1>
      <p className='mt-2 text-sm text-[var(--text-muted)]'>
        Already registered? <Link to='/login' className='font-medium text-[var(--primary)]'>Sign in</Link>
      </p>
      <form onSubmit={handleSubmit} className='mt-8 space-y-4'>
        <div className='space-y-2'>
          <Label htmlFor='full_name'>Full name</Label>
          <Input id='full_name' value={full_name} onChange={(e) => setFullName(e.target.value)} required />
        </div>
        <div className='space-y-2'>
          <Label htmlFor='email'>Email address</Label>
          <Input id='email' type='email' value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className='space-y-2'>
          <Label htmlFor='password'>Password</Label>
          <Input id='password' type='password' minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <fieldset className='space-y-2'>
          <legend className='text-sm font-medium'>Register as</legend>
          <div className='grid grid-cols-2 gap-2'>
            {ROLES.map((item) => (
              <button
                key={item.value}
                type='button'
                aria-pressed={role === item.value}
                onClick={() => setRole(item.value)}
                className={`rounded-[8px] border px-3 py-3 text-left text-sm ${
                  role === item.value
                    ? 'border-[var(--primary)] bg-[var(--primary-tint)] font-semibold text-[var(--primary)]'
                    : 'border-[var(--border)] bg-white text-[var(--text-primary)]'
                }`}
              >
                {item.label}
                <span className='mt-1 block text-xs font-normal text-[var(--text-muted)]'>
                  {item.value === 'recruiter' ? 'Post jobs and review applicants' : 'Search jobs and apply'}
                </span>
              </button>
            ))}
          </div>
        </fieldset>
        {error && <p className='text-sm text-[var(--danger)]'>{error}</p>}
        <Button type='submit' className='w-full' disabled={loading} loading={loading} loadingLabel='Creating account...'>
          Create account
        </Button>
      </form>
    </AuthSplit>
  )
}
