import { useState } from 'react'
import { Link } from 'react-router-dom'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { AuthSplit } from '@/components/auth/auth-split'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    try {
      const res = await apiClient.post(API_ENDPOINTS.authPasswordResetRequest, { email })
      setMessage(res.data?.message || 'If an account exists, a reset link has been sent.')
    } catch (err: any) {
      setError(err.response?.data?.detail || 'The reset request could not be sent.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthSplit>
      <h1 className='text-3xl font-semibold'>Forgot password</h1>
      <p className='mt-2 text-sm text-[var(--text-muted)]'>
        <Link to='/login' className='text-[var(--primary)]'>Back to sign in</Link>
        {' · '}
        <Link to='/register' className='text-[var(--primary)]'>Create an account</Link>
      </p>
      <form onSubmit={submit} className='mt-8 space-y-4'>
        <div className='space-y-2'>
          <Label htmlFor='email'>Email address</Label>
          <Input id='email' type='email' required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {message && <p className='text-sm text-[var(--success)]'>{message}</p>}
        {error && <p className='text-sm text-[var(--danger)]'>{error}</p>}
        <Button type='submit' className='w-full' disabled={loading}>
          {loading ? 'Sending…' : 'Reset password'}
        </Button>
        <Link to='/login' className='block'>
          <Button type='button' variant='outline' className='w-full'>Go to login</Button>
        </Link>
      </form>
    </AuthSplit>
  )
}
