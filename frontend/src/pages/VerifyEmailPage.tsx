import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { AuthCenter } from '@/components/auth/auth-split'

export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [message, setMessage] = useState(token ? 'Checking the verification link…' : '')
  const [ok, setOk] = useState(false)

  useEffect(() => {
    if (!token) return
    apiClient
      .get(API_ENDPOINTS.authVerifyEmail, { params: { token } })
      .then((res) => {
        setOk(true)
        setMessage(res.data?.message || 'Email verified successfully.')
      })
      .catch((err) => {
        setOk(false)
        setMessage(err.response?.data?.detail || 'This verification link could not be used.')
      })
  }, [token])

  return (
    <AuthCenter>
      <h1 className='text-center text-3xl font-semibold'>Email verification</h1>
      <p className='mt-3 text-center text-sm leading-6 text-[var(--text-muted)]'>
        {token
          ? message
          : 'Open the verification link from your email. VeriHire confirms the account from that link, not from a code typed here.'}
      </p>
      <Link to='/login' className={`mt-8 text-sm font-semibold ${ok ? 'text-[var(--success)]' : 'text-[var(--primary)]'}`}>
        Continue to sign in
      </Link>
    </AuthCenter>
  )
}
