import { QueryClientProvider } from '@tanstack/react-query'
import { ReactQueryDevtools } from '@tanstack/react-query-devtools'
import { QueryClient } from '@tanstack/react-query'
import { AuthProvider } from '@/contexts/auth'
import { Router } from '@/routes/router'
import { ToastProvider } from '@/hooks/use-toast'
import { ErrorBoundary } from '@/components/error-boundary'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
})

export function AppWithProviders() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <ErrorBoundary>
          <Router />
          </ErrorBoundary>
          {import.meta.env.DEBUG === 'true' && <ReactQueryDevtools initialIsOpen={false} />}
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
