import { Component } from 'react'
import type { ReactNode } from 'react'

const KEY = 'pm.fell'

/**
 * If something goes wrong while the app is being drawn, React takes everything away and an empty white page stays. Instead it starts anew
 * by itself, once in two minutes; should it fall over again, a button says so. What was being written is kept on the device as always.
 * For us one line in the server's log: what went wrong and where in the program, nothing of a mail.
 */
export class Safe extends Component<{ children: ReactNode }, { fell: boolean }> {
  state = { fell: false }
  static getDerivedStateFromError = () => ({ fell: true })
  componentDidCatch(e: unknown): void {
    console.error(e)
    // (words in quotes can be a mail's own: left out)
    const why = e instanceof Error ? `${e.name} ${e.message.replace(/"[^"]*"?|'[^']{20,}'?/g, '')} ${/index-[^)\s]*?(:\d+:\d+)/.exec(e.stack ?? '')?.[1] ?? ''}`.replace(/:/g, '.').slice(0, 60) : 'unknown'
    void fetch('/api/activity', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind: 'sendproblem', code: 0, stage: 'draw', attempts: 1, refused: false, why }) }).catch(() => undefined)
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 120_000) return
      sessionStorage.setItem(KEY, String(Date.now()))
    } catch {
      return
    }
    window.setTimeout(() => window.location.reload(), 300)
  }
  render(): ReactNode {
    if (!this.state.fell) return this.props.children
    return (
      <div role="alert" style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center', justifyContent: 'center', background: 'var(--first-sheet, #fff)', color: 'var(--label)' }}>
        <div>Pivot Mail has to open again.</div>
        <button type="button" className="btn primary" onClick={() => window.location.reload()}>
          Open again
        </button>
      </div>
    )
  }
}
