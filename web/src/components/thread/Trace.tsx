import { Check, ChevronRight, CircleAlert } from 'lucide-react'
import { useState } from 'react'
import { cn, toolLabel } from '../../lib/utils'
import { Spinner } from '@/components/primitives'
import type { Step } from './types'

function stepInput(input: Record<string, unknown>) {
  const v = input.lesson ?? input.query ?? input.component ?? input.mission ?? input.a ?? input.failure_mode
  if (input.plan) return `${String(input.plan).length.toLocaleString()} characters`
  return typeof v === 'string' ? v : ''
}

function StepRow({ step }: { step: Step }) {
  return (
    <li className="flex items-center gap-2.5 py-1 text-[13px]">
      <span className="grid size-4 shrink-0 place-items-center">
        {step.status === 'running' ? <Spinner className="text-muted-foreground" /> : step.error ? <CircleAlert className="size-3.5 text-recur" /> : <Check className="size-3.5 text-ok" />}
      </span>
      <span className={cn('shrink-0', step.status === 'running' ? 'pulse-text' : 'text-foreground')}>{toolLabel[step.name] ?? step.name}</span>
      <span className="min-w-0 truncate text-muted-foreground">{stepInput(step.input)}</span>
      {step.summary && step.status === 'done' && <span className="hidden shrink-0 text-[12px] text-faint sm:inline">{step.summary.slice(0, 40)}</span>}
      {step.ms !== undefined && <span className="ml-auto shrink-0 font-mono text-[12px] text-faint tabular-nums">{(step.ms / 1000).toFixed(1)}s</span>}
    </li>
  )
}

/** The agent's tool calls, live while it works, folded into one line when it is done. */
export function Trace({ steps, done }: { steps: Step[]; done: boolean }) {
  const [open, setOpen] = useState(false)
  if (!steps.length) return null
  const queries = steps.reduce((n, s) => n + (s.queries ?? 0), 0)
  const reads = steps.filter((s) => s.name === 'get_lesson').length
  if (!done || open) {
    return (
      <div className="mb-3 rounded-xl border border-border bg-card/60 px-3 py-1.5">
        {done && (
          <button type="button" onClick={() => setOpen(false)} className="press flex w-full items-center gap-1.5 py-1 text-[13px] text-muted-foreground hover:text-foreground">
            <ChevronRight className="size-3.5 rotate-90 transition-transform duration-200" /> Hide steps
          </button>
        )}
        <ol>
          {steps.map((s) => (
            <StepRow key={s.id} step={s} />
          ))}
        </ol>
      </div>
    )
  }
  return (
    <button type="button" onClick={() => setOpen(true)} className="press mb-3 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground">
      <ChevronRight className="size-3.5 transition-transform duration-200" />
      {steps.length} {steps.length === 1 ? 'step' : 'steps'}
      {reads > 0 && ` · read ${reads} ${reads === 1 ? 'lesson' : 'lessons'}`}
      {queries > 0 && ` · ${queries} Cypher ${queries === 1 ? 'query' : 'queries'}`}
    </button>
  )
}
