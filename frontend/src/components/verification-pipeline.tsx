import { useEffect, useRef, useState } from 'react'

const STAGES = [
  { id: 'submitted', label: 'Submitted', detail: 'The application is in the system.' },
  { id: 'files', label: 'File check', detail: 'Format, size, and file type are checked.' },
  { id: 'read', label: 'Text read', detail: 'OCR reads the uploaded documents.' },
  { id: 'match', label: 'Field match', detail: 'Name, PAN, and Aadhaar are compared with the form.' },
  { id: 'review', label: 'Human review', detail: 'A recruiter checks anything the system cannot confirm.' },
  { id: 'eligibility', label: 'Eligibility', detail: 'Education, marks, and experience are checked against the job.' },
  { id: 'screening', label: 'Screening', detail: 'Pass or fail for this role.' },
  { id: 'certificate', label: 'Certificate check', detail: 'Authenticity of certificates. This check has not run.' },
  { id: 'interview', label: 'Interview', detail: 'Invite and schedule.' },
  { id: 'decision', label: 'Decision', detail: 'The hiring outcome is recorded.' },
] as const

function activeIndex(status: string) {
  switch (status) {
    case 'DRAFT':
      return -1
    case 'SUBMITTED':
      return 0
    case 'PROCESSING':
      return 2
    case 'ACTION_REQUIRED':
      return 1
    case 'MANUAL_REVIEW':
      return 4
    case 'ELIGIBILITY_CHECK':
      return 5
    case 'SCREENING_PASSED':
    case 'SCREENING_FAILED':
      return 6
    case 'INTERVIEW_INVITED':
    case 'INTERVIEW_SCHEDULED':
      return 8
    case 'REJECTED':
    case 'WITHDRAWN':
      return 9
    default:
      return 0
  }
}

export function VerificationPipeline({
  status,
  outcome,
  preview = false,
}: {
  status?: string
  outcome?: string | null
  preview?: boolean
}) {
  const index = preview ? -1 : activeIndex(status || 'SUBMITTED')
  const withdrawn = status === 'WITHDRAWN'
  const scroller = useRef<HTMLDivElement>(null)
  const currentCard = useRef<HTMLLIElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(true)

  function syncEdges() {
    const node = scroller.current
    if (!node) return
    setCanLeft(node.scrollLeft > 8)
    setCanRight(node.scrollLeft + node.clientWidth < node.scrollWidth - 8)
  }

  useEffect(() => {
    const node = scroller.current
    const card = currentCard.current
    if (node && card) {
      const left = card.offsetLeft - node.clientWidth / 2 + card.clientWidth / 2
      node.scrollTo({ left: Math.max(0, left) })
    }
    syncEdges()
  }, [index])

  function slide(direction: number) {
    const node = scroller.current
    if (!node) return
    const items = Array.from(node.querySelectorAll('li'))
    const target =
      direction > 0
        ? items.find((item) => item.offsetLeft > node.scrollLeft + 24)
        : [...items].reverse().find((item) => item.offsetLeft < node.scrollLeft - 24)
    if (!target) return
    node.scrollTo({ left: Math.max(0, target.offsetLeft - 8), behavior: 'smooth' })
  }

  return (
    <section className='rounded-[16px] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5'>
      <div className='flex items-end justify-between gap-3'>
        <div className='min-w-0'>
          <h2 className='text-base font-semibold text-[var(--text-primary)]'>Verification path</h2>
          <p className='mt-0.5 text-sm text-[var(--text-muted)]'>
            Slide across the checks for this job. A field match is not proof a certificate is genuine.
          </p>
          {outcome && (
            <p className='mt-1 text-xs font-semibold uppercase tracking-wide text-[var(--primary)]'>
              Document result: {outcome.replace(/_/g, ' ')}
            </p>
          )}
        </div>
        <div className='flex shrink-0 gap-1.5'>
          <button
            type='button'
            aria-label='Previous stages'
            disabled={!canLeft}
            onClick={() => slide(-1)}
            className='flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--text-primary)] disabled:opacity-35'
          >
            ‹
          </button>
          <button
            type='button'
            aria-label='Next stages'
            disabled={!canRight}
            onClick={() => slide(1)}
            className='flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)] text-sm text-[var(--text-primary)] disabled:opacity-35'
          >
            ›
          </button>
        </div>
      </div>

      <div className='relative mt-4'>
        <div
          ref={scroller}
          onScroll={syncEdges}
          className='snap-x snap-mandatory overflow-x-auto scroll-px-2 pb-3 [scrollbar-width:thin]'
        >
          <ol className='flex w-max items-center pr-2'>
            {STAGES.map((stage, stageIndex) => {
              const current = index === stageIndex
              const failedHere =
                current &&
                ((status === 'SCREENING_FAILED' && stageIndex === 6) ||
                  (status === 'REJECTED' && stageIndex === 9) ||
                  withdrawn)
              const tone = failedHere
                ? 'border-[var(--danger)] bg-[var(--danger-tint)] text-[var(--danger)] shadow-[0_8px_20px_rgba(180,35,24,0.12)]'
                : current
                  ? 'border-[var(--primary)] bg-[var(--primary-tint)] text-[var(--primary)] shadow-[0_8px_20px_rgba(10,101,204,0.16)]'
                  : 'border-[var(--border)] bg-[var(--background)] text-[var(--text-primary)]'
              const chip = !current
                ? ''
                : failedHere
                  ? withdrawn
                    ? 'Withdrawn'
                    : 'Needs attention'
                  : 'You are here'

              return (
                <li
                  key={stage.id}
                  ref={current ? currentCard : undefined}
                  className='flex shrink-0 snap-start items-stretch'
                >
                  <article className={`flex h-[148px] w-[210px] flex-col rounded-[22px] border px-4 py-4 ${tone}`}>
                    <div className='flex items-center gap-2'>
                      <span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-xs font-bold'>
                        {failedHere ? '!' : stageIndex + 1}
                      </span>
                      <p className='text-sm font-semibold leading-tight'>{stage.label}</p>
                    </div>
                    <p className='mt-2 text-xs leading-5 opacity-90'>{stage.detail}</p>
                    {chip && <p className='mt-auto text-[10px] font-semibold uppercase tracking-wide'>{chip}</p>}
                  </article>
                  {stageIndex < STAGES.length - 1 && (
                    <span aria-hidden className='mx-1.5 h-px w-5 bg-[var(--border)]' />
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
