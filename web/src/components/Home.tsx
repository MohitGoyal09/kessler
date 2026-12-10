import { ArrowRight, History, Link2Off, MessageSquareText } from 'lucide-react'
import type { Health } from '../lib/api'
import { fmtInt } from '../lib/utils'
import { PlanInput } from './inputs'
import type { Mode } from './Rail'

export const EXAMPLE_QUESTIONS = [
  'Which battery problems were learned at several centres but never linked?',
  'What went wrong on Mars Climate Orbiter, and which later missions hit the same failure mode?',
  'Show me connector mishaps where an earlier fix was never verified.',
]

interface Props {
  health: Health | null
  busy: boolean
  onPlan: (text: string, asOf: string | null) => void
  onPlanFile: (f: File, asOf: string | null) => void
  onMode: (m: Mode) => void
  onAsk: (q: string) => void
}

export function Home({ health, busy, onPlan, onPlanFile, onMode, onAsk }: Props) {
  const s = health?.stats
  const doors = [
    { mode: 'silos' as const, icon: Link2Off, title: 'Silos', text: 'The same failure, written up at several centres, never linked.' },
    { mode: 'recurrences' as const, icon: History, title: 'Came back', text: 'A fix with no evidence it worked, then the same mishap years later.' },
  ]
  return (
    <div className="mx-auto flex min-h-full w-full max-w-[760px] flex-col justify-center px-6 py-14">
      <div className="rise mb-4 flex flex-wrap items-center gap-x-2 text-[12.5px] text-muted tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-signal" />
          {s ? `${fmtInt(s.counts.Lesson)} NASA lessons learned` : 'NASA lessons learned'}
        </span>
        {s && (
          <>
            <span className="text-faint">·</span> {s.counts.Center} centres <span className="text-faint">·</span> {s.years.first}–{s.years.last}
            <span className="text-faint">·</span> one Relate file
          </>
        )}
      </div>
      <h1 className="rise text-[clamp(32px,5vw,46px)] leading-[1.05] font-semibold tracking-[-0.03em] text-ink" style={{ animationDelay: '40ms' }}>
        Run your pre-mortem against fifty years of NASA mistakes.
      </h1>
      <p className="rise mt-4 max-w-[60ch] text-[16px] leading-relaxed text-ink-2" style={{ animationDelay: '80ms' }}>
        Paste a mission plan, design review or test procedure. Hindsight walks a graph of NASA's lessons learned to find what already went wrong with the same hardware, where it was learned, and
        whether the fix ever held.
      </p>
      <div className="rise mt-7" style={{ animationDelay: '120ms' }}>
        <PlanInput onText={onPlan} onFile={onPlanFile} busy={busy} />
      </div>
      <div className="rise mt-6 grid gap-3 sm:grid-cols-3" style={{ animationDelay: '160ms' }}>
        {doors.map(({ mode, icon: Icon, title, text }) => (
          <button key={mode} type="button" onClick={() => onMode(mode)} className="press group rounded-xl border border-rule bg-surface p-3.5 text-left shadow-card hover:border-rule-strong hover:shadow-lift">
            <span className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
              <Icon className="size-4 text-warn" strokeWidth={1.9} /> {title}
              <ArrowRight className="ml-auto size-3.5 text-faint transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink" />
            </span>
            <span className="mt-1 block text-[12.5px] leading-snug text-muted">{text}</span>
          </button>
        ))}
        <div className="rounded-xl border border-rule bg-surface p-3.5 shadow-card">
          <span className="flex items-center gap-1.5 text-[13.5px] font-semibold text-ink">
            <MessageSquareText className="size-4 text-focus" strokeWidth={1.9} /> Ask
          </span>
          <ul className="mt-1 space-y-1">
            {EXAMPLE_QUESTIONS.slice(0, 2).map((q) => (
              <li key={q}>
                <button type="button" disabled={busy || !health?.agent} onClick={() => onAsk(q)} className="text-left text-[12.5px] leading-snug text-muted hover:text-ink disabled:opacity-50">
                  {q}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
      {health && !health.agent && (
        <p className="mt-4 text-[12.5px] text-muted">No GEMINI_API_KEY set: the pre-mortem matches components by name, and the silo and recurrence views work fully. Add a key for the agent.</p>
      )}
    </div>
  )
}
