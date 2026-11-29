import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { TopNav } from './top-nav'
import { SiteFooter } from './site-footer'
import { useAuth } from '@/contexts/auth'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { Button } from '@/components/ui/button'
import { toast } from '@/hooks/use-toast'
import { apiErrorMessage } from '@/lib/api-error'

export function Layout() {
  const { user } = useAuth()
  const [sending, setSending] = useState(false)

  const resend = async () => {
    setSending(true)
    try {
      const res = await apiClient.post(API_ENDPOINTS.authResendVerification)
      toast({ variant: 'success', title: 'Verification email', description: res.data?.message || 'Sent.' })
    } catch (err) {
      toast({ variant: 'error', title: 'Verification email', description: apiErrorMessage(err, 'The email could not be sent.') })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className='flex min-h-screen flex-col bg-[var(--background)]'>
      <TopNav />
      <main className='flex-1 pt-16 pb-10'>
        {/* {user && !user.is_verified && (
          <div className='border-b border-[var(--border)] bg-[var(--primary-tint)] px-4 py-3 sm:px-6'>
            <div className='mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3'>
              <p className='text-sm text-[var(--text-primary)]'>
                {user.email} is not verified yet. Open the link in the verification email to confirm it.
              </p>
              <Button type='button' size='sm' variant='outline' loading={sending} onClick={resend}>
                Resend email
              </Button>
            </div>
          </div>
        )} */}
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}
