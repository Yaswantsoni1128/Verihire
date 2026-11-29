import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { AuthCenter } from '@/components/auth/auth-split'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const res = await apiClient.post(API_ENDPOINTS.authPasswordResetConfirm, {
        token,
        new_password: password,
      })
      setMessage(res.data?.message || 'Password reset successfully.')
    } catch (err: any) {
      setError(err.response?.data?.detail || 'This reset link could not be used.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCenter>
      <h1 className='text-center text-3xl font-semibold'>Reset password</h1>
      <p className='mt-3 text-center text-sm leading-6 text-[var(--text-muted)]'>
        Choose a new password for the account linked to this reset link.
      </p>
      {!token ? (
        <p className='mt-6 text-center text-sm text-[var(--danger)]'>
          Open the reset link from your email. It includes the token this page needs.
        </p>
      ) : (
        <form onSubmit={submit} className='mt-8 w-full space-y-4'>
          <div className='space-y-2'>
            <Label htmlFor='password'>New password</Label>
            <div className='relative'>
              <Input id='password' type={show ? 'text' : 'password'} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type='button' className='absolute right-3 top-2.5 text-xs text-[var(--text-muted)]' onClick={() => setShow((v) => !v)}>
                {show ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>
          <div className='space-y-2'>
            <Label htmlFor='confirm'>Confirm password</Label>
            <Input id='confirm' type={show ? 'text' : 'password'} required minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          {message && <p className='text-sm text-[var(--success)]'>{message}</p>}
          {error && <p className='text-sm text-[var(--danger)]'>{typeof error === 'string' ? error : 'Reset failed.'}</p>}
          <Button type='submit' className='w-full' disabled={loading}>
            {loading ? 'Saving…' : 'Reset password'}
          </Button>
        </form>
      )}
      <Link to='/login' className='mt-6 block'>
        <Button type='button' variant='outline' className='w-full'>Go to login</Button>
      </Link>
    </AuthCenter>
  )
}
