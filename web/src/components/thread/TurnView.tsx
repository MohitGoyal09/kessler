import { Check, ChevronDown, Copy, FileDown, FileText } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { api } from '@/lib/api'
import { download } from '@/lib/memo'
import { href } from '@/lib/router'
import { CENTER_NAMES, LLIS_RE, cn } from '@/lib/utils'
import { Answer } from './Answer'
import { AnswerGraph } from './AnswerGraph'
import { Trace } from './Trace'
import type { Turn } from './types'

function Action({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" onClick={onClick} aria-label={label} className="press grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
          {children}
        </button>
      </TooltipTrigger>
      <TooltipContent side="top">{label}</TooltipContent>
    </Tooltip>
  )
}

const turnMarkdown = (t: Turn) =>
  [`# ${t.question}`, '', t.answer.trim(), '', '---', "Hindsight, from NASA's public Lessons Learned Information System (llis.nasa.gov)."].join('\n')

/** Every lesson the answer cites, with its title (pattern: ChatGPT deep research / Perplexity "N sources"). */
function Sources({ numbers }: { numbers: string[] }) {
  const [rows, setRows] = useState<Record<string, { title: string; center: string; year: number }>>({})
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!open) return
    numbers.filter((n) => !rows[n]).forEach((n) => api.lesson(n).then((d) => setRows((r) => ({ ...r, [n]: { title: d.lesson.title, center: d.lesson.center, year: d.lesson.year } })), () => {}))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, numbers])
  if (!numbers.length) return null
  return (
    <div className="mt-3">
      <Button variant="outline" size="sm" className="h-7 gap-1.5 rounded-full px-2.5 text-[12.5px]" onClick={() => setOpen(!open)} aria-expanded={open}>
        <FileText className="size-3.5" /> {numbers.length} {numbers.length === 1 ? 'source' : 'sources'}
        <ChevronDown className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')} />
      </Button>
      {open && (
        <ol className="mt-2 rounded-[10px] border border-border">
          {numbers.map((n, i) => (
            <li key={n} className="border-b border-border last:border-b-0">
              <a href={href(`/lessons/${n}`)} className="flex items-baseline gap-3 px-3 py-2.5 hover:bg-accent">
                <span className="w-5 shrink-0 font-mono text-[12px] text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium">{rows[n]?.title ?? `LLIS-${n}`}</span>
                  <span className="block font-mono text-[12px] text-muted-foreground">
                    LLIS-{n}
                    {rows[n] && ` · ${CENTER_NAMES[rows[n].center] ?? rows[n].center} · ${rows[n].year}`}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export function TurnView({ turn, onCite, onRetry }: { turn: Turn; onCite: (lesson: string) => void; onRetry?: () => void }) {
  const [copied, setCopied] = useState(false)
  const [full, setFull] = useState(false)
  const done = turn.status !== 'streaming'
  const cited = useMemo(() => [...new Set([...turn.answer.matchAll(LLIS_RE)].map((m) => m[1]))], [turn.answer])
  const long = turn.question.length > 420
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(turnMarkdown(turn))
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      /* clipboard blocked */
    }
  }
  return (
    <article className="mb-10">
      <div className="mb-5 rounded-xl border border-border px-4 py-3">
        <p className={cn('text-[14.5px] leading-relaxed whitespace-pre-wrap', long && !full && 'line-clamp-6')}>{turn.question}</p>
        {long && (
          <button type="button" className="mt-1 text-[12.5px] font-medium text-muted-foreground hover:text-foreground" onClick={() => setFull(!full)}>
            {full ? 'Show less' : 'Show all'}
          </button>
        )}
      </div>
      <Trace steps={turn.steps} done={done} />
      {turn.answer ? <Answer text={turn.answer} onCite={onCite} /> : !done && !turn.steps.length && <p className="pulse-text text-[14px] text-muted-foreground">Reading the question…</p>}
      {turn.status === 'error' && (
        <div role="alert" className="mt-2 flex items-center gap-3 rounded-lg bg-risk-soft px-3 py-2 text-[13.5px] text-risk">
          <span className="min-w-0 flex-1">{turn.error}</span>
          {onRetry && (
            <Button variant="outline" size="sm" className="h-8 shrink-0 bg-background" onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      )}
      {done && turn.answer && (
        <>
          {turn.graph && <AnswerGraph graph={turn.graph} cited={cited} onOpen={onCite} />}
          <Sources numbers={cited} />
          <div className="no-print mt-2 -ml-1.5 flex items-center gap-0.5">
            <Action label={copied ? 'Copied' : 'Copy as Markdown'} onClick={copy}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" strokeWidth={1.6} />}
            </Action>
            <Action label="Download (.md)" onClick={() => download(`hindsight-${turn.askedAt.toISOString().slice(0, 10)}.md`, turnMarkdown(turn))}>
              <FileDown className="size-4" strokeWidth={1.6} />
            </Action>
          </div>
        </>
      )}
    </article>
  )
}
