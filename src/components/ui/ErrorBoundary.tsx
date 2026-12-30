import { Component, type ReactNode } from 'react'

export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white flex items-center justify-center font-black text-2xl">G</div>
          <p className="text-lg font-bold">Kuch gadbad ho gayi</p>
          <p className="text-gray-500 text-sm max-w-sm">{this.state.error.message}</p>
          <button onClick={() => { this.setState({ error: null }); window.location.hash = '#/' }} className="bg-violet-600 text-white font-semibold rounded-lg px-4 py-2">
            Dashboard par wapas jao
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
