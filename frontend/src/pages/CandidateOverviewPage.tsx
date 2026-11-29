import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/contexts/auth'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { DeskShell } from '@/components/layout/desk-shell'
import { Button } from '@/components/ui/button'
import { savedJobIds } from '@/lib/saved-jobs'

type Application = { id: number; status: string; submitted_at: string | null; job_id: number }
type Job = { id: number; title: string; organization: string | null }
type Notice = { id: number; read: boolean }

export default function CandidateOverviewPage() {
  const { user } = useAuth()
  const [applications, setApplications] = useState<Application[]>([])
  const [jobs, setJobs] = useState<Record<number, Job>>({})
  const [alerts, setAlerts] = useState(0)

  useEffect(() => {
    Promise.all([
      apiClient.get<Application[]>(API_ENDPOINTS.applications),
      apiClient.get<Job[]>(API_ENDPOINTS.jobs),
      apiClient.get<Notice[]>(API_ENDPOINTS.notifications).catch(() => ({ data: [] })),
    ]).then(([apps, jobList, notices]) => {
      setApplications(apps.data || [])
      const map: Record<number, Job> = {}
      ;(jobList.data || []).forEach((job) => {
        map[job.id] = job
      })
      setJobs(map)
      setAlerts((notices.data || []).filter((notice) => !notice.read).length)
    })
  }, [])

  const saved = savedJobIds(user?.id).length
  const name = user?.full_name || user?.email || 'there'

  return (
    <DeskShell>
      <h1 className='text-2xl font-semibold'>Hello, {name}</h1>
      <p className='mt-1 text-sm text-[var(--text-muted)]'>Your applications, saved roles, and verification updates.</p>
      <div className='mt-5 grid gap-3 sm:grid-cols-3'>
        <Stat label='Applied jobs' value={applications.length} tint='bg-[var(--primary-tint)]' />
        <Stat label='Saved jobs' value={saved} tint='bg-[var(--warning-tint)]' />
        <Stat label='Job alerts' value={alerts} tint='bg-[var(--success-tint)]' />
      </div>
      {!user?.full_name && (
        <div className='mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--danger)] px-4 py-4 text-white'>
          <p className='text-sm'>Your profile name is missing. Add it before you apply, so the field match has a name to compare.</p>
          <Link to='/profile' className='rounded-md bg-white px-4 py-2 text-sm font-semibold text-[var(--danger)]'>Edit profile</Link>
        </div>
      )}
      <div className='mt-6 flex items-center justify-between'>
        <h2 className='text-lg font-semibold'>Recently applied</h2>
        <Link to='/applications' className='text-sm font-medium text-[var(--primary)]'>View all</Link>
      </div>
      <div className='mt-3 overflow-x-auto rounded-xl border border-[var(--border)] bg-white'>
        <table className='w-full min-w-[640px] text-left text-sm'>
          <thead className='bg-[var(--background)] text-xs uppercase text-[var(--text-muted)]'>
            <tr>
              <th className='px-4 py-3 font-medium'>Job</th>
              <th className='px-4 py-3 font-medium'>Date applied</th>
              <th className='px-4 py-3 font-medium'>Status</th>
              <th className='px-4 py-3 font-medium'>Action</th>
            </tr>
          </thead>
          <tbody>
            {applications.slice(0, 5).map((app) => (
              <tr key={app.id} className='border-t border-[var(--border)]'>
                <td className='px-4 py-3 font-medium'>{jobs[app.job_id]?.title || `Job #${app.job_id}`}</td>
                <td className='px-4 py-3 text-[var(--text-muted)]'>{app.submitted_at ? new Date(app.submitted_at).toLocaleDateString() : 'Draft'}</td>
                <td className='px-4 py-3'>{app.status.replace(/_/g, ' ')}</td>
                <td className='px-4 py-3'>
                  <Button size='sm' variant='outline' onClick={() => { window.location.assign(`/applications/${app.id}/status`) }}>
                    View details
                  </Button>
                </td>
              </tr>
            ))}
            {applications.length === 0 && (
              <tr>
                <td colSpan={4} className='px-4 py-8 text-sm text-[var(--text-muted)]'>No applications yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </DeskShell>
  )
}

function Stat({ label, value, tint }: { label: string; value: number; tint: string }) {
  return (
    <article className={`rounded-xl p-4 ${tint}`}>
      <p className='text-2xl font-semibold'>{value}</p>
      <p className='text-sm text-[var(--text-body)]'>{label}</p>
    </article>
  )
}
