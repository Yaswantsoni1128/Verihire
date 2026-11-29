import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { PageContainer, PageHeader } from '@/components/ui/page-container'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

type Job = {
  id: number
  title: string
  organization: string | null
  status: string
}

export default function EmployersPage() {
  const navigate = useNavigate()
  const [jobs, setJobs] = useState<Job[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiClient
      .get<Job[]>(API_ENDPOINTS.jobs)
      .then((res) => setJobs(res.data || []))
      .finally(() => setLoading(false))
  }, [])

  const employers = useMemo(() => {
    const map = new Map<string, Job[]>()
    jobs
      .filter((job) => job.status === 'published')
      .forEach((job) => {
        const name = job.organization?.trim() || 'Independent recruiter'
        map.set(name, [...(map.get(name) || []), job])
      })
    return [...map.entries()]
      .map(([name, openings]) => ({ name, openings }))
      .filter((item) => item.name.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [jobs, search])

  return (
    <PageContainer>
      <PageHeader
        title='Find employers'
        subtitle='Organizations that currently have a published job on VeriHire.'
      />
      <div className='mb-5 rounded-lg border border-[var(--border)] bg-white p-3'>
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder='Search by organization'
          aria-label='Search employers'
        />
      </div>
      {loading ? (
        <p className='text-sm text-[var(--text-muted)]'>Loading employers…</p>
      ) : employers.length === 0 ? (
        <p className='rounded-lg border border-[var(--border)] bg-white p-8 text-sm text-[var(--text-muted)]'>
          No published employers match this search.
        </p>
      ) : (
        <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
          {employers.map((employer) => (
            <article key={employer.name} className='rounded-xl border border-[var(--border)] bg-white p-4'>
              <div className='flex items-center gap-3'>
                <span className='flex h-12 w-12 items-center justify-center rounded-lg bg-[var(--primary)] text-sm font-bold text-white'>
                  {employer.name.slice(0, 2).toUpperCase()}
                </span>
                <div className='min-w-0'>
                  <h2 className='truncate text-base font-semibold'>{employer.name}</h2>
                  <p className='text-xs text-[var(--text-muted)]'>Published on VeriHire</p>
                </div>
              </div>
              <Button
                variant='secondary'
                className='mt-4 w-full'
                onClick={() => navigate(`/jobs`)}
              >
                Open positions ({employer.openings.length})
              </Button>
            </article>
          ))}
        </div>
      )}
    </PageContainer>
  )
}
