import { ArrowDown, BatteryCharging, Cable, Orbit, SquarePen } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Composer } from '@/components/inputs'
import { Probe } from '@/components/Probe'
import { PageHeader, type Section } from '@/components/shell'
import { TurnView } from '@/components/thread/TurnView'
import type { Turn } from '@/components/thread/types'
import { Button } from '@/components/ui/button'
import { go } from '@/lib/router'
import { cn } from '@/lib/utils'

export const EXAMPLE_QUESTIONS = [
  'Which battery problems were learned at several centres but never linked?',
  'What went wrong on Mars Climate Orbiter, and which later missions hit the same failure?',
  'Show me connector mishaps where an earlier fix was never verified.',
]
const EXAMPLE_ICONS = [BatteryCharging, Orbit, Cable]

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
      <PageHeader
        section={section}
        onSearch={onSearch}
        crumbs={[{ label: 'Ask', to: turns.length ? '/ask' : undefined }, ...(turns.length ? [{ label: turns[0].question.length > 48 ? `${turns[0].question.slice(0, 46)}…` : turns[0].question }] : [])]}
        queries={queries}
        actions={
          turns.length > 0 && (
            <Button variant="outline" size="sm" className="h-9 gap-1.5" onClick={() => go('/ask')} disabled={busy}>
              <SquarePen className="size-4" /> New chat
            </Button>
          )
        }
      />
      <main ref={scroller} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto">
        <div className={cn('mx-auto flex max-w-[780px] flex-col px-4 sm:px-8', turns.length ? 'py-8' : 'min-h-full justify-center py-12')}>
          {turns.length === 0 && (
            <div className="text-center">
              <Probe size={72} className="mx-auto" />
              <h1 className="mt-4 text-[30px] font-semibold tracking-[-0.02em]">Ask the lessons</h1>
              <p className="mx-auto mt-2 max-w-[56ch] text-[14.5px] text-pretty text-muted-foreground">Answers come only from the graph and cite every lesson they use. Each step and its Cypher query are kept.</p>
              {agent ? (
                <div className="mt-8 grid gap-2 text-left sm:grid-cols-3">
                  {EXAMPLE_QUESTIONS.map((q, i) => {
                    const Icon = EXAMPLE_ICONS[i]
                    return (
                      <button key={q} type="button" onClick={() => onAsk(q)} disabled={busy} className="press group flex flex-col gap-3 rounded-xl border border-border p-3.5 text-left hover:border-border-strong hover:bg-accent/60 disabled:opacity-50">
                        <Icon className="size-[18px] text-muted-foreground group-hover:text-foreground" strokeWidth={1.6} />
                        <span className="text-[13.5px] leading-snug">{q}</span>
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="mt-8 rounded-xl border border-dashed border-border-strong px-4 py-4 text-[13.5px] text-muted-foreground">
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
      <div className="no-print relative shrink-0 px-4 pb-4 sm:px-8">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-8 h-8 bg-gradient-to-t from-background to-transparent" />
        <div className="mx-auto flex max-w-[780px] items-center gap-2">
          <div className="min-w-0 flex-1 rounded-[22px] shadow-lift">
            <Composer onSend={onAsk} onStop={onStop} busy={busy} disabled={!agent} placeholder={agent ? (turns.length ? 'Ask a follow-up…' : 'Ask about a component, a mission or a centre…') : 'Set GEMINI_API_KEY to ask'} />
          </div>
        </div>
      </div>
    </div>
  )
}
