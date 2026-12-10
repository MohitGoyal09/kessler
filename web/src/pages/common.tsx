import { Search } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { PageHeader, type Section } from '@/components/shell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { Query } from '@/lib/api'
import { CENTER_NAMES, cn } from '@/lib/utils'

export const centre = (c: string) => CENTER_NAMES[c] ?? c
export const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong')

interface FrameProps {
  section: Section
  crumbs: { label: string; to?: string }[]
  onSearch: () => void
  queries?: Query[]

  actions?: ReactNode
  children: ReactNode
}

/** Header, a body that owns its own scrolling, and the Cypher status bar. Pages decide their own width inside. */
export function Frame({ section, crumbs, onSearch, queries, actions, children }: FrameProps) {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <PageHeader section={section} crumbs={crumbs} onSearch={onSearch} actions={actions} queries={queries} />
      <div className="flex min-h-0 flex-1">{children}</div>
    </div>
  )
}

/** Master/detail (pattern: Evernote, Superhuman Docs): a fixed list column and a detail pane that fills the rest. On narrow
 *  screens the detail stacks under the list. */
export function Split({ list, detail }: { list: ReactNode; detail: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
      <aside className="shrink-0 border-border lg:w-[380px] lg:overflow-y-auto lg:border-r xl:w-[420px]">{list}</aside>
      <main className="min-w-0 flex-1 border-t border-border lg:overflow-y-auto lg:border-t-0">{detail}</main>
    </div>
  )
}

export function ListHead({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <div className="sticky top-0 z-10 border-b border-border bg-background/95 px-5 pt-6 pb-4 backdrop-blur">
      <h1 className="text-[22px] font-semibold tracking-[-0.015em]">{title}</h1>
      <p className="mt-1 text-[13.5px] leading-relaxed text-pretty text-muted-foreground">{description}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

export function Filter({ value, placeholder, onSubmit, large = false }: { value: string; placeholder: string; onSubmit: (v: string) => void; large?: boolean }) {
  const [v, setV] = useState(value)
  useEffect(() => {
    setV(value)
  }, [value])
  return (
    <form
      role="search"
      className={cn('flex items-center gap-2 border border-input bg-background focus-within:border-border-strong focus-within:ring-3 focus-within:ring-foreground/5', large ? 'h-14 rounded-2xl px-5 shadow-lift' : 'h-10 rounded-lg px-3')}
      onSubmit={(e) => (e.preventDefault(), onSubmit(v.trim()))}
    >
      <Search className={cn('shrink-0 text-muted-foreground', large ? 'size-5' : 'size-4')} />
      <label className="sr-only" htmlFor="filter">
        {placeholder}
      </label>
      <input id="filter" value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} className={cn('h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground focus-visible:outline-none', large ? 'text-[16px]' : 'text-[14px]')} />
      {value ? (
        <button type="button" className="text-[12.5px] font-medium text-muted-foreground hover:text-foreground" onClick={() => onSubmit('')}>
          Clear
        </button>
      ) : (
        v.trim() && (
          <button type="submit" className="text-[12.5px] font-medium text-muted-foreground hover:text-foreground">
            Search ↵
          </button>
        )
      )}
    </form>
  )
}

export function ListSkeleton({ n = 6 }: { n?: number }) {
  return (
    <div className="space-y-px p-3">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} className="h-[60px] w-full rounded-lg" />
      ))}
    </div>
  )
}

export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div role="alert" className="m-4 flex items-center gap-3 rounded-lg bg-risk-soft px-3 py-2.5 text-[13.5px] text-risk">
      <span className="min-w-0 flex-1">{message}</span>
      {retry && (
        <Button variant="outline" size="sm" className="h-8 bg-background" onClick={retry}>
          Retry
        </Button>
      )}
    </div>
  )
}

/** A selectable row in a master list. */
export function ListRow({ selected, onSelect, children }: { selected: boolean; onSelect: () => void; children: ReactNode }) {
  return (
    <li>
      <button
        type="button"
        aria-current={selected || undefined}
        onClick={onSelect}
        className={cn('press relative block w-full rounded-lg px-3 py-3 text-left hover:bg-accent', selected && 'bg-selected hover:bg-selected')}
      >
        {selected && <span aria-hidden className="absolute top-3 bottom-3 left-0 w-[2px] rounded-full bg-foreground" />}
        {children}
      </button>
    </li>
  )
}

/** Centred empty or first-use state. */
export function Empty({ icon, title, children, action }: { icon: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center justify-center px-6 py-16 text-center">
      <div className="text-muted-foreground">{icon}</div>
      <h2 className="mt-4 text-[17px] font-semibold">{title}</h2>
      {children && <p className="mt-1.5 max-w-[46ch] text-[14px] text-pretty text-muted-foreground">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="rounded-xl border border-border px-4 py-3">
      <div className="text-[12px] text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-[20px] font-semibold tracking-[-0.01em] tabular-nums">{value}</div>
      {hint && <div className="text-[12px] text-muted-foreground">{hint}</div>}
    </div>
  )
}

const ITEM_RE = /(?<=^|[.:;!?]\s+)(\d{1,2})[.)]\s+(?=[A-Z(])/g // a number only counts after a sentence end, so "Figure 1." is not a list

/** LLIS text arrives as one paragraph with inline "1. … 2. …" lists. Turn those into real lists, and break very long runs of
 *  sentences into paragraphs of three, so a lesson reads like a document instead of a wall. */
export function Prose({ text, className }: { text: string; className?: string }) {
  const marks = [...text.matchAll(ITEM_RE)].filter((m, i) => Number(m[1]) === i + 1)
  if (marks.length >= 2) {
    const intro = text.slice(0, marks[0].index).trim()
    const items = marks.map((m, i) => text.slice(m.index! + m[0].length, marks[i + 1]?.index ?? text.length).trim())
    return (
      <div className={cn('space-y-3', className)}>
        {intro && <Paragraphs text={intro} />}
        <ol className="list-decimal space-y-2 pl-5 marker:font-mono marker:text-[13px] marker:text-muted-foreground">
          {items.map((t, i) => (
            <li key={i} className="pl-1">
              {t}
            </li>
          ))}
        </ol>
      </div>
    )
  }
  return (
    <div className={cn('space-y-3', className)}>
      <Paragraphs text={text} />
    </div>
  )
}

const ABBR = /(?:\b[A-Za-z]|e\.g|i\.e|etc|Fig|Figs|No|Nos|Vol|Ref|Refs|Dr|Mr|Ms|vs|approx|U\.S|Inc|Co|Jr|Sr)\.$/

/** Split into sentences without breaking on "i.e.", "e.g.", "Fig." or initials. */
function sentences(text: string): string[] {
  const out: string[] = []
  let start = 0
  for (const m of text.matchAll(/[.!?]["'’”)\]]*\s+(?=[A-Z(“"0-9])/g)) {
    const end = m.index! + m[0].length
    if (ABBR.test(text.slice(Math.max(start, m.index! - 8), m.index! + 1))) continue
    out.push(text.slice(start, end).trim())
    start = end
  }
  out.push(text.slice(start).trim())
  return out.filter(Boolean)
}

function Paragraphs({ text }: { text: string }) {
  const blocks = text.split(/\n\s*\n|\n/).map((b) => b.trim()).filter(Boolean)
  const paras = blocks.flatMap((b) => {
    if (b.length < 500) return [b]
    const ss = sentences(b)
    const out: string[] = []
    for (let i = 0; i < ss.length; i += 3) out.push(ss.slice(i, i + 3).join(' '))
    return out
  })
  return (
    <>
      {paras.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </>
  )
}
