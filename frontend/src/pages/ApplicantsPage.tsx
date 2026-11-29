import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { DeskShell } from '@/components/layout/desk-shell'
import { Button } from '@/components/ui/button'

type Job = { id: number; title: string }
type Application = {
  id: number
  status: string
  submitted_at: string | null
  application_data?: { full_name?: string; email?: string } | null
}

export default function ApplicantsPage() {
  const navigate = useNavigate()
  const [rows, setRows] = useState<Array<Application & { jobTitle: string }>>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiClient.get<Job[]>(API_ENDPOINTS.jobs).then(async (res) => {
      const jobs = res.data || []
      const lists = await Promise.all(
        jobs.map((job) =>
          apiClient
            .get<Application[]>(API_ENDPOINTS.applicationsForJob(job.id))
            .then((apps) => (apps.data || []).map((app) => ({ ...app, jobTitle: job.title })))
            .catch(() => []),
        ),
      )
      setRows(lists.flat())
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  return (
    <DeskShell>
      <h1 className='text-2xl font-semibold'>Applicants ({rows.length})</h1>
      <p className='mt-1 text-sm text-[var(--text-muted)]'>People who applied to jobs you posted. Open a row to review the verification path.</p>
      {loading ? (
        <p className='mt-4 text-sm text-[var(--text-muted)]'>Loading applicants…</p>
      ) : (
        <div className='mt-4 overflow-x-auto rounded-xl border border-[var(--border)] bg-white'>
          <table className='w-full min-w-[680px] text-left text-sm'>
            <thead className='bg-[var(--background)] text-xs uppercase text-[var(--text-muted)]'>
              <tr>
                <th className='px-4 py-3 font-medium'>Candidate</th>
                <th className='px-4 py-3 font-medium'>Job</th>
                <th className='px-4 py-3 font-medium'>Status</th>
                <th className='px-4 py-3 font-medium'>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className='border-t border-[var(--border)]'>
                  <td className='px-4 py-3'>
                    <p className='font-medium'>{row.application_data?.full_name || `Application #${row.id}`}</p>
                    <p className='text-xs text-[var(--text-muted)]'>{row.application_data?.email || ''}</p>
                  </td>
                  <td className='px-4 py-3'>{row.jobTitle}</td>
                  <td className='px-4 py-3'>{row.status.replace(/_/g, ' ')}</td>
                  <td className='px-4 py-3'>
                    <Button size='sm' variant='outline' onClick={() => navigate(`/applications/${row.id}/status`)}>Review</Button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={4} className='px-4 py-8 text-sm text-[var(--text-muted)]'>No applicants yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </DeskShell>
  )
}
