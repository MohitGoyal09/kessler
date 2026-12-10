import { ArrowDown, MessageSquare } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Composer } from '@/components/inputs'
import { PageHeader, StatusBar, type Section } from '@/components/shell'
import { TurnView } from '@/components/thread/TurnView'
import type { Turn } from '@/components/thread/types'
import { Button } from '@/components/ui/button'
import { go } from '@/lib/router'

export const EXAMPLE_QUESTIONS = [
  'Which battery problems were learned at several centres but never linked?',
  'What went wrong on Mars Climate Orbiter, and which later missions hit the same failure?',
  'Show me connector mishaps where an earlier fix was never verified.',
]

interface Props {
  section: Section
  onSearch: () => void
  turns: Turn[]
  busy: boolean
  agent: boolean
  onAsk: (q: string) => void
  onStop: () => void
  onRetry: (turnId: string) => void
}

/** Ask (message-parts pattern from chatcn on 21st.dev): question, tool steps with timings, answer with lesson links. */
export function AskPage({ section, onSearch, turns, busy, agent, onAsk, onStop, onRetry }: Props) {
  const end = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLElement>(null)
  const [pinned, setPinned] = useState(true)
  // Follow the answer while it streams, unless the reader scrolled up; then offer a way back.
  useEffect(() => {
    if (pinned) end.current?.scrollIntoView({ block: 'end' }) // braces: newer browsers return a Promise here, which React would treat as a cleanup
  }, [turns, pinned])
  const onScroll = () => {
    const el = scroller.current
    if (el) setPinned(el.scrollHeight - el.scrollTop - el.clientHeight < 80)
  }
  const queries = turns.flatMap((t) => t.queries)
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <PageHeader section={section} onSearch={onSearch} crumbs={[{ label: 'Ask' }]} />
      <main ref={scroller} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[760px] px-4 py-7 sm:px-8">
          {turns.length === 0 && (
            <div>
              <h1 className="text-[24px] font-semibold tracking-[-0.015em]">Ask the lessons</h1>
              <p className="mt-1.5 text-[14px] text-muted-foreground">Answers come only from the graph, and cite every lesson used. Each step and its Cypher are kept.</p>
              {agent ? (
                <ul className="mt-6 border-t border-border">
                  {EXAMPLE_QUESTIONS.map((q) => (
                    <li key={q} className="border-b border-border">
                      <button type="button" onClick={() => onAsk(q)} disabled={busy} className="press flex w-full items-center gap-3 px-1 py-3 text-left text-[14px] hover:bg-accent disabled:opacity-50">
                        <MessageSquare className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
                        {q}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-6 rounded-[10px] border border-dashed border-border-strong px-4 py-4 text-[13.5px] text-muted-foreground">
                  The agent needs a Gemini key. Add GEMINI_API_KEY to .env and restart the server. Pre-mortems, Silos and Came back work without it.{' '}
                  <Button variant="link" className="h-auto p-0 text-[13.5px]" onClick={() => go('/new')}>
                    Run a pre-mortem
                  </Button>
                </p>
              )}
            </div>
          )}
          {turns.map((t) => (
            <TurnView key={t.id} turn={t} onCite={(n) => go(`/lessons/${n}`)} onRetry={t.status === 'error' ? () => onRetry(t.id) : undefined} />
          ))}
          <div ref={end} />
        </div>
        {!pinned && turns.length > 0 && (
          <button
            type="button"
            onClick={() => setPinned(true)}
            className="press sticky bottom-4 mx-auto flex h-9 w-fit items-center gap-1.5 rounded-full border border-border-strong bg-background px-3 text-[13px] font-medium"
          >
            <ArrowDown className="size-4" /> Jump to latest
          </button>
        )}
      </main>
      <div className="no-print shrink-0 border-t border-border px-4 py-3 sm:px-8">
        <div className="mx-auto flex max-w-[760px] items-center gap-2">
          <div className="min-w-0 flex-1">
            <Composer onSend={onAsk} onStop={onStop} busy={busy} disabled={!agent} placeholder={agent ? (turns.length ? 'Ask a follow-up…' : 'Ask about a component, a mission or a centre…') : 'Set GEMINI_API_KEY to ask'} />
          </div>
        </div>
      </div>
      <StatusBar queries={queries}>{turns.length ? ` · ${turns.length} question${turns.length > 1 ? 's' : ''}` : ''}</StatusBar>
    </div>
  )
}
