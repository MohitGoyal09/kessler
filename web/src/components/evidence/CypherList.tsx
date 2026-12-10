import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import type { Query } from '../../lib/api'
import { Kicker } from '../ui'

function QueryCard({ q, index }: { q: Query; index: number }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(q.query)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      /* clipboard can be blocked; the text is still selectable */
    }
  }
  const params = Object.entries(q.params).filter(([, v]) => v !== null && v !== undefined)
  return (
    <li className="overflow-hidden rounded-xl border border-rule bg-surface shadow-card">
      <div className="flex items-center gap-2 border-b border-rule px-3 py-1.5 text-[12px] text-muted">
        <span className="font-mono tabular-nums">#{index + 1}</span>
        {q.runs > 1 && <span>ran {q.runs}×</span>}
        <button type="button" onClick={copy} className="press ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 hover:bg-paper-2 hover:text-ink" aria-label="Copy query">
          {copied ? <Check className="size-3.5 text-ok" /> : <Copy className="size-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre className="overflow-x-auto px-3 py-2.5 font-mono text-[12px] leading-relaxed whitespace-pre text-ink-2">{q.query}</pre>
      {params.length > 0 && (
        <div className="border-t border-rule px-3 py-1.5 font-mono text-[11.5px] text-muted">
          {params.map(([k, v]) => (
            <span key={k} className="mr-3 inline-block">
              ${k} = <span className="text-ink-2">{JSON.stringify(v)}</span>
            </span>
          ))}
        </div>
      )}
    </li>
  )
}

/** The exact Cypher each step ran on the Relate store, so every verdict can be checked by hand. */
export function CypherList({ queries }: { queries: Query[] }) {
  if (!queries.length) return <p className="px-5 py-6 text-[13px] text-muted">The queries behind each answer appear here.</p>
  return (
    <div className="h-full overflow-y-auto px-4 py-4">
      <Kicker className="mb-2">
        {queries.length} distinct Cypher {queries.length === 1 ? 'query' : 'queries'} on <span className="normal-case">data/precedents.rl</span>
      </Kicker>
      <ol className="space-y-3">
        {queries.map((q, i) => (
          <QueryCard key={i} q={q} index={i} />
        ))}
      </ol>
    </div>
  )
}
