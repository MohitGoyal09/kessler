import { ChevronRight, FileText } from 'lucide-react'
import { PlanComposer } from '@/components/inputs'
import { Probe } from '@/components/Probe'
import type { StageEvent } from '@/lib/api'
import { RunLive } from './RunLive'
import { href } from '@/lib/router'
import { ago, useRuns } from '@/lib/runs'

interface Props {
  running: { plan: string; asOf: string | null; events: StageEvent[]; done: boolean } | null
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
  if (running) return <RunLive plan={running.plan} asOf={running.asOf} events={running.events} done={running.done} onCancel={onCancel} />
  return (
    <div className="flex min-h-full flex-col items-center px-4 py-12 sm:px-6">
      <div className="my-auto w-full max-w-[720px]">
        <div className="flex flex-col items-center text-center">
          <Probe size={76} />
          <h1 className="mt-4 text-[30px] leading-tight font-semibold tracking-[-0.02em] text-balance">What are you planning?</h1>
          <p className="mt-2 max-w-[52ch] text-[14.5px] text-pretty text-muted-foreground">
            Describe what you will build, test or operate. Hindsight finds the NASA lessons where the same hardware already went wrong.
          </p>
        </div>
        <div className="mt-8">
          <PlanComposer onRun={onRun} busy={false} initial={initial} />
          {error && (
            <p role="alert" className="mt-3 rounded-lg bg-risk-soft px-3 py-2 text-[13.5px] text-risk">
              {error}
            </p>
          )}
          <RecentRuns />
        </div>
      </div>
    </div>
  )
}
