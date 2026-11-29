import { Component, type ErrorInfo, type ReactNode } from 'react'

type Props = { children: ReactNode }
type State = { failed: boolean }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI error', error.message, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className='mx-auto max-w-lg px-6 py-20 text-center'>
        <h1 className='text-2xl font-semibold'>This screen could not be shown</h1>
        <p className='mt-2 text-sm text-[var(--text-muted)]'>
          The page hit an unexpected problem. Your saved work in other screens is unchanged.
        </p>
        <button
          type='button'
          className='mt-6 rounded-md bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white'
          onClick={() => window.location.assign('/')}
        >
          Back home
        </button>
      </div>
    )
  }
}
