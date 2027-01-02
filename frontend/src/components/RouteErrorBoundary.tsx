import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertCircle, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

/** Friendly error boundary for lazy-chunk loading or runtime rendering failures. */
export class RouteErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred while loading this page.',
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Keep UI clean without leaking stack traces
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: '' })
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[45vh] items-center justify-center p-6">
          <div className="w-full max-w-md rounded-lg border border-border bg-surface p-6 text-center shadow-card">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-missing-bg text-missing">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-foreground">Unable to load this page</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              A temporary network hiccup or updated deployment may have interrupted loading.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <Button type="button" size="sm" onClick={this.handleRetry}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </Button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
