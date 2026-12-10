import { useEffect, useState } from 'react'
import { ChevronRight, FileText } from 'lucide-react'
import { PlanComposer } from '@/components/inputs'
import { Probe } from '@/components/Probe'
import { Button } from '@/components/ui/button'
import { href } from '@/lib/router'
import { ago, useRuns } from '@/lib/runs'
import { cn, shorten } from '@/lib/utils'

const STAGES = ['Read plan', 'Match components', 'Search lessons', 'Rank risks']

/** Staged progress (pattern from dhxwhy/staged-progress-bar on 21st.dev): the real order of work on the server.
 *  The request is one call, so stage timing is approximate; the bar never claims to be finished before the result. */
function Stages() {
  const [stage, setStage] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setStage((s) => Math.min(s + 1, STAGES.length - 1)), 2200)
    return () => clearInterval(t)
  }, [])
  return (
    <div aria-live="polite">
      <div className="grid grid-cols-4 gap-1.5">
        {STAGES.map((s, i) => (
          <div key={s} className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div className={cn('h-full rounded-full bg-primary transition-[width] duration-700 ease-out', i < stage ? 'w-full' : i === stage ? 'w-1/2 pulse-text' : 'w-0')} />
          </div>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-1.5 text-[12px]">
        {STAGES.map((s, i) => (
          <span key={s} className={cn(i <= stage ? 'text-foreground' : 'text-muted-foreground', i === stage && 'font-medium')}>
            {s}
          </span>
        ))}
      </div>
    </div>
  )
}

interface Props {
  running: { plan: string; asOf: string | null } | null
  error: string | null
  onRun: (input: string | File, asOf: string | null) => void
  onCancel: () => void
  initial?: string
}

function RecentRuns() {
  const recent = useRuns().slice(0, 3)
  if (!recent.length) return null
  return (
    <section className="mt-10" aria-labelledby="recent-h">
      <h2 id="recent-h" className="mb-1 text-[12.5px] font-medium text-muted-foreground">
        Continue where you left off
      </h2>
      <ul className="border-t border-border">
        {recent.map((r) => (
          <li key={r.id} className="border-b border-border">
            <a href={href(`/runs/${r.id}`)} className="group flex items-center gap-3 px-1 py-3 hover:bg-accent">
              <FileText className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.6} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{r.title}</span>
                <span className="block truncate text-[12.5px] text-muted-foreground">{r.result.risks[0] ? `Top risk: ${r.result.risks[0].failure_mode}` : 'No match'}</span>
              </span>
              <span className="font-mono text-[12px] text-muted-foreground">{ago(r.createdAt)}</span>
              <ChevronRight className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function NewRun({ running, error, onRun, onCancel, initial }: Props) {
  return (
    <div className="flex min-h-full flex-col items-center px-4 py-12 sm:px-6">
      <div className="my-auto w-full max-w-[720px]">
        <div className="flex flex-col items-center text-center">
          <Probe size={76} busy={!!running} />
          <h1 className="mt-4 text-[30px] leading-tight font-semibold tracking-[-0.02em] text-balance">{running ? 'Reading the record…' : 'What are you planning?'}</h1>
          <p className="mt-2 max-w-[52ch] text-[14.5px] text-pretty text-muted-foreground">
            {running
              ? `Checking your plan against 2,117 NASA lessons${running.asOf ? `, written before ${running.asOf}` : ''}.`
              : 'Describe what you will build, test or operate. Hindsight finds the NASA lessons where the same hardware already went wrong.'}
          </p>
        </div>
        <div className="mt-8">
          {running ? (
            <div className="rounded-[20px] border border-border bg-card p-5 shadow-lift">
              <Stages />
              <p className="mt-5 line-clamp-4 border-t border-border pt-4 text-[14px] leading-relaxed text-fg-2">{shorten(running.plan, 700)}</p>
              <div className="mt-4 flex justify-end">
                <Button variant="outline" size="sm" className="h-9" onClick={onCancel}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <>
              <PlanComposer onRun={onRun} busy={false} initial={initial} />
              {error && (
                <p role="alert" className="mt-3 rounded-lg bg-risk-soft px-3 py-2 text-[13.5px] text-risk">
                  {error}
                </p>
              )}
              <RecentRuns />
            </>
          )}
        </div>
      </div>
    </div>
  )
}
