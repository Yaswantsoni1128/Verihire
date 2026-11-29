import * as React from 'react'
import { cn } from '@/lib/utils'
import { Upload, FileCheck } from 'lucide-react'

interface FileDropzoneProps {
  label: string
  acceptedTypes?: string
  maxSizeMB?: number
  value?: File | null
  onChange: (file: File | null) => void
  disabled?: boolean
  className?: string
}

export const FileDropzone: React.FC<FileDropzoneProps> = ({
  label,
  acceptedTypes = '.pdf,.jpg,.jpeg,.png',
  maxSizeMB = 5,
  value,
  onChange,
  disabled = false,
  className,
}) => {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [dragActive, setDragActive] = React.useState(false)

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragActive(false)
    const file = e.dataTransfer.files[0]
    if (file) onChange(file)
  }

  const handleClick = () => {
    inputRef.current?.click()
  }

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) onChange(file)
    e.target.value = ''
  }

  const showPreview = Boolean(value)

  return (
    <div
      className={cn(
        'relative group cursor-pointer rounded-[12px] border-2 border-dashed p-6 text-center transition-colors',
        disabled
          ? 'border-[var(--border)] bg-neutral-50 text-[var(--text-muted)] cursor-not-allowed'
          : dragActive || showPreview
            ? 'border-[var(--primary)] bg-[var(--primary-tint)] text-[var(--primary)]'
            : 'border-[var(--border)] bg-[var(--surface)] hover:border-[var(--primary)] hover:text-[var(--primary)]',
        className,
      )}
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled) setDragActive(true)
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
      onClick={handleClick}
      role='button'
      tabIndex={0}
      aria-label={label}
      aria-pressed={showPreview}
    >
      <input
        ref={inputRef}
        type='file'
        accept={acceptedTypes}
        onChange={handleFileInput}
        hidden
        disabled={disabled}
      />
      {showPreview && value ? (
        <div className='flex flex-col items-center gap-2'>
          <FileCheck className='h-6 w-6 text-[var(--success)]' />
          <div className='text-left w-full'>
            <p className='text-sm font-medium text-[var(--text-primary)] truncate' title={value.name}>
              {value.name}
            </p>
            <p className='text-xs text-[var(--text-muted)]'>
              {(value.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </div>
          <div className='flex gap-2'>
            <button
              type='button'
              onClick={(e) => {
                e.stopPropagation()
                onChange(null)
              }}
              className='text-xs text-[var(--text-muted)] underline underline-offset-4 hover:text-[var(--danger)]'
            >
              Remove
            </button>
            <button
              type='button'
              onClick={(e) => {
                e.stopPropagation()
                inputRef.current?.click()
              }}
              className='text-xs text-[var(--primary)] underline underline-offset-4 hover:text-[var(--primary-hover)]'
            >
              Replace
            </button>
          </div>
        </div>
      ) : (
        <div className='flex flex-col items-center gap-3'>
          <Upload className='h-6 w-6' />
          <p className='text-sm font-medium text-[var(--text-primary)]'>{label}</p>
          <p className='text-xs text-[var(--text-muted)]'>
            Drag & drop or click to browse
          </p>
          <p className='text-xs text-[var(--text-muted)]'>
            {acceptedTypes} • Max {maxSizeMB}MB
          </p>
        </div>
      )}
    </div>
  )
}
FileDropzone.displayName = 'FileDropzone'
