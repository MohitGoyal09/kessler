import { Boxes, Building2, ChevronDown, Eye, EyeOff, Orbit } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Graph } from '@/lib/api'
import { EDGE_STYLE } from '@/lib/layout'
import { cn } from '@/lib/utils'

export const NODE_KINDS: { type: string; label: string; swatch: ReactNode }[] = [
  { type: 'Lesson', label: 'Lessons', swatch: <span className="h-3 w-4 rounded-[3px] border border-foreground/60 bg-card" /> },
  { type: 'FailureMode', label: 'Failure modes', swatch: <span className="h-3 w-4 rounded-[3px] bg-risk-soft ring-1 ring-risk/40" /> },
  { type: 'Center', label: 'Centres', swatch: <Building2 className="size-3.5" /> },
  { type: 'Mission', label: 'Missions', swatch: <Orbit className="size-3.5" /> },
  { type: 'Component', label: 'Components', swatch: <Boxes className="size-3.5" /> },
]

function Line({ stroke, width, dash }: { stroke: string; width: number; dash?: string }) {
  return (
    <svg viewBox="0 0 24 6" className="h-1.5 w-6 shrink-0" aria-hidden>
      <line x1="0" y1="3" x2="24" y2="3" stroke={stroke} strokeWidth={width + 0.4} strokeDasharray={dash} />
    </svg>
  )
}

function Row({ on, onToggle, swatch, label, count }: { on: boolean; onToggle?: () => void; swatch: ReactNode; label: string; count: number }) {
  const body = (
    <>
      <span className="grid w-6 shrink-0 place-items-center text-fg-2">{swatch}</span>
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      <span className="font-mono text-[11.5px] text-muted-foreground tabular-nums">{count}</span>
      {onToggle && (on ? <Eye className="size-3.5 text-muted-foreground opacity-0 group-hover:opacity-100" /> : <EyeOff className="size-3.5 text-muted-foreground" />)}
    </>
  )
  const cls = cn('group flex h-7 w-full items-center gap-2 rounded-md px-1.5 text-[12.5px]', !on && 'opacity-45')
  return onToggle ? (
    <button type="button" aria-pressed={on} onClick={onToggle} className={cn(cls, 'press hover:bg-accent')} title={on ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  )
}

/** Compact legend strip for a full canvas: node types (click to hide/show) on one row, relations on the next. */
export function GraphKeyBar({ graph, hidden, onToggle, summary }: { graph: Graph; hidden: Set<string>; onToggle: (key: string) => void; summary?: ReactNode }) {
  const nodeCount = (t: string) => graph.nodes.filter((n) => n.type === t).length
  const edgeCount = (t: string) => graph.edges.filter((e) => e.label === t || (t === 'FAILED_BY' && e.label === 'FAILS_BY')).length
  const kinds = NODE_KINDS.filter((k) => nodeCount(k.type))
  const rels = Object.entries(EDGE_STYLE).filter(([k]) => k !== 'FAILS_BY' && edgeCount(k))
  return (
    <section aria-label="Legend" className="max-w-[min(760px,calc(100vw-2rem))] rounded-xl border border-border bg-card/95 px-2 py-1.5 shadow-lift backdrop-blur">
      <div className="flex flex-wrap items-center gap-x-0.5 gap-y-0.5">
        {kinds.map((k) => {
          const on = !hidden.has(k.type)
          return (
            <button
              key={k.type}
              type="button"
              aria-pressed={on}
              onClick={() => onToggle(k.type)}
              title={on ? `Hide ${k.label.toLowerCase()}` : `Show ${k.label.toLowerCase()}`}
              className={cn('press inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[12px] hover:bg-accent', !on && 'text-muted-foreground line-through decoration-muted-foreground/60 opacity-60')}
            >
              <span className="grid w-4 place-items-center text-fg-2">{k.swatch}</span>
              {k.label}
              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">{nodeCount(k.type)}</span>
            </button>
          )
        })}
        {summary && <span className="ml-auto pr-1.5 pl-3 text-[11.5px] text-muted-foreground">{summary}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 border-t border-border px-2 pt-1.5 pb-0.5 text-[11.5px] text-muted-foreground">
        {rels.map(([k, s]) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <Line {...s} />
            {s.label}
            <span className="font-mono tabular-nums">{edgeCount(k)}</span>
          </span>
        ))}
      </div>
    </section>
  )
}

/** The legend: every node type and relation in this view, with counts. With `onToggle`, each row hides or shows its type. */
export function GraphKey({ graph, hidden, onToggle, className, summary, defaultOpen = true }: { graph: Graph; hidden?: Set<string>; onToggle?: (key: string) => void; className?: string; summary?: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const nodeCount = (t: string) => graph.nodes.filter((n) => n.type === t).length
  const edgeCount = (t: string) => graph.edges.filter((e) => e.label === t || (t === 'FAILED_BY' && e.label === 'FAILS_BY')).length
  const kinds = NODE_KINDS.filter((k) => nodeCount(k.type))
  const rels = Object.entries(EDGE_STYLE).filter(([k]) => k !== 'FAILS_BY' && edgeCount(k))
  return (
    <section aria-label="Legend" className={cn('w-[250px] rounded-xl border border-border bg-card/95 shadow-lift backdrop-blur', className)}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center gap-2 px-3 py-2 text-left">
        <span className="text-[12.5px] font-medium">Legend</span>
        {summary && <span className="min-w-0 truncate text-[11.5px] text-muted-foreground">{summary}</span>}
        <ChevronDown className={cn('ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform duration-200', !open && '-rotate-90')} />
      </button>
      {open && (
        <div className="border-t border-border px-1.5 pt-1.5 pb-2">
          <div className="px-1.5 pb-0.5 text-[11px] font-medium text-muted-foreground uppercase">Nodes</div>
          {kinds.map((k) => (
            <Row key={k.type} on={!hidden?.has(k.type)} onToggle={onToggle && (() => onToggle(k.type))} swatch={k.swatch} label={k.label} count={nodeCount(k.type)} />
          ))}
          <div className="mt-1.5 px-1.5 pb-0.5 text-[11px] font-medium text-muted-foreground uppercase">Relations</div>
          {rels.map(([k, s]) => (
            <Row key={k} on swatch={<Line {...s} />} label={s.label} count={edgeCount(k)} />
          ))}
        </div>
      )}
    </section>
  )
}
