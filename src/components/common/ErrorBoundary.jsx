import React from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4 text-red-600 shadow-sm">
            <AlertTriangle size={32} />
          </div>
          <h2 className="text-lg font-black text-gray-900 mb-1">Something went wrong</h2>
          <p className="text-xs text-gray-500 max-w-sm mb-4">
            An unexpected error occurred while loading this view.
          </p>
          <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-left max-w-md w-full mb-6 text-[11px] font-mono text-red-800 break-words overflow-auto max-h-32">
            {this.state.error?.message || 'Unknown error'}
          </div>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, error: null })
              window.location.reload()
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-md active:scale-95 transition-all"
          >
            <RefreshCw size={14} />
            <span>Reload Application</span>
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
