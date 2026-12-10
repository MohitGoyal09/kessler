import { useEffect, useState } from 'react'
import { PlanInput } from '@/components/inputs'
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
  initial?: string
}

export function NewRun({ running, error, onRun, initial }: Props) {
  return (
    <div className="mx-auto w-full max-w-[760px] px-4 py-10 sm:px-8">
      <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.015em]">{running ? 'Running pre-mortem' : 'New pre-mortem'}</h1>
      <p className="mt-1.5 text-[14px] text-muted-foreground">
        {running
          ? `Checking your plan against 2,117 NASA lessons${running.asOf ? `, written before ${running.asOf}` : ''}.`
          : 'Describe what you will build, test or operate. Hindsight finds the NASA lessons that already went wrong with the same hardware.'}
      </p>
      <div className="mt-7">
        {running ? (
          <div className="space-y-6">
            <Stages />
            <div className="rounded-[10px] border border-border p-4">
              <div className="mb-1.5 text-[12px] font-medium text-muted-foreground">Your plan</div>
              <p className="text-[14px] leading-relaxed text-fg-2">{shorten(running.plan, 700)}</p>
            </div>
          </div>
        ) : (
          <>
            <PlanInput onText={onRun} onFile={onRun} busy={false} initial={initial} />
            {error && (
              <p role="alert" className="mt-3 text-[13.5px] text-risk">
                {error}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
