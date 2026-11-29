import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { DeskShell } from '@/components/layout/desk-shell'
import { Button } from '@/components/ui/button'

type Notice = { id: number; title: string; body: string; read: boolean; application_id?: number | null }

export default function AlertsPage() {
  const navigate = useNavigate()
  const [notices, setNotices] = useState<Notice[]>([])

  useEffect(() => {
    apiClient.get<Notice[]>(API_ENDPOINTS.notifications).then((res) => setNotices(res.data || [])).catch(() => setNotices([]))
  }, [])

  const open = async (notice: Notice) => {
    if (!notice.read) {
      await apiClient.patch(API_ENDPOINTS.notificationRead(notice.id)).catch(() => undefined)
      setNotices((current) => current.map((item) => (item.id === notice.id ? { ...item, read: true } : item)))
    }
    if (notice.application_id) navigate(`/applications/${notice.application_id}/status`)
  }

  return (
    <DeskShell>
      <h1 className='text-2xl font-semibold'>Job alerts</h1>
      <p className='mt-1 text-sm text-[var(--text-muted)]'>Status changes from the verification path show up here.</p>
      <div className='mt-4 space-y-3'>
        {notices.length === 0 && (
          <p className='rounded-xl border border-[var(--border)] bg-white p-6 text-sm text-[var(--text-muted)]'>No alerts yet.</p>
        )}
        {notices.map((notice) => (
          <article key={notice.id} className='rounded-xl border border-[var(--border)] bg-white p-4'>
            <div className='flex items-start justify-between gap-3'>
              <div>
                <h2 className='font-semibold'>{notice.title}</h2>
                <p className='mt-1 text-sm text-[var(--text-muted)]'>{notice.body}</p>
              </div>
              {!notice.read && <span className='text-xs font-semibold text-[var(--primary)]'>New</span>}
            </div>
            <Button className='mt-3' size='sm' variant='outline' onClick={() => open(notice)}>Open</Button>
          </article>
        ))}
      </div>
    </DeskShell>
  )
}
