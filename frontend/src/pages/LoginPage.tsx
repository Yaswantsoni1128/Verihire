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
import { emailError, passwordError } from '@/lib/validate'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const emailIssue = emailError(email)
    const passwordIssue = passwordError(password)
    if (emailIssue || passwordIssue) {
      setError(emailIssue || passwordIssue)
      toast({ variant: 'warning', title: 'Check the form', description: emailIssue || passwordIssue })
      return
    }
    setError('')
    setLoading(true)
    try {
      const account = await login(email, password)
      toast({ variant: 'success', title: 'Signed in' })
      if (account.role === 'recruiter' || account.role === 'admin') {
        navigate('/dashboard/recruiter')
      } else if (account.role === 'reviewer') {
        navigate('/review-tasks')
      } else {
        navigate('/dashboard/candidate')
      }
    } catch (err: any) {
      const message = apiErrorMessage(err, 'Invalid email or password.')
      setError(message)
      toast({ variant: 'error', title: 'Sign in failed', description: message })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplit>
      <h1 className='text-3xl font-semibold'>Sign in</h1>
      <p className='mt-2 text-sm text-[var(--text-muted)]'>
        Don&apos;t have an account?{' '}
        <Link to='/register' className='font-medium text-[var(--primary)]'>Create account</Link>
      </p>
      <form onSubmit={handleSubmit} className='mt-8 space-y-4'>
        <div className='space-y-2'>
          <Label htmlFor='email'>Email address</Label>
          <Input
            id='email'
            type='email'
            placeholder='name@example.com'
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className='space-y-2'>
          <div className='flex items-center justify-between'>
            <Label htmlFor='password'>Password</Label>
            <Link to='/forgot-password' className='text-sm text-[var(--primary)]'>Forgot password</Link>
          </div>
          <Input
            id='password'
            type='password'
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        {error && <p className='text-sm text-[var(--danger)]'>{error}</p>}
        <Button type='submit' className='w-full' disabled={loading} loading={loading} loadingLabel='Signing in...'>
          Sign in
        </Button>
      </form>
    </AuthSplit>
  )
}
