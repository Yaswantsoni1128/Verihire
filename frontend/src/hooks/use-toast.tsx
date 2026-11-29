import type { ReactNode } from 'react'
import { Toaster, toast as hotToast } from 'react-hot-toast'

type ToastVariant = 'success' | 'error' | 'warning' | 'info'

type ToastInput = {
  title?: string
  description?: string
  variant?: ToastVariant
}

function messageOf(input: ToastInput) {
  const title = input.title?.trim() || ''
  const description = input.description?.trim() || ''
  if (title && description) return `${title}\n${description}`
  return title || description || 'Notice'
}

export function toast(input: ToastInput) {
  const message = messageOf(input)
  const id = `${input.variant || 'info'}|${message}`
  const options = { id, duration: 4000 }
  if (input.variant === 'success') hotToast.success(message, options)
  else if (input.variant === 'error') hotToast.error(message, options)
  else if (input.variant === 'warning') hotToast(message, { ...options, icon: '!' })
  else hotToast(message, options)
  return { id, dismiss: () => hotToast.dismiss(id), update: () => undefined }
}

export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            maxWidth: '360px',
            whiteSpace: 'pre-line',
          },
        }}
      />
      {children}
    </>
  )
}
