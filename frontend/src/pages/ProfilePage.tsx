import { useAuth } from '@/contexts/auth'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { FileText, User, Mail, Shield } from 'lucide-react'
import { PageContainer, PageHeader } from '@/components/ui/page-container'

export default function ProfilePage() {
  const { user } = useAuth()

  if (!user) {
    return (
      <PageContainer>
        <PageHeader title='Profile' subtitle='Your account details.' />
        <EmptyState
          title='Not signed in'
          description='Please sign in to view your profile.'
          icon={<User className='h-10 w-10' />}
          iconVariant='primary'
        />
      </PageContainer>
    )
  }

  return (
    <PageContainer maxWidth='720px'>
      <PageHeader title='Profile' subtitle='Your account details.' />
      <Card variant='elevated' className='overflow-hidden'>
        <div className='h-2 bg-gradient-to-r from-[var(--primary)] via-[var(--teal)] to-[var(--accent)]' />
        <CardHeader>
          <div className='flex items-center gap-4'>
            <div className='h-16 w-16 rounded-full bg-gradient-to-br from-[var(--primary)] to-[var(--teal)] flex items-center justify-center text-white text-2xl font-bold shadow-[var(--glow)]'>
              {(user.full_name || user.email).charAt(0).toUpperCase()}
            </div>
            <div>
              <CardTitle className='text-xl'>{user.full_name || 'No name set'}</CardTitle>
              <CardDescription className='flex items-center gap-1.5 mt-1'>
                <Mail className='h-3.5 w-3.5' />
                {user.email}
              </CardDescription>
              <Badge variant='outline' className='mt-2 text-[10px] px-2 py-0.5'>
                {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className='space-y-4'>
          <div className='grid gap-4 sm:grid-cols-2'>
            <div className='p-4 rounded-[12px] bg-[var(--primary-tint)]/50 border border-[var(--primary-tint)]'>
              <div className='flex items-center gap-2 mb-1'>
                <Shield className='h-4 w-4 text-[var(--primary)]' />
                <span className='text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider'>Role</span>
              </div>
              <p className='text-sm font-semibold text-[var(--text-primary)]'>{user.role.charAt(0).toUpperCase() + user.role.slice(1)}</p>
            </div>
            <div className='p-4 rounded-[12px] bg-[var(--teal-tint)]/50 border border-[var(--teal-tint)]'>
              <div className='flex items-center gap-2 mb-1'>
                <User className='h-4 w-4 text-[var(--teal)]' />
                <span className='text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider'>Status</span>
              </div>
              <p className='text-sm font-semibold text-[var(--text-primary)]'>{user.is_active ? 'Active' : 'Inactive'}</p>
            </div>
          </div>
          <div className='p-4 rounded-[12px] bg-neutral-50 border border-[var(--border)]'>
            <div className='flex items-center gap-2 mb-1'>
              <FileText className='h-4 w-4 text-[var(--text-muted)]' />
              <span className='text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider'>Email verified</span>
            </div>
            <p className='text-sm font-semibold text-[var(--text-primary)]'>{user.is_verified ? 'Yes' : 'No'}</p>
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  )
}
