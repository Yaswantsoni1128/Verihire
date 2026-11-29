import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/contexts/auth'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { DeskShell } from '@/components/layout/desk-shell'
import { Button } from '@/components/ui/button'
import { savedJobIds, toggleSavedJob } from '@/lib/saved-jobs'

type Job = { id: number; title: string; organization: string | null; status: string }

export default function SavedJobsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [jobs, setJobs] = useState<Job[]>([])
  const [saved, setSaved] = useState<number[]>([])

  useEffect(() => {
    setSaved(savedJobIds(user?.id))
    apiClient.get<Job[]>(API_ENDPOINTS.jobs).then((res) => setJobs(res.data || []))
  }, [user?.id])

  const rows = jobs.filter((job) => saved.includes(job.id))

  return (
    <DeskShell>
      <h1 className='text-2xl font-semibold'>Saved jobs ({rows.length})</h1>
      <p className='mt-1 text-sm text-[var(--text-muted)]'>Roles you marked on a job page. Saving a job does not submit an application.</p>
      <div className='mt-4 space-y-3'>
        {rows.length === 0 && (
          <p className='rounded-xl border border-[var(--border)] bg-white p-6 text-sm text-[var(--text-muted)]'>No saved jobs yet.</p>
        )}
        {rows.map((job) => (
          <article key={job.id} className='flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-white p-4'>
            <div>
              <h2 className='font-semibold'>{job.title}</h2>
              <p className='text-sm text-[var(--text-muted)]'>{job.organization || 'Organization not listed'}</p>
            </div>
            <div className='flex gap-2'>
              <Button variant='outline' onClick={() => navigate(`/jobs/${job.id}`)}>View details</Button>
              <Button
                variant='ghost'
                onClick={() => {
                  toggleSavedJob(user?.id, job.id)
                  setSaved(savedJobIds(user?.id))
                }}
              >
                Remove
              </Button>
            </div>
          </article>
        ))}
      </div>
    </DeskShell>
  )
}
