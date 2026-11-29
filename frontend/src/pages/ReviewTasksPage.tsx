import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { FileText, Clock, CheckCircle2, AlertCircle } from 'lucide-react'
import { PageContainer, PageHeader } from '@/components/ui/page-container'

type ReviewTask = {
  id: number
  application_id: number
  task_type: string
  status: string
  priority: string
  created_at: string
}

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  open: 'warning',
  resolved: 'success',
  escalated: 'destructive',
}

export default function ReviewTasksPage() {
  const navigate = useNavigate()
  const [tasks, setTasks] = useState<ReviewTask[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    apiClient
      .get<ReviewTask[]>(API_ENDPOINTS.reviewTasks)
      .then((res) => setTasks(res.data || []))
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <PageContainer>
        <PageHeader title='Review tasks' subtitle='Applications requiring manual review.' />
        <div className='grid gap-6 sm:grid-cols-2 lg:grid-cols-3'>
          {[1, 2, 3].map((i) => (
            <Card key={i} className='h-[160px]'>
              <CardContent className='p-0 pt-6'>
                <div className='h-8 w-1/3 bg-neutral-200 rounded-md mb-4' />
                <div className='h-4 w-full bg-neutral-200 rounded-md mb-2' />
                <div className='h-4 w-3/4 bg-neutral-200 rounded-md' />
              </CardContent>
            </Card>
          ))}
        </div>
      </PageContainer>
    )
  }

  return (
    <PageContainer>
      <PageHeader
        title='Review tasks'
        subtitle='Applications flagged for manual review.'
        actions={
          <Badge variant='outline' className='text-xs'>
            {tasks.filter((t) => t.status === 'open').length} open
          </Badge>
        }
      />
      {tasks.length === 0 ? (
        <EmptyState
          title='No review tasks'
          description='No applications are currently flagged for manual review.'
          icon={<CheckCircle2 className='h-10 w-10' />}
          iconVariant='primary'
        />
      ) : (
        <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-3'>
          {tasks.map((task) => (
            <Card key={task.id} variant='elevated' className='overflow-hidden'>
              <div className='h-1 bg-gradient-to-r from-[var(--warning)] to-[var(--accent)]' />
              <CardHeader>
                <div className='flex items-start justify-between gap-2'>
                  <CardTitle className='text-base'>Task #{task.id}</CardTitle>
                  <Badge variant={STATUS_VARIANT[task.status] || 'secondary'} className='text-[10px]'>
                    {task.status}
                  </Badge>
                </div>
                <CardDescription className='text-xs'>
                  Application #{task.application_id}
                </CardDescription>
              </CardHeader>
              <CardContent className='space-y-2 pt-0'>
                <div className='flex items-center gap-2 text-sm text-[var(--text-muted)]'>
                  <FileText className='h-4 w-4' />
                  <span className='capitalize'>{task.task_type.replace(/_/g, ' ')}</span>
                </div>
                <div className='flex items-center gap-2 text-sm text-[var(--text-muted)]'>
                  <AlertCircle className='h-4 w-4' />
                  <span>Priority: {task.priority}</span>
                </div>
                <div className='flex items-center gap-2 text-sm text-[var(--text-muted)]'>
                  <Clock className='h-4 w-4' />
                  <span>{new Date(task.created_at).toLocaleDateString()}</span>
                </div>
                <Button
                  variant='outline'
                  size='sm'
                  className='w-full'
                  onClick={() => navigate(`/applications/${task.application_id}/status`)}
                >
                  Open applicant
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </PageContainer>
  )
}
