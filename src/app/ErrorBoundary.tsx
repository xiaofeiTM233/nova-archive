import { Component, type ReactNode } from 'react'

interface State {
  error: Error | null
}

/** 错误边界：渲染异常时显示错误信息而非白屏。 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render(): ReactNode {
    if (this.state.error !== null) {
      return (
        <div className="mx-auto my-8 max-w-2xl rounded-game border border-ss-danger/50 bg-white p-6 shadow-pop">
          <p className="text-sm font-bold text-ss-danger">页面渲染出错</p>
          <pre className="mt-3 max-h-64 overflow-auto whitespace-pre-wrap rounded-card bg-ss-tint p-3 font-mono text-xs leading-relaxed text-ss-ink">
            {this.state.error.message}
            {'\n'}
            {this.state.error.stack ?? ''}
          </pre>
          <button
            type="button"
            onClick={() => this.setState({ error: null })}
            className="mt-3 rounded-pill bg-ss-primary px-4 py-1.5 text-xs font-semibold text-white"
          >
            重试
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
