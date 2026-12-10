import { Check, ChevronRight, CircleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Spinner } from '@/components/primitives'
import { cn, toolLabel } from '@/lib/utils'
import type { Step } from './types'

function stepInput(input: Record<string, unknown>) {
  const v = input.lesson ?? input.query ?? input.component ?? input.mission ?? input.a ?? input.failure_mode
  if (input.plan) return `${String(input.plan).length.toLocaleString()} characters of plan`
  return typeof v === 'string' ? v : ''
}

const secs = (ms: number) => (ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`)

/** The agent's work (pattern: Braintrust "Used 5 tools · 8s", Retool agent steps): open while it works, one summary line
 *  when done; expanding shows a timeline of tool calls with what each found and how long it took. */
export function Trace({ steps, done }: { steps: Step[]; done: boolean }) {
  const [open, setOpen] = useState(!done)
  useEffect(() => {
    setOpen(!done)
  }, [done])
  if (!steps.length) return null
  const total = steps.reduce((t, s) => t + (s.ms ?? 0), 0)
  const queries = steps.reduce((n, s) => n + (s.queries ?? 0), 0)
  return (
    <div className="mb-4">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="press -ml-1 inline-flex h-7 items-center gap-1.5 rounded-md px-1 text-[13px] text-muted-foreground hover:text-foreground">
        {done ? <Check className="size-3.5" /> : <Spinner className="size-3.5" />}
        <span className={cn(!done && 'pulse-text')}>
          {done ? `Used ${steps.length} ${steps.length === 1 ? 'tool' : 'tools'}` : 'Working'}
          {queries > 0 && ` · ${queries} Cypher ${queries === 1 ? 'query' : 'queries'}`}
          {done && total > 0 && ` · ${secs(total)}`}
        </span>
        <ChevronRight className={cn('size-3.5 transition-transform duration-200', open && 'rotate-90')} />
      </button>
      {open && (
        <ol className="mt-2 ml-[7px] border-l border-border pl-4">
          {steps.map((s) => (
            <li key={s.id} className="relative py-1.5">
              <span className="absolute top-[9px] -left-[23px] grid size-3.5 place-items-center rounded-full bg-background">
                {s.status === 'running' ? <Spinner className="size-3 text-muted-foreground" /> : s.error ? <CircleAlert className="size-3.5 text-risk" /> : <span className="size-2 rounded-full bg-foreground" />}
              </span>
              <div className="flex items-baseline gap-2 text-[13px]">
                <span className={cn('shrink-0 font-medium', s.status === 'running' && 'pulse-text')}>{toolLabel[s.name] ?? s.name}</span>
                <span className="min-w-0 truncate text-muted-foreground">{stepInput(s.input)}</span>
                {s.ms !== undefined && <span className="ml-auto shrink-0 font-mono text-[11.5px] text-muted-foreground tabular-nums">{secs(s.ms)}</span>}
              </div>
              {s.summary && s.status === 'done' && <div className="font-mono text-[12px] text-muted-foreground">{s.summary}</div>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
