import type { ReactNode } from 'react'
import { cn, toneSoft, toneVar, type Tone } from '@/lib/utils'

/** Status pill: tinted background + text in the same hue, so meaning never rides on colour alone (always has a label). */
export function ToneBadge({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-medium whitespace-nowrap tabular-nums', toneSoft[tone], className)}>{children}</span>
}

export function Dot({ tone }: { tone: Tone }) {
  return <span aria-hidden className="inline-block size-2 shrink-0 rounded-full" style={{ background: toneVar[tone] }} />
}

/** Section label: mono caps, the one place the UI uses uppercase. */
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('font-mono text-[12px] font-medium tracking-[0.06em] text-muted-foreground uppercase', className)}>{children}</div>
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn('size-4 shrink-0 animate-spin', className)} viewBox="0 0 16 16" fill="none" aria-hidden>
      <circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2" />
      <path d="M14.5 8A6.5 6.5 0 0 0 8 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

/** A lesson reference: mono LLIS number as a real button (distinct from text), opens the lesson. */
export function LessonRef({ n, onOpen, className }: { n: string; onOpen: (n: string) => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={cn('press inline-flex items-center rounded-md border border-border bg-card px-1.5 align-baseline font-mono text-[12.5px] text-foreground hover:border-link hover:text-link', className)}
    >
      LLIS-{n}
    </button>
  )
}
